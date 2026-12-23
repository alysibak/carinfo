interface PersistedStore {
  persist: {
    getOptions: () => { name?: string };
    rehydrate: () => Promise<void> | void;
  };
}

/**
 * Keeps a stored list the same in every open tab. Each tab used to hold its
 * own copy and write all of it back: save a car from each of three tabs, and
 * only the last was in the garage. A tab now takes in what another writes as
 * it writes it, and again on coming back into view, as a sleeping tab is not
 * told.
 */
export function shareBetweenTabs(store: PersistedStore): void {
  if (typeof window === 'undefined') return;
  window.addEventListener('storage', (event) => {
    if (event.key === store.persist.getOptions().name) void store.persist.rehydrate();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void store.persist.rehydrate();
  });
}
