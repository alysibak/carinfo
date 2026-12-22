// @vitest-environment node
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { runInNewContext } from 'vm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The service worker's pages (client/service-worker.js), run as the browser
 * runs it, with a Cache Storage in memory and a network the test controls.
 * The rule kept here: the stored shell is this worker's build, and a slow
 * phone that opens it for a page whose code is not stored opens an older
 * build than the server's, which then fails to load that page.
 */
const ORIGIN = 'https://carinfo.example';
const BUILD = {
  version: 'b2',
  shell: ['/index.html', '/assets/index-AAAAAAAA.js'],
  vin: ['/assets/VinDecoder-BBBBBBBB.js'],
  garage: ['/assets/DreamGarage-CCCCCCCC.js', '/assets/CarDetail-DDDDDDDD.js'],
  ocr: '/ocr/v1',
};
const SOURCE = readFileSync(resolve(__dirname, '../../service-worker.js'), 'utf8').replace(
  /const BUILD = \{[^}]*\};/,
  `const BUILD = ${JSON.stringify(BUILD)};`,
);

type Network = (url: string) => Promise<Response>;

/** A worker on a phone: its stores, and what the network does. */
function worker(network: Network) {
  const stores = new Map<string, Map<string, Response>>();
  const keyOf = (request: string | { url: string }) =>
    new URL(typeof request === 'string' ? request : request.url, ORIGIN).href;
  const store = (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const files = stores.get(name)!;
    return {
      match: async (request: string | { url: string }) => files.get(keyOf(request))?.clone(),
      put: async (request: string | { url: string }, response: Response) =>
        void files.set(keyOf(request), response),
      keys: async () => [...files.keys()].map((url) => ({ url })),
      delete: async (request: { url: string }) => files.delete(request.url),
    };
  };
  const caches = {
    open: async (name: string) => store(name),
    // As the browser does: every store, oldest first.
    match: async (request: string | { url: string }) => {
      for (const files of stores.values()) {
        const hit = files.get(keyOf(request));
        if (hit) return hit.clone();
      }
      return undefined;
    },
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
  };
  const listeners: Record<string, (event: unknown) => void> = {};
  const self = {
    addEventListener: (type: string, listener: (event: unknown) => void) => {
      listeners[type] = listener;
    },
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
    location: new URL(`${ORIGIN}/sw.js`),
  };
  runInNewContext(SOURCE, {
    self,
    caches,
    fetch: (request: string | { url: string }) => network(keyOf(request)),
    Response,
    URL,
    setTimeout: (...args: Parameters<typeof setTimeout>) => setTimeout(...args),
  });

  /** Opens a page as a tap on a link does; resolves with the page's text. */
  const open = (path: string) => {
    let answer: Promise<Response> | undefined;
    listeners.fetch({
      request: { url: `${ORIGIN}${path}`, method: 'GET', mode: 'navigate' },
      respondWith: (response: Promise<Response>) => {
        answer = response;
      },
      waitUntil: () => {},
    });
    let text: string | undefined;
    const done = answer!.then(async (response) => {
      text = await response.text();
      return text;
    });
    return { done, now: () => text };
  };
  /** Shares a form to the site from another app, as Android's share sheet does. */
  const share = (form: FormData) => {
    let answer: Promise<Response> | undefined;
    listeners.fetch({
      request: {
        url: `${ORIGIN}/check-ad`,
        method: 'POST',
        mode: 'navigate',
        formData: async () => form,
      },
      respondWith: (response: Promise<Response>) => {
        answer = response;
      },
      waitUntil: () => {},
    });
    return answer!;
  };
  /** What a store holds for a path. */
  const kept = async (cache: string, path: string) => (await caches.open(cache)).match(path);
  /** Stores files as the worker does: the shell as it installs, the rest as asked. */
  const holds = async (cache: string, files: string[], body = 'stored') => {
    const opened = await caches.open(cache);
    for (const file of files) await opened.put(file, new Response(body));
  };
  return { open, holds, share, kept };
}

/** A network that answers after `ms`, or never, or not at all. */
const slow = (ms: number) => () =>
  new Promise<Response>((done) => setTimeout(() => done(new Response('fresh')), ms));
const down = () => Promise.reject(new TypeError('Failed to fetch'));

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('service worker pages', () => {
  it('waits for the network for a page whose code is not stored, however slow', async () => {
    const phone = worker(slow(9_000));
    await phone.holds('carinfo-shell-b2', ['/index.html'], 'shell');
    const page = phone.open('/install');
    await vi.advanceTimersByTimeAsync(5_000);
    // The shell here once opened an older build, which failed to load the page.
    expect(page.now()).toBeUndefined();
    await vi.advanceTimersByTimeAsync(4_000);
    expect(await page.done).toBe('fresh');
  });

  it('opens the VIN page from the stored shell when the network is slow, its code stored', async () => {
    const phone = worker(slow(60_000));
    await phone.holds('carinfo-shell-b2', ['/index.html'], 'shell');
    await phone.holds('carinfo-shell-b2', BUILD.vin);
    const page = phone.open('/vin');
    await vi.advanceTimersByTimeAsync(4_000);
    expect(await page.done).toBe('shell');
  });

  it('waits for the network for the VIN page before its code is stored', async () => {
    const phone = worker(slow(8_000));
    await phone.holds('carinfo-shell-b2', ['/index.html'], 'shell');
    const page = phone.open('/vin');
    await vi.advanceTimersByTimeAsync(5_000);
    expect(page.now()).toBeUndefined();
    await vi.advanceTimersByTimeAsync(3_000);
    expect(await page.done).toBe('fresh');
  });

  it('opens saved cars and the garage from the shell once their code is stored', async () => {
    const phone = worker(slow(60_000));
    await phone.holds('carinfo-shell-b2', ['/index.html'], 'shell');
    await phone.holds('carinfo-shell-b2', BUILD.garage);
    const car = phone.open('/car/toyota-rav4-2019');
    const checklist = phone.open('/car/toyota-rav4-2019/checklist');
    await vi.advanceTimersByTimeAsync(4_000);
    expect(await car.done).toBe('shell');
    // The checklist's code is not among them: it waits.
    expect(checklist.now()).toBeUndefined();
  });

  it('opens any page from the shell with no network at all', async () => {
    const phone = worker(down);
    await phone.holds('carinfo-shell-b2', ['/index.html'], 'shell');
    expect(await phone.open('/recalls').done).toBe('shell');
  });

  it('opens its own build’s shell, not an older one kept beside it', async () => {
    const phone = worker(down);
    await phone.holds('carinfo-shell-b1', ['/index.html'], 'older shell');
    await phone.holds('carinfo-shell-b2', ['/index.html'], 'shell');
    expect(await phone.open('/vin').done).toBe('shell');
  });

  it('takes the network’s page when it answers in time', async () => {
    const phone = worker(slow(500));
    await phone.holds('carinfo-shell-b2', ['/index.html'], 'shell');
    await phone.holds('carinfo-shell-b2', BUILD.vin);
    const page = phone.open('/vin');
    await vi.advanceTimersByTimeAsync(500);
    expect(await page.done).toBe('fresh');
  });
});

describe('a screenshot shared from another app', () => {
  it('is kept on the phone for the ad check, which it is sent on to', async () => {
    const phone = worker(down);
    const form = new FormData();
    form.append('screenshot', new Blob(['picture'], { type: 'image/png' }), 'ad.png');
    const response = await phone.share(form);
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe(`${ORIGIN}/vin?by=ad&shared=1`);
    const picture = await phone.kept('carinfo-shared', '/shared-ad');
    expect(await picture?.text()).toBe('picture');
    expect(picture?.headers.get('content-type')).toBe('image/png');
  });

  it('still opens the ad check when nothing usable came', async () => {
    const phone = worker(down);
    const form = new FormData();
    form.append('text', 'a link, not a picture');
    const response = await phone.share(form);
    expect(response.headers.get('location')).toBe(`${ORIGIN}/vin?by=ad&shared=1`);
    expect(await phone.kept('carinfo-shared', '/shared-ad')).toBeUndefined();
  });
});
