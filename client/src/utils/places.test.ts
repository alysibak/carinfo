import { PUMP_PRICES } from '@carinfo/config/pump-prices';
import { afterEach, describe, expect, it } from 'vitest';
import { applyLocale } from '../i18n';
import fr from '../i18n/fr';
import { cityName, placeName } from './places';

const PLACES = Object.keys(PUMP_PRICES.cities);

describe('places', () => {
  afterEach(() => applyLocale('en'));

  it('names the cities of the pump-price table', () => {
    expect(cityName('Calgary, Alberta')).toBe('Calgary');
    expect(placeName('Calgary, Alberta')).toBe('Calgary, Alberta');
    expect(placeName('Ottawa-Gatineau, Ontario part, Ontario/Quebec')).toBe(
      'Ottawa-Gatineau, Ontario part',
    );
  });

  it('names each in French, province and all', () => {
    applyLocale('fr', fr);
    expect(placeName('Montréal, Quebec')).toBe('Montréal (Québec)');
    expect(placeName('Whitehorse, Yukon')).toBe('Whitehorse (Yukon)');
    expect(cityName('Charlottetown and Summerside, Prince Edward Island')).toBe(
      'Charlottetown et Summerside',
    );
    for (const place of PLACES.filter((name) => name !== 'Canada')) {
      expect(placeName(place)).not.toMatch(
        / and |Territories|British|Nova|New |Quebec|Newfoundland/,
      );
    }
  });
});
