import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyLocale } from '../i18n';
import * as api from './api';
import * as records from './recordsApi';

/** Every call whose answer lists recalls with their notices. */
const LISTS_RECALLS: Array<[string, () => Promise<unknown>]> = [
  ['a car’s page', () => api.getCarDashboard('honda-civic-2022', 'ontario', 25000)],
  ['the other vehicles', () => api.getVehicleIndex()],
  ['a kind of them', () => api.getVehicleKind('heavy-duty')],
  ['a model of them', () => api.getVehicleModel('heavy-duty', 'ford', 'f-250')],
  ['the latest recalls', () => records.getRecallFeed()],
  ['a month’s', () => records.getRecallFeed('2026-11')],
  ['the front page’s few', () => records.getLatestRecalls(5)],
  ['the year’s report', () => records.getRecallReport()],
  ['another year’s', () => records.getRecallReport('2025')],
];

describe('calls that list recalls', () => {
  const asked: string[] = [];
  beforeEach(() => {
    asked.length = 0;
    vi.stubGlobal('fetch', async (url: string) => {
      asked.push(url);
      return new Response(JSON.stringify({ success: true, data: {} }));
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    applyLocale('en');
  });

  it.each(LISTS_RECALLS)('ask for %s with the notices in the page’s language', async (_, call) => {
    await call();
    applyLocale('fr');
    await call();
    const [english, french] = asked.map((url) => new URL(url, 'https://carinfo.test'));
    expect(english.searchParams.has('lang')).toBe(false);
    expect(french.searchParams.get('lang')).toBe('fr');
    expect(french.pathname).toBe(english.pathname);
    // What else it asks for is unchanged.
    french.searchParams.delete('lang');
    expect(french.search).toBe(english.search);
  });

  it('and a saved car is kept for offline as its page asks for it', async () => {
    applyLocale('fr');
    await api.getCarDashboard('honda-civic-2022', 'quebec', null);
    expect(api.savedCarUrls('honda-civic-2022', 'quebec', null)[0]).toBe(asked[0]);
  });
});
