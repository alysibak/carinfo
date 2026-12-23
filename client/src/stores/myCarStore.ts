import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { RecentCar } from './recentStore';
import { shareBetweenTabs } from './shareBetweenTabs';

interface MyCarStore {
  /** The car someone drives now; none until they say. */
  car: RecentCar | null;
  set: (car: RecentCar) => void;
  clear: () => void;
}

/**
 * The car someone drives now, which leads every other car page's list of
 * alternatives with how it differs (components/SimilarCars.tsx). Kept in
 * this browser's storage only; never sent.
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
shareBetweenTabs(useMyCarStore);
