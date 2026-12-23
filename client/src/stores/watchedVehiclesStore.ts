import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { isVehicleKind, type VehicleKindSlug } from '@carinfo/shared/vehicle-kinds';
import { shareBetweenTabs } from './shareBetweenTabs';

/**
 * A heavy-duty pickup or van, a car seat or a tire someone watches for
 * recalls: a model, or one of its years, with the recalls on file when they
 * last looked. A recall not among them is new to them.
 */
export interface WatchedVehicle {
  /** The model's page: "/heavy-duty/ford/f-250". */
  path: string;
  /** The year they have; none to watch every year. */
  year?: number;
  kind: VehicleKindSlug;
  make: string;
  name: string;
  /** Transport Canada's numbers for the recalls on file when they last looked. */
  seen: string[];
}

/** Room for a household's: more than this is a list to read, not to watch. */
export const MAX_WATCHED = 12;

export const watchKey = (item: Pick<WatchedVehicle, 'path' | 'year'>) =>
  item.year ? `${item.path}/${item.year}` : item.path;

interface WatchedVehiclesStore {
  items: WatchedVehicle[];
  /** Watches it, first in the list, noting the recalls on file now as seen. */
  watch: (item: WatchedVehicle) => void;
  unwatch: (key: string) => void;
  /** Notes these recalls as seen: they are no longer new. */
  markSeen: (key: string, numbers: string[]) => void;
}

/**
 * The vehicles watched on this device, newest first. Kept in this browser's
 * storage only; never sent.
 */
export const useWatchedVehiclesStore = create<WatchedVehiclesStore>()(
  persist(
    (set) => ({
      items: [],
      watch: (item) =>
        set((state) => ({
          items: [item, ...state.items.filter((i) => watchKey(i) !== watchKey(item))].slice(
            0,
            MAX_WATCHED,
          ),
        })),
      unwatch: (key) => set((state) => ({ items: state.items.filter((i) => watchKey(i) !== key) })),
      markSeen: (key, numbers) =>
        set((state) => ({
          items: state.items.map((i) =>
            watchKey(i) === key ? { ...i, seen: [...new Set([...i.seen, ...numbers])] } : i,
          ),
        })),
    }),
    {
      name: 'carinfo-watched-vehicles',
      version: 2,
      // Version 2: motorcycles, RVs and the other kinds no longer covered are
      // gone, and their watches with them.
      migrate: (persisted) => {
        const state = persisted as WatchedVehiclesStore;
        return { ...state, items: (state?.items ?? []).filter((i) => isVehicleKind(i.kind)) };
      },
    },
  ),
);
shareBetweenTabs(useWatchedVehiclesStore);

/** The recalls of a model, or of one of its years, by their numbers. */
export function recallNumbers(
  recalls: Array<{ number: string; years: number[] }>,
  year?: number,
): string[] {
  return recalls.filter((r) => year == null || r.years.includes(year)).map((r) => r.number);
}
