const STORAGE_KEY = 'carinfo-stale-build-reload';
const LOOP_GUARD_MS = 10_000;
/** How long a page counts as being left: a navigation can yet be called off. */
const LEAVING_MS = 3_000;
/** The longest a reload waits for a newer service worker to take over. */
const TAKE_OVER_MS = 8_000;

/** The slice of `window` this needs, so tests can supply their own. */
export interface RecoveryHost {
  addEventListener(
    type: 'vite:preloadError' | 'beforeunload' | 'pagehide',
    listener: (event: Event) => void,
  ): void;
  sessionStorage: Pick<Storage, 'getItem' | 'setItem'>;
  location: Pick<Location, 'reload'>;
  navigator: Pick<Navigator, 'onLine'> & {
    serviceWorker?: Pick<ServiceWorkerContainer, 'getRegistration' | 'addEventListener'>;
  };
}

let reloading = false;

/** A reload into the newest build is under way: the error screen says so instead. */
export const isReloading = (): boolean => reloading;

/**
 * Reload once when a route's code fails to load after a deploy.
 *
 * Every deploy renames the hashed chunks. A tab opened before it still holds
 * the old index.html, so its next route change asks for a chunk that no
 * longer exists and the page falls into the error screen. Vite reports that as
 * `vite:preloadError`; a reload fetches the new build and the navigation just
 * works.
 *
 * It never reloads offline (the browser's offline page is worse than ours),
 * nor twice within ten seconds, so a failure a reload cannot fix still reaches
 * the error boundary instead of looping. Without session storage there is no
 * loop guard, so it does nothing. Nor while the page is being left: Safari
 * cancels the code a page was still loading (the VIN reader, fetched once the
 * page settles), and a reload then took the navigation back to that page.
 */
export function installStaleBuildRecovery(host: RecoveryHost = window): void {
  let leaving = false;
  const leave = () => {
    leaving = true;
    setTimeout(() => (leaving = false), LEAVING_MS);
  };
  host.addEventListener('beforeunload', leave);
  host.addEventListener('pagehide', leave);
  host.addEventListener('vite:preloadError', (event) => {
    if (leaving || !host.navigator.onLine) return;
    const now = Date.now();
    try {
      const last = Number(host.sessionStorage.getItem(STORAGE_KEY)) || 0;
      if (now - last < LOOP_GUARD_MS) return;
      host.sessionStorage.setItem(STORAGE_KEY, String(now));
    } catch {
      return;
    }
    event.preventDefault();
    reloadFresh(host);
  });
}

/**
 * Reloads into the build the server has now. The page may have opened from
 * the shell an older service worker stored, whose other pages the server no
 * longer has: a reload through that worker would open the same shell. So the
 * worker is asked to update first, and the reload waits, eight seconds at
 * most, for the new one to take over.
 */
export function reloadFresh(host: RecoveryHost = window): void {
  reloading = true;
  const workers = host.navigator.serviceWorker;
  if (!workers) {
    host.location.reload();
    return;
  }
  const takenOver = new Promise((resolve) => {
    workers.addEventListener('controllerchange', resolve, { once: true });
    setTimeout(resolve, TAKE_OVER_MS);
  });
  workers
    .getRegistration()
    .then(async (registration) => {
      if (!registration) return;
      await registration.update().catch(() => {});
      if (registration.installing || registration.waiting) await takenOver;
    })
    .catch(() => {})
    .finally(() => host.location.reload());
}
