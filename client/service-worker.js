/**
 * The service worker: the VIN page and its camera open, and read a VIN, with
 * no signal, as on a dealer's lot. vite.config.ts writes this build's file
 * list over BUILD and serves it as /sw.js; the app registers it in main.tsx.
 *
 * - Pages: the network's, fresh. With no network, the app's shell, which
 *   opens any page; the app says what needs a connection. A slow network
 *   (nothing in four seconds) gets the shell only for the pages whose code
 *   is stored, the VIN page and saved cars: the shell is this worker's
 *   build, and once a newer one is out the server no longer has that build's
 *   other pages, so a slow phone opened the shell and then failed to load
 *   the page it was asked for.
 * - Code, styles and fonts (/assets/, named by their content): the shell's
 *   as it installs, the VIN page's once that page asks (it does on opening),
 *   anything else once read. Kept for this build and the one before, so a
 *   tab opened before an update still loads its pages.
 * - The text reader (/ocr/<version>/, about 7 MB): stored once the VIN page
 *   has read it; only this build's version is kept.
 * - Saved cars: once someone has saved a car, the garage's and the car
 *   page's code, and each saved car's page data and records as the app lists
 *   them, refreshed whenever the list changes. Those answers stand in only
 *   when the network fails; the network's are always used when it answers.
 * - The rest of the API: never touched. The page says when it cannot be reached.
 */
const BUILD = { version: 'dev', shell: [], vin: [], garage: [], ocr: '/ocr' };

const SHELL = `carinfo-shell-${BUILD.version}`;
const READER = 'carinfo-ocr';
const VERSIONS = 'carinfo-versions';
const DATA = 'carinfo-saved-cars';
/** A screenshot shared from another app, until the ad check has read it. */
const SHARED = 'carinfo-shared';
/** A saved car's page data or records: what its page and the garage ask for. */
const SAVED_CAR_DATA = /^\/api\/cars\/[^/]+\/(dashboard|records)$/;
const PAGE_WAIT_MS = 4000;
// The page asks for its script and styles with an Origin header the install
// did not send; a server that varies on it would make a stored copy miss.
// Every stored file is named for its content, so any copy will do.
const ANY_VARY = { ignoreVary: true };

self.addEventListener('install', (event) => {
  // In charge as soon as the shell is stored: the worker before this one
  // serves an older build's shell.
  self.skipWaiting();
  event.waitUntil(caches.open(SHELL).then((cache) => cache.addAll(BUILD.shell)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const store = await caches.open(VERSIONS);
      const saved = await store.match('/versions');
      const before = saved ? await saved.json().catch(() => []) : [];
      const kept = [...before.filter((version) => version !== BUILD.version), BUILD.version].slice(
        -2,
      );
      await store.put('/versions', new Response(JSON.stringify(kept)));
      for (const name of await caches.keys()) {
        const version = name.startsWith('carinfo-shell-') && name.slice('carinfo-shell-'.length);
        if (version && !kept.includes(version)) await caches.delete(name);
      }
      const reader = await caches.open(READER);
      for (const request of await reader.keys()) {
        if (!new URL(request.url).pathname.startsWith(`${BUILD.ocr}/`))
          await reader.delete(request);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  // The VIN page, on opening: keep its code, camera included, for a lot with no signal.
  if (event.data?.type === 'keep-vin-page') event.waitUntil(keepFiles(BUILD.vin));
  // The saved cars, as the list changes: the pages' code, and each car's data
  // fetched now, dropping cars no longer saved.
  if (event.data?.type === 'keep-garage') event.waitUntil(keepGarage(event.data.data ?? []));
});

async function keepFiles(files) {
  const cache = await caches.open(SHELL);
  for (const file of files) if (!(await caches.match(file, ANY_VARY))) await cache.add(file);
}

async function keepGarage(urls) {
  const wanted = urls.filter((url) => SAVED_CAR_DATA.test(new URL(url, self.location).pathname));
  const data = await caches.open(DATA);
  const keep = new Set(wanted.map((url) => new URL(url, self.location).href));
  for (const request of await data.keys()) if (!keep.has(request.url)) await data.delete(request);
  if (!wanted.length) return;
  await keepFiles(BUILD.garage).catch(() => {});
  for (const url of wanted) {
    const response = await fetch(url).catch(() => null);
    if (response?.status === 200) await data.put(url, response);
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  // A screenshot of an ad shared from another app (the manifest's share_target).
  if (request.method === 'POST' && new URL(request.url).pathname === '/check-ad') {
    event.respondWith(sharedAd(request));
    return;
  }
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) {
    if (SAVED_CAR_DATA.test(url.pathname)) event.respondWith(savedCarData(request, event));
    return;
  }
  if (request.mode === 'navigate') event.respondWith(page(request));
  else if (url.pathname.startsWith(`${BUILD.ocr}/`))
    event.respondWith(kept(request, READER, event));
  else if (url.pathname.startsWith('/assets/')) event.respondWith(kept(request, SHELL, event));
  else event.respondWith(stored(request));
});

/**
 * A screenshot shared to the site from another app, kept for the ad check to
 * read (components/AdCheck.tsx, on the Check a car page), which it is sent on
 * to. Nothing leaves the device: the share never reaches the server.
 */
async function sharedAd(request) {
  try {
    const file = (await request.formData()).get('screenshot');
    if (file && typeof file !== 'string') {
      const cache = await caches.open(SHARED);
      await cache.put(
        '/shared-ad',
        new Response(file, { headers: { 'Content-Type': file.type || 'image/png' } }),
      );
    }
  } catch {
    // Nothing usable was shared: the page opens to choose a screenshot.
  }
  return Response.redirect(new URL('/vin?by=ad&shared=1', self.location.origin).href, 303);
}

/**
 * The network's page. The shell stands in when the network is down, and when
 * it is slow for a page the shell can open on its own (worksOffline); any
 * other page waits for the network, however long it takes.
 */
async function page(request) {
  const network = fetch(request).catch(() => null);
  const answer = (await worksOffline(new URL(request.url).pathname))
    ? await Promise.race([network, new Promise((resolve) => setTimeout(resolve, PAGE_WAIT_MS))])
    : await network;
  return answer ?? (await shell()) ?? (await network) ?? Response.error();
}

/** This worker's own build's shell; an older kept one only if it has none. */
async function shell() {
  const own = await caches.open(SHELL).then((cache) => cache.match('/index.html', ANY_VARY));
  return own ?? (await caches.match('/index.html', ANY_VARY));
}

/**
 * Whether the shell opens this page with no network: the VIN page once its
 * code is stored, and the garage and a car's page once saved cars' are.
 */
async function worksOffline(pathname) {
  const files =
    pathname === '/vin'
      ? BUILD.vin
      : pathname === '/garage' || /^\/car\/[^/]+$/.test(pathname)
        ? BUILD.garage
        : [];
  if (!files.length) return false;
  const cache = await caches.open(SHELL);
  for (const file of files) if (!(await cache.match(file, ANY_VARY))) return false;
  return true;
}

/** A stored copy first; otherwise the network's, stored for next time. */
async function kept(request, cacheName, event) {
  const hit = await caches.match(request, ANY_VARY);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.status === 200) {
    const copy = response.clone();
    event.waitUntil(caches.open(cacheName).then((cache) => cache.put(request, copy)));
  }
  return response;
}

/**
 * The network's answer, which also refreshes a saved car's stored copy; with
 * no network, the stored copy: for this region and distance if it has one,
 * else the car's under another, better than nothing on a lot.
 */
async function savedCarData(request, event) {
  try {
    const response = await fetch(request);
    if (response.status === 200) {
      const copy = response.clone();
      event.waitUntil(
        caches.open(DATA).then(async (data) => {
          if (await data.match(request, ANY_VARY)) await data.put(request, copy);
        }),
      );
    }
    return response;
  } catch (error) {
    const data = await caches.open(DATA);
    const stored =
      (await data.match(request, ANY_VARY)) ??
      (await data.match(request, { ...ANY_VARY, ignoreSearch: true }));
    if (stored) return stored;
    throw error;
  }
}

/** The shell's own files from the store, anything else from the network. */
async function stored(request) {
  return (await caches.match(request, ANY_VARY)) ?? fetch(request);
}
