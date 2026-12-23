import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CarSpecs, SearchQuery, SearchResults } from '../types/car.types';
import * as api from '../services/apiCore';
import { MAX_COMPARE } from '../utils/compareIds';
import { shareBetweenTabs } from './shareBetweenTabs';
import { msg, t } from '../i18n';

export type CompareAddResult =
  | { ok: true; swappedOut?: CarSpecs }
  | { ok: false; reason: 'duplicate' | 'limit'; message: string };

interface CarStore {
  // Search state
  searchResults: SearchResults | null;
  /** The search `searchResults` answer, as JSON: a page tells whether they answer its own. */
  searchedFor: string | null;
  searchQuery: SearchQuery;
  isSearching: boolean;
  searchError: string | null;

  // Comparison state
  comparedCars: CarSpecs[];
  maxCompared: number;

  // Available filters
  availableMakes: string[];
  availableModels: string[];

  // Actions
  setSearchQuery: (query: SearchQuery) => void;
  performSearch: () => Promise<void>;
  addCarToComparison: (car: CarSpecs) => CompareAddResult;
  /** Add, or if full, replace the oldest compare slot. */
  addOrReplaceOldestInComparison: (car: CarSpecs) => CompareAddResult;
  replaceComparison: (cars: CarSpecs[]) => void;
  removeCarFromComparison: (carId: string) => void;
  clearComparison: () => void;
  loadMakes: () => Promise<void>;
  loadModels: (make: string) => Promise<void>;
}

/**
 * The search in flight. Live search fires as people type, and a broad query
 * ("toy") can answer after a narrower one ("toyota") sent later; without this
 * the stale response would overwrite the current one. Each search cancels its
 * predecessor, and only the latest may write results.
 */
let latestSearch: AbortController | null = null;

export const useCarStore = create<CarStore>()(
  persist(
    (set, get) => ({
      // Initial state
      searchResults: null,
      searchedFor: null,
      searchQuery: {
        query: '',
        filters: {},
        sort: { field: 'relevance', order: 'desc' },
        collapseByModel: true,
        limit: 36,
        offset: 0,
      },
      isSearching: false,
      searchError: null,
      comparedCars: [],
      maxCompared: MAX_COMPARE,
      availableMakes: [],
      availableModels: [],

      // Actions
      setSearchQuery: (query) => {
        set({ searchQuery: query });
      },

      performSearch: async () => {
        latestSearch?.abort();
        const request = new AbortController();
        latestSearch = request;
        set({ isSearching: true, searchError: null });
        const asked = get().searchQuery;
        try {
          const results = await api.searchCars(asked, { signal: request.signal });
          if (latestSearch !== request) return;
          set({
            searchResults: results,
            searchedFor: JSON.stringify(asked),
            isSearching: false,
            searchError: null,
          });
        } catch (error) {
          // Superseded: the newer search owns the loading and error state.
          if (latestSearch !== request) return;
          console.error('Search failed:', error);
          set({ isSearching: false, searchError: msg('Search failed. Please try again.') });
        } finally {
          if (latestSearch === request) latestSearch = null;
        }
      },

      addCarToComparison: (car) => {
        const { comparedCars, maxCompared } = get();
        if (comparedCars.some((c) => c.id === car.id)) {
          return { ok: false, reason: 'duplicate', message: t('Already in compare') };
        }
        if (comparedCars.length >= maxCompared) {
          return {
            ok: false,
            reason: 'limit',
            message: t('You can compare up to {max} vehicles at once. Remove one first.', {
              max: maxCompared,
            }),
          };
        }
        set({ comparedCars: [...comparedCars, car] });
        return { ok: true };
      },

      addOrReplaceOldestInComparison: (car) => {
        const { comparedCars, maxCompared } = get();
        if (comparedCars.some((c) => c.id === car.id)) {
          return { ok: false, reason: 'duplicate', message: t('Already in compare') };
        }
        if (comparedCars.length < maxCompared) {
          set({ comparedCars: [...comparedCars, car] });
          return { ok: true };
        }
        const [oldest, ...rest] = comparedCars;
        set({ comparedCars: [...rest, car] });
        return { ok: true, swappedOut: oldest };
      },

      replaceComparison: (cars) => {
        const seen = new Set<string>();
        const next: CarSpecs[] = [];
        for (const car of cars) {
          if (seen.has(car.id)) continue;
          seen.add(car.id);
          next.push(car);
          if (next.length >= get().maxCompared) break;
        }
        set({ comparedCars: next });
      },

      removeCarFromComparison: (carId) => {
        set({
          comparedCars: get().comparedCars.filter((car) => car.id !== carId),
        });
      },

      clearComparison: () => {
        set({ comparedCars: [] });
      },

      loadMakes: async () => {
        try {
          const makes = await api.getMakes();
          set({ availableMakes: makes });
        } catch (error) {
          console.error('Failed to load makes:', error);
        }
      },

      loadModels: async (make) => {
        try {
          const models = await api.getModelsByMake(make);
          set({ availableModels: models });
        } catch (error) {
          console.error('Failed to load models:', error);
        }
      },
    }),
    {
      name: 'carinfo-compare',
      // Only the comparison survives a reload — search results and filters are
      // re-fetched from the URL on every visit.
      partialize: (state) => ({ comparedCars: state.comparedCars }),
    },
  ),
);
shareBetweenTabs(useCarStore);
