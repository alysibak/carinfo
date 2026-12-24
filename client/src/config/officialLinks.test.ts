import { afterEach, describe, expect, it } from 'vitest';
import { applyLocale } from '../i18n';
import { CANADA_RECALLS, inPageLanguage } from './officialLinks';

describe('a federal page', () => {
  afterEach(() => applyLocale('en'));

  it('opens in the page’s language', () => {
    const table = 'https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1810000101';
    expect(inPageLanguage(CANADA_RECALLS)).toBe('https://recalls-rappels.canada.ca/en');
    applyLocale('fr');
    expect(inPageLanguage(CANADA_RECALLS)).toBe('https://recalls-rappels.canada.ca/fr');
    expect(inPageLanguage(table)).toBe(
      'https://www150.statcan.gc.ca/t1/tbl1/fr/tv.action?pid=1810000101',
    );
    expect(inPageLanguage('https://open.canada.ca/data/en/dataset/1ec92326')).toBe(
      'https://open.canada.ca/data/fr/dataset/1ec92326',
    );
    // One with no such pair is left as it is.
    expect(inPageLanguage('https://www.nhtsa.gov/recalls')).toBe('https://www.nhtsa.gov/recalls');
  });
});
