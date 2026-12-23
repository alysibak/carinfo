import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CarSpecs } from '../types/car.types';
import * as accountApi from '../services/accountApi';
import { isGarageLimitError } from '../services/accountApi';
import { t, tp } from '../i18n';
import { shareBetweenTabs } from './shareBetweenTabs';

// Defined once, alongside the server's enforcement of it. Re-exported so the
// existing `from '../stores/garageStore'` imports keep working.
import { FREE_GARAGE_LIMIT } from '@carinfo/types/account.types';
export { FREE_GARAGE_LIMIT };

type AddResult =
  { ok: true } | { ok: false; reason: 'duplicate' | 'limit'; limit?: number; message?: string };

interface GarageStore {
  cars: CarSpecs[];
  /**
   * The cars here that were also in the account when this device last looked,
   * null before it has. It tells a car saved here since (send it) from one
   * removed on another device (take it off here too): both are on this device
   * and not in the account.
   */
  accountIds: string[] | null;
  syncMode: 'local' | 'cloud';
  plan: 'free' | 'pro';
  garageLimit: number | null;
  lastSyncError: string | null;
  add: (car: CarSpecs) => AddResult | Promise<AddResult>;
  remove: (carId: string) => void | Promise<void>;
  clear: () => void | Promise<void>;
  mergeMany: (cars: CarSpecs[]) => void;
  setSyncMode: (mode: 'local' | 'cloud') => void;
  setPlan: (plan: 'free' | 'pro', garageLimit: number | null) => void;
  /** Brings this device and the account to the same garage. */
  syncFromCloud: () => Promise<void>;
  /** Drop cloud mode when no one is signed in (keep local cars). */
  detachCloud: () => void;
  /**
   * After signing out: forget a garage that lives in the account, so the next
   * person to sign in on this device does not inherit it.
   */
  forgetAccountGarage: () => void;
}

/**
 * Bumped on sign-out. A sync that started under an earlier generation discards
 * its result: otherwise a sync still in flight when someone signs out would
 * land afterwards and write that account's garage back into the store — on a
 * shared device, the next person would see it.
 */
let syncGeneration = 0;

/**
 * The sync under way. A car saved or removed meanwhile waits for it before
 * telling the account: its answer is from before the change, and undid it.
 */
let syncing: Promise<void> | null = null;

/** Put `car` back at (or near) the index it was removed from. */
function reinsert(cars: CarSpecs[], car: CarSpecs, index: number): CarSpecs[] {
  if (cars.some((c) => c.id === car.id)) return cars;
  const next = [...cars];
  next.splice(Math.min(index, next.length), 0, car);
  return next;
}

function effectiveLimit(plan: 'free' | 'pro', garageLimit: number | null): number | null {
  if (plan === 'pro') return null;
  return garageLimit ?? FREE_GARAGE_LIMIT;
}

const full = (limit: number): AddResult => ({
  ok: false,
  reason: 'limit',
  limit,
  message: t('Your garage holds up to {limit} vehicles. Remove one to save another.', { limit }),
});

export const useGarageStore = create<GarageStore>()(
  persist(
    (set, get) => ({
      cars: [],
      accountIds: null,
      syncMode: 'local',
      plan: 'free',
      garageLimit: FREE_GARAGE_LIMIT,
      lastSyncError: null,

      setSyncMode: (mode) => set({ syncMode: mode }),

      setPlan: (plan, garageLimit) => set({ plan, garageLimit }),

      detachCloud: () => {
        syncGeneration += 1;
        syncing = null;
        set({
          syncMode: 'local',
          plan: 'free',
          garageLimit: FREE_GARAGE_LIMIT,
          lastSyncError: null,
        });
      },

      forgetAccountGarage: () => {
        const { cars, accountIds, syncMode } = get();
        get().detachCloud();
        // Known by name even when the last sync failed: signing out then used
        // to leave the account's garage to the next person on the device.
        const theirs = accountIds ?? (syncMode === 'cloud' ? cars.map((c) => c.id) : []);
        set({ cars: cars.filter((c) => !theirs.includes(c.id)), accountIds: null });
      },

      add: async (car) => {
        const limitReached = () => {
          const { cars, plan, garageLimit } = get();
          const limit = effectiveLimit(plan, garageLimit);
          return limit != null && cars.length >= limit ? limit : null;
        };
        // Pro is not known until the account answers: a save in the first second
        // of a visit was refused over the free plan's limit.
        if (syncing && limitReached() != null) await syncing;

        if (get().cars.some((c) => c.id === car.id)) return { ok: false, reason: 'duplicate' };
        const limit = limitReached();
        if (limit != null) return full(limit);

        // Optimistic local update
        set({ cars: [...get().cars, car], lastSyncError: null });

        const generation = syncGeneration;
        if (syncing) await syncing;
        if (get().syncMode === 'cloud' && !get().accountIds?.includes(car.id)) {
          try {
            const res = await accountApi.addMyGarageItem(car.id);
            if (generation !== syncGeneration) return { ok: true };
            set({
              plan: res.plan,
              garageLimit: res.garageLimit,
              accountIds: [...(get().accountIds ?? []), car.id],
            });
          } catch (error) {
            if (generation !== syncGeneration) return { ok: true };
            if (isGarageLimitError(error)) {
              set({ cars: get().cars.filter((c) => c.id !== car.id) });
              return full(error.body.limit ?? FREE_GARAGE_LIMIT);
            }
            // Still saved here, and the next sync sends it. It used to be taken
            // off again under a message saying it was saved.
            set({
              lastSyncError: t(
                'Could not sync garage to your account. Saved on this device only for now.',
              ),
            });
          }
        }

        return { ok: true };
      },

      remove: async (carId) => {
        const before = get().cars;
        const index = before.findIndex((c) => c.id === carId);
        if (index === -1) return;
        const removed = before[index];
        set({ cars: before.filter((c) => c.id !== carId), lastSyncError: null });
        if (syncing) {
          await syncing;
          // The account still had the car, and the sync brought it back.
          set({ cars: get().cars.filter((c) => c.id !== carId) });
        }
        if (get().syncMode === 'cloud') {
          try {
            await accountApi.removeMyGarageItem(carId);
            set({ accountIds: get().accountIds?.filter((id) => id !== carId) ?? null });
          } catch {
            // Put back only this car. Restoring the whole earlier snapshot would
            // undo any add or remove that happened while this request was in
            // flight — resurrecting one car or dropping another.
            set({
              cars: reinsert(get().cars, removed, index),
              lastSyncError: t('Could not sync removal. Try again when online.'),
            });
          }
        }
      },

      clear: async () => {
        if (syncing) await syncing;
        const prev = get().cars;
        set({ cars: [], lastSyncError: null });
        if (get().syncMode === 'cloud') {
          try {
            await accountApi.putMyGarage([]);
            set({ accountIds: [] });
          } catch {
            // Keep anything added since, and restore what the clear removed.
            const added = get().cars.filter((c) => !prev.some((p) => p.id === c.id));
            set({
              cars: [...prev, ...added],
              lastSyncError: t('Could not clear cloud garage. Try again when online.'),
            });
          }
        }
      },

      mergeMany: (incoming) => {
        const byId = new Map(get().cars.map((c) => [c.id, c]));
        for (const car of incoming) byId.set(car.id, car);
        set({ cars: Array.from(byId.values()) });
        // Signed in, to the account as well: the garage says that is where they
        // are. A sync already under way may have read this device before them.
        void Promise.resolve(syncing).then(() => {
          if (get().syncMode === 'cloud') void get().syncFromCloud();
        });
      },

      syncFromCloud: () => {
        if (syncing) return syncing;
        const generation = syncGeneration;
        const stale = () => generation !== syncGeneration;

        const run = async () => {
          try {
            // What changed on each side since this device last looked. Without
            // the last look, a car removed on one device came back from another.
            // Read before the account: another tab may save a car meanwhile, and
            // this answer would not have it.
            const known = new Set(get().accountIds);
            const remote = await accountApi.getMyGarage();
            if (stale()) return;

            const inAccount = new Set(remote.ids);
            const here = new Set(get().cars.map((c) => c.id));
            const savedHere = [...here].filter((id) => !inAccount.has(id) && !known.has(id));
            const removedHere = remote.ids.filter((id) => known.has(id) && !here.has(id));
            const kept = remote.ids.filter((id) => !removedHere.includes(id));

            // Only new cars wait for room. The account's own stay whatever the
            // plan: a lapsed Pro garage of 40 used to be cut to 10 here, for good.
            const limit = effectiveLimit(remote.plan, remote.garageLimit);
            const room = limit == null ? savedHere.length : Math.max(0, limit - kept.length);
            const sent = savedHere.slice(0, room);
            const fits = limit == null || kept.length + sent.length <= limit;
            // A car the data no longer has comes without its details. Sending
            // the list drops it from the account, where it would take up a place.
            const outdated = remote.cars != null && remote.cars.length < remote.ids.length;

            let saved = remote;
            if (fits && (sent.length || removedHere.length || outdated)) {
              saved = await accountApi.putMyGarage([...kept, ...sent]);
            } else {
              for (const id of removedHere) saved = await accountApi.removeMyGarageItem(id);
            }
            if (stale()) return;

            // Specs from the server where it sent them, this device's otherwise.
            const now = get().cars;
            const byId = new Map(
              [...now, ...(remote.cars ?? []), ...(saved.cars ?? [])].map((c) => [c.id, c]),
            );
            const inGarage = saved.ids.flatMap((id) => byId.get(id) ?? []);
            const settled = new Set([...saved.ids, ...known, ...sent]);
            // Not in the account: over the plan's limit, or saved while this ran.
            const deviceOnly = now.filter((c) => !settled.has(c.id));
            const over = savedHere.slice(room).filter((id) => now.some((c) => c.id === id)).length;

            set({
              cars: [...inGarage, ...deviceOnly],
              accountIds: inGarage.map((c) => c.id),
              plan: saved.plan,
              garageLimit: saved.garageLimit,
              syncMode: 'cloud',
              lastSyncError:
                over > 0
                  ? tp(
                      over,
                      '{count} vehicle is saved on this device only (free plan limit is {limit}). Upgrade to Pro to sync it to your account.',
                      '{count} vehicles are saved on this device only (free plan limit is {limit}). Upgrade to Pro to sync them to your account.',
                      { limit: limit ?? FREE_GARAGE_LIMIT },
                    )
                  : null,
            });
          } catch (error) {
            if (stale()) return;
            console.error('[garage] syncFromCloud failed:', error);
            set({
              lastSyncError: t('Could not sync with your account. Using this device for now.'),
              syncMode: 'local',
            });
          }
        };

        const running = run().finally(() => {
          if (syncing === running) syncing = null;
        });
        syncing = running;
        return running;
      },
    }),
    {
      name: 'dreamGarage',
      partialize: (state) => ({ cars: state.cars, accountIds: state.accountIds }),
    },
  ),
);
shareBetweenTabs(useGarageStore);

/** Test seam: forget the in-memory sync state between tests. */
export function __resetGarageSyncForTests(): void {
  syncGeneration = 0;
  syncing = null;
}
