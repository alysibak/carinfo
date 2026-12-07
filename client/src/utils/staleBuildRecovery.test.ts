import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  installStaleBuildRecovery,
  isReloading,
  reloadFresh,
  type RecoveryHost,
} from './staleBuildRecovery';

function makeHost(overrides: Partial<RecoveryHost> = {}) {
  const target = new EventTarget();
  const store = new Map<string, string>();
  const host = {
    addEventListener: target.addEventListener.bind(target),
    sessionStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    },
    location: { reload: vi.fn() },
    navigator: { onLine: true },
    ...overrides,
  };
  installStaleBuildRecovery(host as RecoveryHost);
  /** Fire the event Vite dispatches when a dynamic import fails; true if handled. */
  const chunkFails = () =>
    !target.dispatchEvent(new Event('vite:preloadError', { cancelable: true }));
  /** The page starts to be left: a link away, a typed address. */
  const leaves = () => target.dispatchEvent(new Event('beforeunload'));
  return { host, chunkFails, leaves };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-09-24T12:00:00Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('installStaleBuildRecovery', () => {
  it('reloads to pick up the new build instead of showing the error screen', () => {
    const { host, chunkFails } = makeHost();
    expect(chunkFails()).toBe(true);
    expect(host.location.reload).toHaveBeenCalledTimes(1);
  });

  it('does not loop: a second failure right after the reload surfaces normally', () => {
    const { host, chunkFails } = makeHost();
    chunkFails();
    vi.advanceTimersByTime(3_000);
    expect(chunkFails()).toBe(false);
    expect(host.location.reload).toHaveBeenCalledTimes(1);

    // A later deploy gets its own recovery.
    vi.advanceTimersByTime(60_000);
    expect(chunkFails()).toBe(true);
    expect(host.location.reload).toHaveBeenCalledTimes(2);
  });

  it('stays put while the page is being left, whose loads the browser cancels', () => {
    const { host, chunkFails, leaves } = makeHost();
    // Leaving: Safari cancels what the page was still loading.
    leaves();
    expect(chunkFails()).toBe(false);
    expect(host.location.reload).not.toHaveBeenCalled();
    // A navigation called off: the page is still here, and recovers as before.
    vi.advanceTimersByTime(3_000);
    expect(chunkFails()).toBe(true);
    expect(host.location.reload).toHaveBeenCalledTimes(1);
  });

  it('stays put when offline, where a reload would lose the page', () => {
    const { host, chunkFails } = makeHost({ navigator: { onLine: false } });
    expect(chunkFails()).toBe(false);
    expect(host.location.reload).not.toHaveBeenCalled();
  });

  it('does nothing when storage is blocked, since it could not guard against a loop', () => {
    const blocked = {
      getItem: () => {
        throw new DOMException('denied', 'SecurityError');
      },
      setItem: () => {},
    };
    const { host, chunkFails } = makeHost({ sessionStorage: blocked });
    expect(chunkFails()).toBe(false);
    expect(host.location.reload).not.toHaveBeenCalled();
  });
});

describe('reloadFresh', () => {
  /** A page whose service worker may have a newer build to take over with. */
  function withWorker(update: (registration: { installing: object | null }) => void) {
    const workers = new EventTarget();
    const registration = {
      installing: null as object | null,
      waiting: null as object | null,
      update: vi.fn(async () => update(registration)),
    };
    const host = {
      addEventListener: () => {},
      sessionStorage: { getItem: () => null, setItem: () => {} },
      location: { reload: vi.fn() },
      navigator: {
        onLine: true,
        serviceWorker: {
          getRegistration: async () => registration,
          addEventListener: workers.addEventListener.bind(workers),
        },
      },
    } as unknown as RecoveryHost;
    return {
      host,
      registration,
      takeOver: () => workers.dispatchEvent(new Event('controllerchange')),
    };
  }

  it('updates the service worker first and reloads once the new one is in charge', async () => {
    const { host, registration, takeOver } = withWorker((r) => {
      r.installing = {};
    });
    reloadFresh(host);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(registration.update).toHaveBeenCalledTimes(1);
    // The older worker would open the same old shell: no reload until the new one takes over.
    expect(host.location.reload).not.toHaveBeenCalled();
    takeOver();
    await vi.advanceTimersByTimeAsync(0);
    expect(host.location.reload).toHaveBeenCalledTimes(1);
    expect(isReloading()).toBe(true);
  });

  it('reloads straight away when there is no newer worker', async () => {
    const { host } = withWorker(() => {});
    reloadFresh(host);
    await vi.advanceTimersByTimeAsync(0);
    expect(host.location.reload).toHaveBeenCalledTimes(1);
  });

  it('reloads all the same when the new worker never takes over', async () => {
    const { host } = withWorker((r) => {
      r.installing = {};
    });
    reloadFresh(host);
    await vi.advanceTimersByTimeAsync(7_000);
    expect(host.location.reload).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1_500);
    expect(host.location.reload).toHaveBeenCalledTimes(1);
  });
});
