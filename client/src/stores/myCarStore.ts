import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { RecentCar } from './recentStore';

interface MyCarStore {
  /** The car someone drives now; none until they say. */
  car: RecentCar | null;
  set: (car: RecentCar) => void;
  clear: () => void;
}

/**
 * The car someone drives now, which every car page sets itself against: its
 * fuel use, running costs, crash rating, power and value beside the page's.
 * Kept in this browser's storage only; never sent.
 */
export const useMyCarStore = create<MyCarStore>()(
  persist(
    (set) => ({
      car: null,
      set: (car) => set({ car }),
      clear: () => set({ car: null }),
    }),
    { name: 'carinfo-my-car', version: 1 },
  ),
);
