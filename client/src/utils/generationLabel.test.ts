import { afterEach, describe, expect, it } from 'vitest';
import { applyLocale } from '../i18n';
import fr from '../i18n/fr';
import { generationLabel, generationParts, searchedGeneration } from './generationLabel';

describe('generation labels', () => {
  afterEach(() => applyLocale('en'));

  it('splits a label into its name, years and code', () => {
    expect(generationParts('FE · 11th generation (2022 on)')).toEqual({
      name: '11th generation',
      years: '2022 on',
      code: 'FE',
    });
    expect(generationParts('9th generation (2018–2024)')).toEqual({
      name: '9th generation',
      years: '2018–2024',
    });
    expect(generationParts('XV70')).toEqual({ name: 'XV70', years: undefined });
  });

  it('leaves an English label as the server wrote it', () => {
    for (const label of [
      'E46 · 4th generation (1999–2006)',
      'FE · 11th generation (2022 on)',
      '1st generation (1996–2000)',
      'XV70',
    ]) {
      expect(generationLabel(label)).toBe(label);
    }
    for (const label of [
      'E46 BMW 3 Series, 1999–2006',
      '2nd-generation Toyota Tacoma, 2005–2015',
      '11th-generation Honda Civic, 2022 on',
    ]) {
      expect(searchedGeneration(label)).toBe(label);
    }
  });

  it('counts generations in French', () => {
    applyLocale('fr', fr);
    expect(generationLabel('E46 · 4th generation (1999–2006)')).toBe(
      'E46 · 4e génération (1999–2006)',
    );
    expect(generationLabel('FE · 11th generation (2022 on)')).toBe(
      'FE · 11e génération (depuis 2022)',
    );
    expect(generationParts('XA10 · 1st generation (1996–2000)').name).toBe('1re génération');
    expect(searchedGeneration('E46 BMW 3 Series, 1999–2006')).toBe('E46 BMW 3 Series, 1999–2006');
    expect(searchedGeneration('2nd-generation Toyota Tacoma, 2005–2015')).toBe(
      'Toyota Tacoma de 2e génération, 2005–2015',
    );
    expect(searchedGeneration('1st-generation Mazda MX-5, 1990–1997')).toBe(
      'Mazda MX-5 de 1re génération, 1990–1997',
    );
    expect(searchedGeneration('11th-generation Honda Civic, 2022 on')).toBe(
      'Honda Civic de 11e génération, depuis 2022',
    );
  });
});
