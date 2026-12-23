import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CarSpecs } from '../types/car.types';
import { HttpError } from '../services/http';
import type * as AccountApi from '../services/accountApi';

// Network calls are mocked; the error classifier is the real one, so these
// tests pin the contract between the store and what the API actually throws.
vi.mock('../services/accountApi', async (importOriginal) => ({
  ...(await importOriginal<typeof AccountApi>()),
  addMyGarageItem: vi.fn(),
  removeMyGarageItem: vi.fn(),
  putMyGarage: vi.fn(),
  getMyGarage: vi.fn(),
}));

const accountApi = await import('../services/accountApi');
const { useGarageStore, __resetGarageSyncForTests, FREE_GARAGE_LIMIT } =
  await import('./garageStore');

const api = vi.mocked(accountApi);

function car(id: string): CarSpecs {
  return {
    id,
    make: 'Toyota',
    model: id,
    year: 2022,
    provenance: {},
    engine: { fuelType: 'gasoline' },
    fuelEconomy: { city: 30, highway: 38, combined: 33 },
    transmission: { type: 'automatic' },
    driveType: 'FWD',
    bodyStyle: 'sedan',
  };
}

const ids = () => useGarageStore.getState().cars.map((c) => c.id);

/** The account as the server answers for it. */
const account = (carIds: string[], plan: 'free' | 'pro' = 'free') => ({
  ids: carIds,
  cars: carIds.map(car),
  plan,
  freeGarageLimit: FREE_GARAGE_LIMIT,
  garageLimit: plan === 'pro' ? null : FREE_GARAGE_LIMIT,
});

/** A promise the test resolves or rejects by hand, to interleave requests. */
function deferred<T = unknown>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  vi.resetAllMocks();
  __resetGarageSyncForTests();
  useGarageStore.setState({
    cars: [],
    accountIds: null,
    syncMode: 'local',
    plan: 'free',
    garageLimit: FREE_GARAGE_LIMIT,
    lastSyncError: null,
  });
});

describe('local garage', () => {
  it('adds, rejects duplicates and enforces the free cap', async () => {
    expect(await useGarageStore.getState().add(car('a'))).toEqual({ ok: true });
    expect(await useGarageStore.getState().add(car('a'))).toMatchObject({
      ok: false,
      reason: 'duplicate',
    });

    useGarageStore.setState({
      cars: Array.from({ length: FREE_GARAGE_LIMIT }, (_, i) => car(`c${i}`)),
    });
    expect(await useGarageStore.getState().add(car('x'))).toMatchObject({
      ok: false,
      reason: 'limit',
    });
  });

  it('never calls the API while local', async () => {
    await useGarageStore.getState().add(car('a'));
    await useGarageStore.getState().remove('a');
    expect(api.addMyGarageItem).not.toHaveBeenCalled();
    expect(api.removeMyGarageItem).not.toHaveBeenCalled();
  });
});

describe('cloud garage', () => {
  beforeEach(() => {
    useGarageStore.setState({ syncMode: 'cloud' });
  });

  it('keeps a car the account did not hear of, and sends it with the next sync', async () => {
    // It was taken off again under a message saying it was saved on this device.
    useGarageStore.setState({ cars: [car('a')], accountIds: ['a'] });
    api.addMyGarageItem.mockRejectedValueOnce(new Error('offline'));
    expect(await useGarageStore.getState().add(car('b'))).toEqual({ ok: true });
    expect(ids()).toEqual(['a', 'b']);
    expect(useGarageStore.getState().lastSyncError).toMatch(/saved on this device only/i);

    api.getMyGarage.mockResolvedValueOnce(account(['a']));
    api.putMyGarage.mockResolvedValueOnce(account(['a', 'b']));
    await useGarageStore.getState().syncFromCloud();
    expect(api.putMyGarage).toHaveBeenCalledWith(['a', 'b']);
    expect(ids()).toEqual(['a', 'b']);
    expect(useGarageStore.getState().lastSyncError).toBeNull();
  });

  it('surfaces the server’s cap as a limit result', async () => {
    api.addMyGarageItem.mockRejectedValueOnce(
      new HttpError('Free plan allows up to 10', 403, {
        success: false,
        code: 'GARAGE_LIMIT',
        limit: 10,
        error: 'Free plan allows up to 10',
      }),
    );
    const result = await useGarageStore.getState().add(car('a'));
    expect(result).toEqual({
      ok: false,
      reason: 'limit',
      limit: 10,
      message: 'Your garage holds up to 10 vehicles. Remove one to save another.',
    });
    expect(ids()).toEqual([]);
  });

  it('restores only the car whose removal failed', async () => {
    // Regression: the rollback restored the whole pre-removal snapshot, so a
    // concurrent removal was undone (B resurrected) along with the failed one.
    useGarageStore.setState({ cars: [car('a'), car('b'), car('c')] });
    const removeA = deferred();
    api.removeMyGarageItem
      .mockImplementationOnce(() => removeA.promise as Promise<never>)
      .mockResolvedValueOnce(undefined as never);

    const pendingA = useGarageStore.getState().remove('a');
    await useGarageStore.getState().remove('b'); // succeeds
    removeA.reject(new Error('network'));
    await pendingA;

    expect(ids()).toEqual(['a', 'c']); // a restored in place, b stays removed
  });

  it('does not drop a car added while a removal was in flight', async () => {
    useGarageStore.setState({ cars: [car('a')] });
    const removeA = deferred();
    api.removeMyGarageItem.mockImplementationOnce(() => removeA.promise as Promise<never>);
    api.addMyGarageItem.mockResolvedValueOnce({
      ids: ['c'],
      plan: 'free',
      freeGarageLimit: 10,
      garageLimit: 10,
    });

    const pendingA = useGarageStore.getState().remove('a');
    await useGarageStore.getState().add(car('c'));
    removeA.reject(new Error('network'));
    await pendingA;

    expect(new Set(ids())).toEqual(new Set(['a', 'c']));
  });

  it('keeps later additions when a clear fails', async () => {
    useGarageStore.setState({ cars: [car('a'), car('b')] });
    const clearCall = deferred();
    api.putMyGarage.mockImplementationOnce(() => clearCall.promise as Promise<never>);
    api.addMyGarageItem.mockResolvedValueOnce({
      ids: ['c'],
      plan: 'free',
      freeGarageLimit: 10,
      garageLimit: 10,
    });

    const pendingClear = useGarageStore.getState().clear();
    await useGarageStore.getState().add(car('c'));
    clearCall.reject(new Error('network'));
    await pendingClear;

    expect(new Set(ids())).toEqual(new Set(['a', 'b', 'c']));
  });
});

describe('syncFromCloud', () => {
  it('merges device and account garages', async () => {
    useGarageStore.setState({ cars: [car('local')] });
    api.getMyGarage.mockResolvedValueOnce({
      ids: ['remote'],
      cars: [car('remote')],
      plan: 'free',
      freeGarageLimit: 10,
      garageLimit: 10,
    });
    api.putMyGarage.mockResolvedValueOnce({
      ids: ['remote', 'local'],
      cars: [car('remote'), car('local')],
      plan: 'free',
      freeGarageLimit: 10,
      garageLimit: 10,
    });

    await useGarageStore.getState().syncFromCloud();

    expect(api.putMyGarage).toHaveBeenCalledWith(['remote', 'local']);
    expect(ids()).toEqual(['remote', 'local']);
    expect(useGarageStore.getState().syncMode).toBe('cloud');
  });

  it('keeps device-only cars that did not fit under the free cap', async () => {
    // Regression: 5 account + 7 device cars capped to 10 used to replace local
    // state with the 10 synced — deleting 2 cars that existed nowhere else.
    const remote = Array.from({ length: 5 }, (_, i) => car(`r${i}`));
    const local = Array.from({ length: 7 }, (_, i) => car(`l${i}`));
    useGarageStore.setState({ cars: local });

    api.getMyGarage.mockResolvedValueOnce({
      ids: remote.map((c) => c.id),
      cars: remote,
      plan: 'free',
      freeGarageLimit: 10,
      garageLimit: 10,
    });
    api.putMyGarage.mockImplementationOnce(async (sent: string[]) => {
      const all = [...remote, ...local];
      return {
        ids: sent,
        cars: sent.map((id) => all.find((c) => c.id === id)!),
        plan: 'free',
        freeGarageLimit: 10,
        garageLimit: 10,
      };
    });

    await useGarageStore.getState().syncFromCloud();

    expect(api.putMyGarage).toHaveBeenCalledWith(expect.arrayContaining(['r0', 'l0']));
    expect((api.putMyGarage.mock.calls[0][0] as string[]).length).toBe(10);
    expect(ids()).toHaveLength(12); // nothing lost
    expect(ids()).toEqual(expect.arrayContaining(['l5', 'l6']));
    expect(useGarageStore.getState().lastSyncError).toMatch(
      /2 vehicles are saved on this device only/,
    );
  });

  it('takes off a car removed on another device, instead of bringing it back', async () => {
    // Each page load used to send this device's whole list back to the account.
    useGarageStore.setState({ cars: [car('a'), car('b')], accountIds: ['a', 'b'] });
    api.getMyGarage.mockResolvedValueOnce(account(['a', 'c']));

    await useGarageStore.getState().syncFromCloud();

    expect(ids()).toEqual(['a', 'c']);
    expect(api.putMyGarage).not.toHaveBeenCalled();
    expect(useGarageStore.getState()).toMatchObject({ syncMode: 'cloud', accountIds: ['a', 'c'] });
  });

  it('tells the account of a car removed here while it could not be reached', async () => {
    useGarageStore.setState({ cars: [car('a'), car('b')], accountIds: ['a', 'b'] });
    await useGarageStore.getState().remove('a'); // offline: no sync yet, so local mode
    api.getMyGarage.mockResolvedValueOnce(account(['a', 'b']));
    api.putMyGarage.mockResolvedValueOnce(account(['b']));

    await useGarageStore.getState().syncFromCloud();

    expect(api.putMyGarage).toHaveBeenCalledWith(['b']);
    expect(ids()).toEqual(['b']);
  });

  it('leaves a garage from a lapsed Pro plan whole', async () => {
    // It was cut to the free plan's ten in the account, on the next page opened.
    const saved = Array.from({ length: 14 }, (_, i) => `pro${i}`);
    useGarageStore.setState({ cars: saved.map(car), accountIds: saved });
    api.getMyGarage.mockResolvedValueOnce(account(saved, 'free'));

    await useGarageStore.getState().syncFromCloud();

    expect(api.putMyGarage).not.toHaveBeenCalled();
    expect(ids()).toEqual(saved);
    expect(useGarageStore.getState().lastSyncError).toBeNull();
    // One can still be taken out of it.
    api.removeMyGarageItem.mockResolvedValueOnce(account(saved.slice(1)));
    await useGarageStore.getState().remove('pro0');
    expect(ids()).toEqual(saved.slice(1));
  });

  it('clears a car the data no longer has from the account', async () => {
    api.getMyGarage.mockResolvedValueOnce({ ...account(['a', 'gone']), cars: [car('a')] });
    api.putMyGarage.mockResolvedValueOnce(account(['a']));
    await useGarageStore.getState().syncFromCloud();
    expect(api.putMyGarage).toHaveBeenCalledWith(['a', 'gone']);
    expect(ids()).toEqual(['a']);
  });

  it('keeps a car saved while the account is still being read', async () => {
    // Saved in the first second of a visit, it was gone when the sync finished.
    const reading = deferred<Awaited<ReturnType<typeof accountApi.getMyGarage>>>();
    api.getMyGarage.mockImplementationOnce(() => reading.promise);
    api.putMyGarage.mockResolvedValueOnce(account(['a', 'new']));

    const sync = useGarageStore.getState().syncFromCloud();
    const save = useGarageStore.getState().add(car('new'));
    reading.resolve(account(['a']));
    await Promise.all([sync, save]);

    expect(api.putMyGarage).toHaveBeenCalledWith(['a', 'new']);
    expect(api.addMyGarageItem).not.toHaveBeenCalled(); // it went with the sync
    expect(ids()).toEqual(['a', 'new']);
  });

  it('keeps a car saved while the account is being written, and sends it after', async () => {
    useGarageStore.setState({ cars: [car('mine')] });
    const writing = deferred<Awaited<ReturnType<typeof accountApi.putMyGarage>>>();
    api.getMyGarage.mockResolvedValueOnce(account(['a']));
    api.putMyGarage.mockImplementationOnce(() => writing.promise);
    api.addMyGarageItem.mockResolvedValueOnce(account(['a', 'mine', 'late']));

    const sync = useGarageStore.getState().syncFromCloud();
    await vi.waitFor(() => expect(api.putMyGarage).toHaveBeenCalled());
    const save = useGarageStore.getState().add(car('late'));
    expect(api.addMyGarageItem).not.toHaveBeenCalled();
    writing.resolve(account(['a', 'mine']));
    await Promise.all([sync, save]);

    expect(api.addMyGarageItem).toHaveBeenCalledWith('late');
    expect(ids()).toEqual(['a', 'mine', 'late']);
    expect(useGarageStore.getState().accountIds).toEqual(['a', 'mine', 'late']);
  });

  it('does not bring back a car removed while the account is being written', async () => {
    useGarageStore.setState({ cars: [car('a'), car('mine')], accountIds: ['a'] });
    const writing = deferred<Awaited<ReturnType<typeof accountApi.putMyGarage>>>();
    api.getMyGarage.mockResolvedValueOnce(account(['a']));
    api.putMyGarage.mockImplementationOnce(() => writing.promise);
    api.removeMyGarageItem.mockResolvedValueOnce(account(['mine']));

    const sync = useGarageStore.getState().syncFromCloud();
    await vi.waitFor(() => expect(api.putMyGarage).toHaveBeenCalled());
    const removal = useGarageStore.getState().remove('a');
    writing.resolve(account(['a', 'mine']));
    await Promise.all([sync, removal]);

    expect(api.removeMyGarageItem).toHaveBeenCalledWith('a');
    expect(ids()).toEqual(['mine']);
  });

  it('keeps a car another tab saved while this one was reading the account', async () => {
    useGarageStore.setState({ cars: [car('a')], accountIds: ['a'] });
    const reading = deferred<Awaited<ReturnType<typeof accountApi.getMyGarage>>>();
    api.getMyGarage.mockImplementationOnce(() => reading.promise);
    api.putMyGarage.mockResolvedValueOnce(account(['a', 'b']));

    const sync = useGarageStore.getState().syncFromCloud();
    const written = { state: { cars: [car('a'), car('b')], accountIds: ['a', 'b'] }, version: 0 };
    localStorage.setItem('dreamGarage', JSON.stringify(written));
    window.dispatchEvent(new StorageEvent('storage', { key: 'dreamGarage' }));
    reading.resolve(account(['a'])); // answered before the other tab's save
    await sync;

    expect(ids()).toEqual(['a', 'b']);
  });

  it('does not take a car it has no details of for one removed here', async () => {
    // Over the limit, so the list is not sent back; nothing here says "remove it".
    const saved = [...Array.from({ length: 12 }, (_, i) => `pro${i}`), 'no-details'];
    const answer = { ...account(saved), cars: saved.slice(0, -1).map(car) };
    api.getMyGarage.mockResolvedValue(answer);
    await useGarageStore.getState().syncFromCloud();
    await useGarageStore.getState().syncFromCloud();
    expect(api.removeMyGarageItem).not.toHaveBeenCalled();
    expect(api.putMyGarage).not.toHaveBeenCalled();
  });

  it('waits to hear of a Pro plan before refusing a save over the free limit', async () => {
    const saved = Array.from({ length: 12 }, (_, i) => `pro${i}`);
    useGarageStore.setState({ cars: saved.map(car), accountIds: saved });
    const reading = deferred<Awaited<ReturnType<typeof accountApi.getMyGarage>>>();
    api.getMyGarage.mockImplementationOnce(() => reading.promise);
    api.addMyGarageItem.mockResolvedValueOnce(account([...saved, 'new'], 'pro'));

    const sync = useGarageStore.getState().syncFromCloud();
    const save = useGarageStore.getState().add(car('new'));
    reading.resolve(account(saved, 'pro'));
    await sync;

    expect(await save).toEqual({ ok: true });
    expect(api.addMyGarageItem).toHaveBeenCalledWith('new');
    expect(ids()).toEqual([...saved, 'new']);
  });

  it('reads the account once for two syncs asked for together', async () => {
    api.getMyGarage.mockResolvedValue(account(['a']));
    await Promise.all([
      useGarageStore.getState().syncFromCloud(),
      useGarageStore.getState().syncFromCloud(),
    ]);
    expect(api.getMyGarage).toHaveBeenCalledTimes(1);
    await useGarageStore.getState().syncFromCloud();
    expect(api.getMyGarage).toHaveBeenCalledTimes(2);
  });

  it('sends a shared garage’s cars to the account when they are saved', async () => {
    useGarageStore.setState({ cars: [car('a')], accountIds: ['a'], syncMode: 'cloud' });
    api.getMyGarage.mockResolvedValueOnce(account(['a']));
    api.putMyGarage.mockResolvedValueOnce(account(['a', 'b', 'c']));
    useGarageStore.getState().mergeMany([car('b'), car('c')]);
    await vi.waitFor(() => expect(api.putMyGarage).toHaveBeenCalledWith(['a', 'b', 'c']));
  });

  it('sends a shared garage’s cars saved while the account is being written', async () => {
    const writing = deferred<Awaited<ReturnType<typeof accountApi.putMyGarage>>>();
    useGarageStore.setState({ cars: [car('a')] });
    api.getMyGarage.mockResolvedValueOnce(account([])).mockResolvedValueOnce(account(['a']));
    api.putMyGarage.mockImplementationOnce(() => writing.promise);
    api.putMyGarage.mockResolvedValueOnce(account(['a', 'b']));

    const sync = useGarageStore.getState().syncFromCloud();
    await vi.waitFor(() => expect(api.putMyGarage).toHaveBeenCalledWith(['a']));
    useGarageStore.getState().mergeMany([car('b')]);
    writing.resolve(account(['a']));
    await sync;

    await vi.waitFor(() => expect(api.putMyGarage).toHaveBeenLastCalledWith(['a', 'b']));
  });

  it('discards a sync that finishes after sign-out', async () => {
    // Regression: a sync in flight at sign-out landed afterwards and wrote the
    // signed-out account's garage back into the store.
    const remote = deferred<Awaited<ReturnType<typeof accountApi.getMyGarage>>>();
    api.getMyGarage.mockImplementationOnce(() => remote.promise);

    const pending = useGarageStore.getState().syncFromCloud();
    useGarageStore.getState().detachCloud(); // user signs out
    remote.resolve({
      ids: ['private'],
      cars: [car('private')],
      plan: 'pro',
      freeGarageLimit: 10,
      garageLimit: null,
    });
    await pending;

    expect(ids()).toEqual([]);
    expect(useGarageStore.getState()).toMatchObject({ syncMode: 'local', plan: 'free' });
    expect(api.putMyGarage).not.toHaveBeenCalled();
  });

  it('falls back to local mode when the account is unreachable', async () => {
    useGarageStore.setState({ cars: [car('a')] });
    api.getMyGarage.mockRejectedValueOnce(new Error('503'));
    vi.spyOn(console, 'error').mockImplementationOnce(() => {});

    await useGarageStore.getState().syncFromCloud();

    expect(useGarageStore.getState().syncMode).toBe('local');
    expect(ids()).toEqual(['a']);
  });
});

describe('signing out', () => {
  it("forgets the account's garage on this device", () => {
    useGarageStore.setState({ cars: [car('a')], syncMode: 'cloud', plan: 'pro' });
    useGarageStore.getState().forgetAccountGarage();
    expect(ids()).toEqual([]);
    expect(useGarageStore.getState()).toMatchObject({ syncMode: 'local', plan: 'free' });
  });

  it('leaves nothing of the account behind when the last sync had failed', () => {
    // Back in local mode, sign-out kept every car for the next person to inherit.
    useGarageStore.setState({
      cars: [car('a'), car('b'), car('mine')],
      accountIds: ['a', 'b'],
      syncMode: 'local',
    });
    useGarageStore.getState().forgetAccountGarage();
    expect(ids()).toEqual(['mine']);
    expect(useGarageStore.getState().accountIds).toBeNull();
  });

  it('keeps cars that never reached the account', () => {
    useGarageStore.setState({ cars: [car('a')], syncMode: 'local' });
    useGarageStore.getState().forgetAccountGarage();
    expect(ids()).toEqual(['a']);
  });
});

describe('several tabs', () => {
  it('takes in what another tab saved, before saving over it', () => {
    // Three cars saved from three tabs left only the last in the garage.
    useGarageStore.setState({ cars: [car('here')] });
    const written = { state: { cars: [car('here'), car('there')], accountIds: null }, version: 0 };
    localStorage.setItem('dreamGarage', JSON.stringify(written));
    window.dispatchEvent(new StorageEvent('storage', { key: 'dreamGarage' }));
    expect(ids()).toEqual(['here', 'there']);
  });

  it('catches up on coming back into view, as a sleeping tab is not told', () => {
    useGarageStore.setState({ cars: [] });
    const written = { state: { cars: [car('there')], accountIds: null }, version: 0 };
    localStorage.setItem('dreamGarage', JSON.stringify(written));
    document.dispatchEvent(new Event('visibilitychange'));
    expect(ids()).toEqual(['there']);
  });
});
