import { fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyLocale } from '../i18n';
import * as api from '../services/apiCore';
import type { CarDashboard } from '../types/car.types';
import {
  HOVER_MS,
  dashboardKey,
  installIntentPrefetch,
  modelKey,
  modelYearKey,
  prefetchForPath,
  takePrefetched,
} from './prefetch';

vi.mock('../services/apiCore', () => ({
  getCarDashboard: vi.fn(() => Promise.resolve({ car: { photo: undefined } })),
  getModelOverview: vi.fn(() => Promise.resolve({ lead: { photo: undefined } })),
  getModelYearOverview: vi.fn(() => Promise.resolve({ cars: [] })),
}));

describe('prefetchForPath', () => {
  beforeEach(() => vi.clearAllMocks());

  it('starts a car page’s request once, for the page to take once', async () => {
    prefetchForPath('/car/honda-civic-2022');
    prefetchForPath('/car/honda-civic-2022');
    expect(api.getCarDashboard).toHaveBeenCalledTimes(1);
    expect(api.getCarDashboard).toHaveBeenCalledWith('honda-civic-2022', 'ontario', null);

    const taken = takePrefetched(dashboardKey('honda-civic-2022', 'ontario'));
    await expect(taken).resolves.toEqual({ car: { photo: undefined } });
    // A later visit asks afresh.
    expect(takePrefetched(dashboardKey('honda-civic-2022', 'ontario'))).toBeUndefined();
  });

  it('starts a model page’s request', () => {
    prefetchForPath('/models/honda/civic');
    expect(api.getModelOverview).toHaveBeenCalledWith('honda', 'civic');
    expect(takePrefetched(modelKey('honda', 'civic'))).toBeDefined();
  });

  it('starts a model-year page’s request', () => {
    prefetchForPath('/models/honda/civic/2024');
    expect(api.getModelYearOverview).toHaveBeenCalledWith('honda', 'civic', 2024);
    expect(takePrefetched(modelYearKey('honda', 'civic', 2024))).toBeDefined();
    expect(api.getModelOverview).not.toHaveBeenCalled();
  });

  it('leaves other pages, and a malformed address, to themselves', () => {
    prefetchForPath('/search');
    prefetchForPath('/car/honda-civic-2022/checklist');
    expect(() => prefetchForPath('/car/%E0%A4%A')).not.toThrow();
    expect(api.getCarDashboard).not.toHaveBeenCalled();
    expect(api.getModelOverview).not.toHaveBeenCalled();
    expect(api.getModelYearOverview).not.toHaveBeenCalled();
  });
});

describe('dashboardKey', () => {
  it('keeps a page on its own yearly distance apart from the region’s average', () => {
    expect(dashboardKey('a', 'ontario')).toBe('dashboard:a:ontario');
    expect(dashboardKey('a', 'ontario', null)).toBe('dashboard:a:ontario');
    expect(dashboardKey('a', 'ontario', 25000)).toBe('dashboard:a:ontario:25000');
  });

  it('keeps a request made in English from a page in French, whose notices are in French', () => {
    applyLocale('fr');
    try {
      expect(dashboardKey('a', 'ontario')).toBe('dashboard:a:ontario:fr');
    } finally {
      applyLocale('en');
    }
  });
});

describe('a head start', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.useRealTimers());

  it('that failed is dropped, so the page asks again rather than show the failure', async () => {
    vi.mocked(api.getCarDashboard).mockRejectedValueOnce(new Error('offline'));
    prefetchForPath('/car/failed-car');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(takePrefetched(dashboardKey('failed-car', 'ontario'))).toBeUndefined();
  });

  it('left unused for a minute is let go', () => {
    vi.useFakeTimers();
    prefetchForPath('/car/old-car');
    vi.advanceTimersByTime(60_001);
    expect(takePrefetched(dashboardKey('old-car', 'ontario'))).toBeUndefined();
  });
});

describe('installIntentPrefetch', () => {
  const PHOTO = 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/RAV4.jpg/500px-RAV4.jpg';
  let uninstall: () => void;
  let link: HTMLAnchorElement;
  let inside: HTMLElement;
  // As React Router's links do: the page changes here, not by a load.
  const keepHere = (event: Event) => event.preventDefault();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.getCarDashboard).mockResolvedValue({
      car: { photo: { src: PHOTO } },
    } as unknown as CarDashboard);
    document.body.innerHTML =
      '<a href="/car/toyota-rav4-2022"><span>RAV4</span></a>' +
      '<a href="https://example.com/car/toyota-rav4-2022">Elsewhere</a>';
    link = document.querySelector('a')!;
    inside = link.querySelector('span')!;
    document.addEventListener('click', keepHere, true);
    vi.useFakeTimers();
    uninstall = installIntentPrefetch();
  });

  afterEach(() => {
    uninstall();
    document.removeEventListener('click', keepHere, true);
    vi.useRealTimers();
    takePrefetched(dashboardKey('toyota-rav4-2022', 'ontario'));
    document.head.querySelectorAll('link').forEach((preload) => preload.remove());
    document.body.innerHTML = '';
  });

  const pointer = (target: Element, pointerType: string) =>
    target.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType }));

  it('asks for a car while a mouse rests on its link, without its photo', async () => {
    pointer(inside, 'mouse');
    vi.advanceTimersByTime(HOVER_MS - 1);
    expect(api.getCarDashboard).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(api.getCarDashboard).toHaveBeenCalledWith('toyota-rav4-2022', 'ontario', null);
    await vi.runAllTimersAsync();
    expect(document.head.querySelector('link[rel="preload"][as="image"]')).toBeNull();
  });

  it('not for a pointer passing over, nor a finger that may be starting a scroll', () => {
    pointer(inside, 'mouse');
    vi.advanceTimersByTime(HOVER_MS / 2);
    pointer(document.body, 'mouse');
    vi.advanceTimersByTime(HOVER_MS);
    pointer(inside, 'touch');
    vi.advanceTimersByTime(HOVER_MS);
    expect(api.getCarDashboard).not.toHaveBeenCalled();
  });

  it('asks with the tap itself, photo and all, once', async () => {
    pointer(inside, 'mouse');
    vi.advanceTimersByTime(HOVER_MS);
    fireEvent.click(inside);
    expect(api.getCarDashboard).toHaveBeenCalledTimes(1);
    await vi.runAllTimersAsync();
    const preload = document.head.querySelector('link[rel="preload"][as="image"]');
    expect(preload?.getAttribute('href')).toBe(PHOTO);
    await expect(takePrefetched(dashboardKey('toyota-rav4-2022', 'ontario'))).resolves.toEqual({
      car: { photo: { src: PHOTO } },
    });
  });

  it('leaves a new tab, another site and the page on screen to themselves', () => {
    fireEvent.click(inside, { ctrlKey: true });
    fireEvent.click(inside, { metaKey: true });
    fireEvent.click(document.querySelectorAll('a')[1]);
    window.history.replaceState(null, '', '/car/toyota-rav4-2022');
    fireEvent.click(inside);
    window.history.replaceState(null, '', '/');
    expect(api.getCarDashboard).not.toHaveBeenCalled();
  });
});
