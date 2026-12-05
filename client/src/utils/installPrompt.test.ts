import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  __resetInstallStateForTests,
  installState,
  isInstalledApp,
  listenForInstallPrompt,
  promptInstall,
  subscribeInstallState,
} from './installPrompt';
import { offerInstall } from '../test/installOffer';

beforeAll(() => listenForInstallPrompt());

afterEach(() => {
  __resetInstallStateForTests();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'standalone');
});

describe('install prompt', () => {
  it('keeps the browser’s offer without cancelling its own', () => {
    const heard = vi.fn();
    const stop = subscribeInstallState(heard);
    const event = offerInstall();
    expect(installState().prompt).toBe(event);
    expect(event.defaultPrevented).toBe(false);
    expect(heard).toHaveBeenCalled();
    stop();
  });

  it('opens the browser’s dialog once, and says what the visitor chose', async () => {
    const event = offerInstall('dismissed');
    await expect(promptInstall()).resolves.toBe('dismissed');
    expect(event.prompt).toHaveBeenCalledTimes(1);
    expect(installState().prompt).toBeNull();
    // Each offer opens its dialog once only.
    await expect(promptInstall()).resolves.toBe('unavailable');
  });

  it('forgets the offer once the app is installed', () => {
    offerInstall();
    window.dispatchEvent(new Event('appinstalled'));
    expect(installState()).toEqual({ prompt: null, installed: true });
  });

  it('keeps the same state object until something changes', () => {
    expect(installState()).toBe(installState());
  });
});

describe('isInstalledApp', () => {
  it('is the app when the page runs from the home screen', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(display-mode: standalone)',
    }));
    expect(isInstalledApp()).toBe(true);
  });

  it('is the app on an iPhone home screen, which says so its own way', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    Object.defineProperty(navigator, 'standalone', { value: true, configurable: true });
    expect(isInstalledApp()).toBe(true);
  });

  it('is not the app in a browser tab', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    expect(isInstalledApp()).toBe(false);
  });
});
