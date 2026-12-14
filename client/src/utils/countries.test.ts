import { afterEach, describe, expect, it } from 'vitest';
import { applyLocale } from '../i18n';
import fr from '../i18n/fr';
import { countryName } from './countries';

describe('countryName', () => {
  afterEach(() => applyLocale('en'));

  it('reads a brand’s country in the active language', () => {
    expect(countryName('Japan')).toBe('Japan');
    expect(countryName('USA')).toBe('USA');
    applyLocale('fr', fr);
    expect(countryName('Japan')).toBe('Japon');
    expect(countryName('USA')).toBe('États-Unis');
    expect(countryName('South Korea')).toBe('Corée du Sud');
    // One the list does not know reads as on file.
    expect(countryName('Atlantis')).toBe('Atlantis');
  });
});
