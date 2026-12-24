import { locale } from '../i18n';
import * as api from '../services/apiCore';
import { useRegionStore } from '../stores/regionStore';
import type { CarSpecs } from '../types/car.types';
import { PAGE_PHOTO_SIZES, photoImageAttributes } from './carPhotos';

/**
 * A page's data asked for while its code is still on the way. The car and
 * model pages load as their own chunks and only then asked for the car: on a
 * slow phone connection the request waited most of a second for code it
 * does not need. The entry chunk now starts it, and the page takes it.
 */
const started = new Map<string, { request: Promise<unknown>; at: number }>();

/** How long a request started ahead stays the page's to take. */
const KEEP_MS = 60_000;

function prefetch<T>(key: string, load: () => Promise<T>): Promise<T> {
  const now = Date.now();
  for (const [old, entry] of started) if (now - entry.at > KEEP_MS) started.delete(old);
  const running = started.get(key);
  if (running) return running.request as Promise<T>;
  const request = load();
  const entry = { request, at: now };
  started.set(key, entry);
  // The page reports a failure when it takes the request. One that fails
  // first is dropped, so the page asks again rather than show an error from a
  // link the pointer rested on earlier; none surfaces as unhandled.
  request.catch(() => {
    if (started.get(key) === entry) started.delete(key);
  });
  return request;
}

/** The request started for this key, once: a later visit asks afresh. */
export function takePrefetched<T>(key: string): Promise<T> | undefined {
  const entry = started.get(key);
  started.delete(key);
  if (!entry || Date.now() - entry.at > KEEP_MS) return undefined;
  return entry.request as Promise<T>;
}

/** By language too: a page in French asks for its recalls' notices in French. */
export const dashboardKey = (id: string, region: string, annualKm?: number | null) =>
  `dashboard:${id}:${region}${annualKm ? `:${annualKm}` : ''}${locale() === 'fr' ? ':fr' : ''}`;
export const modelKey = (make: string, model: string) => `model:${make}/${model}`;
export const modelYearKey = (make: string, model: string, year: number) =>
  `model-year:${make}/${model}/${year}`;

/** Commons' resized photos, which the car and model pages open with. */
const PHOTO_ORIGIN = 'https://thumb.wikimedia.org';

function preconnect(origin: string) {
  if (document.head.querySelector(`link[rel="preconnect"][href="${origin}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'preconnect';
  link.href = origin;
  document.head.appendChild(link);
}

/**
 * The page's photo, the largest thing on it, fetched as soon as the data
 * names it rather than once the page's code has drawn it.
 */
function preloadPhoto(photo: CarSpecs['photo']) {
  const image = photoImageAttributes(photo, PAGE_PHOTO_SIZES);
  if (!image) return;
  for (const preloaded of document.head.querySelectorAll('link[rel="preload"][as="image"]')) {
    if (preloaded.getAttribute('href') === image.src) return;
  }
  const link = document.createElement('link');
  link.rel = 'preload';
  link.setAttribute('as', 'image');
  link.href = image.src;
  if (image.srcSet) link.setAttribute('imagesrcset', image.srcSet);
  if (image.sizes) link.setAttribute('imagesizes', image.sizes);
  link.setAttribute('fetchpriority', 'high');
  link.referrerPolicy = 'no-referrer';
  document.head.appendChild(link);
}

/** A head start is never worth breaking the page over. */
function whenSafe(step: () => void) {
  try {
    step();
  } catch {
    // The page fetches the photo itself.
  }
}

/** The photo the data names, once it arrives. */
function preloadPhotoOf(photo: Promise<CarSpecs['photo']>) {
  preconnect(PHOTO_ORIGIN);
  photo.then(
    (found) => whenSafe(() => preloadPhoto(found)),
    () => {},
  );
}

interface Ahead {
  /**
   * The page's photo too, once the data names it: for a page being opened,
   * not for a link the pointer merely rests on.
   */
  photo?: boolean;
}

/** Starts the data request of the page this address opens, where it has one. */
export function prefetchForPath(pathname: string, { photo = true }: Ahead = {}): void {
  try {
    const car = /^\/car\/([^/]+)\/?$/.exec(pathname);
    if (car) {
      const id = decodeURIComponent(car[1]);
      const { region, annualKm } = useRegionStore.getState();
      const request = prefetch(dashboardKey(id, region, annualKm), () =>
        api.getCarDashboard(id, region, annualKm),
      );
      if (photo) preloadPhotoOf(request.then((found) => found.car.photo));
      return;
    }
    const modelYear = /^\/models\/([^/]+)\/([^/]+)\/(\d{4})\/?$/.exec(pathname);
    if (modelYear) {
      const [make, name, year] = [
        decodeURIComponent(modelYear[1]),
        decodeURIComponent(modelYear[2]),
        parseInt(modelYear[3], 10),
      ];
      // Its cards show no photos, so there is none to preload.
      prefetch(modelYearKey(make, name, year), () => api.getModelYearOverview(make, name, year));
      return;
    }
    const model = /^\/models\/([^/]+)\/([^/]+)\/?$/.exec(pathname);
    if (model) {
      const [make, name] = [decodeURIComponent(model[1]), decodeURIComponent(model[2])];
      const request = prefetch(modelKey(make, name), () => api.getModelOverview(make, name));
      if (photo) preloadPhotoOf(request.then((found) => found.lead.photo));
    }
  } catch {
    // A malformed address: the page itself says so.
  }
}

/** A pointer resting this long on a link usually goes on to click it. */
export const HOVER_MS = 65;

/** The page of this site a link opens, other than the one on screen. */
function linkedPath(target: EventTarget | null): string | null {
  const link = target instanceof Element ? target.closest('a[href]') : null;
  if (!(link instanceof HTMLAnchorElement)) return null;
  if ((link.target && link.target !== '_self') || link.hasAttribute('download')) return null;
  if (link.origin !== window.location.origin) return null;
  if (link.pathname === window.location.pathname) return null;
  return link.pathname;
}

/**
 * Links to car and model pages ask for the page's data before it opens: while
 * a mouse rests on one, and with the click itself (a tap, a key). The click
 * used to load the page's code, and only then ask for its car. The code is
 * left to the click: after a deploy, code that fails to load reloads the tab
 * (staleBuildRecovery.ts), and a resting pointer must not do that.
 */
export function installIntentPrefetch(): () => void {
  let resting = 0;
  const onPointerOver = (event: PointerEvent) => {
    window.clearTimeout(resting);
    // A finger touching a card may be starting a scroll: it waits for the tap.
    if (event.pointerType !== 'mouse') return;
    const path = linkedPath(event.target);
    if (path) resting = window.setTimeout(() => prefetchForPath(path, { photo: false }), HOVER_MS);
  };
  const onClick = (event: MouseEvent) => {
    // A new tab or window opens the page there, not here.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    const path = linkedPath(event.target);
    if (path) prefetchForPath(path);
  };
  document.addEventListener('pointerover', onPointerOver, { passive: true });
  document.addEventListener('click', onClick);
  return () => {
    window.clearTimeout(resting);
    document.removeEventListener('pointerover', onPointerOver);
    document.removeEventListener('click', onClick);
  };
}
