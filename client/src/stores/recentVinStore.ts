import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { VinDecodeResult } from '../services/api';
import { shareBetweenTabs } from './shareBetweenTabs';

/** A VIN looked up on this device, with what it decoded as to know it by. */
export interface RecentVin {
  vin: string;
  /** "2003 Honda Accord", as the decoder gave it; null when it named nothing. */
  title: string | null;
  /** Saved with no connection: looked up once there is one. */
  pending?: boolean;
  /** The car on CarInfo it matched: the scanned cars go to Compare together. */
  carId?: string;
}

/** The newest few: a lot walked in an afternoon, not a record. */
export const MAX_RECENT_VINS = 6;

interface RecentVinStore {
  vins: RecentVin[];
  /** Puts the VIN first, once. */
  record: (entry: RecentVin) => void;
  /** Saved with no connection: first in the list, to look up later unless it was looked up before. */
  keep: (vin: string) => void;
  /** A saved VIN's lookup came back: its name and car, where it is in the list. */
  settle: (vin: string, found: Pick<RecentVin, 'title' | 'carId'> | null) => void;
  remove: (vin: string) => void;
  clear: () => void;
}

/**
 * The VINs looked up on this device, newest first: someone walking a lot,
 * scanning one car after another, goes back to any of them with a tap. Kept in
 * this browser's storage only; never sent.
 */
export const useRecentVinStore = create<RecentVinStore>()(
  persist(
    (set) => ({
      vins: [],
      record: (entry) =>
        set((state) => ({
          vins: [entry, ...state.vins.filter((v) => v.vin !== entry.vin)].slice(0, MAX_RECENT_VINS),
        })),
      keep: (vin) =>
        set((state) => {
          const known = state.vins.find((v) => v.vin === vin);
          const entry = known && !known.pending ? known : { vin, title: null, pending: true };
          return {
            vins: [entry, ...state.vins.filter((v) => v.vin !== vin)].slice(0, MAX_RECENT_VINS),
          };
        }),
      settle: (vin, found) =>
        set((state) => ({
          vins: state.vins.map((v) =>
            v.vin === vin && v.pending ? { vin, ...(found ?? { title: null }) } : v,
          ),
        })),
      remove: (vin) => set((state) => ({ vins: state.vins.filter((v) => v.vin !== vin) })),
      clear: () => set({ vins: [] }),
    }),
    { name: 'carinfo-recent-vins', version: 1 },
  ),
);
shareBetweenTabs(useRecentVinStore);

/** A decoded VIN as the recent list keeps it. */
export function recentVinEntry(result: VinDecodeResult): RecentVin {
  const title = [result.year, result.make, result.model].filter(Boolean).join(' ');
  const carId = result.catalog?.cars?.[0]?.id;
  return { vin: result.vin, title: title || null, ...(carId ? { carId } : {}) };
}
