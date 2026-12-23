import { CLASS_NAMES, SEARCHED_CLASSES } from '@carinfo/shared/class-names';
import { afterEach, describe, expect, it } from 'vitest';
import { applyLocale } from '../i18n';
import fr from '../i18n/fr';
import { classInSentence, classLabel, searchedClass, typicalOf } from './classNames';

const NAMES = Object.values(CLASS_NAMES);

describe('class names', () => {
  afterEach(() => applyLocale('en'));

  it('read within a sentence in English, acronyms kept', () => {
    expect(classLabel('Full-size luxury SUV · Off-roader')).toBe(
      'Full-size luxury SUV · Off-roader',
    );
    expect(classInSentence('Compact SUV')).toBe('compact SUV');
    expect(typicalOf('Compact SUV')).toBe('a typical compact SUV');
    expect(typicalOf('Electric sedan')).toBe('a typical electric sedan');
    expect(searchedClass('luxury compact SUVs')).toBe('luxury compact SUVs');
  });

  it('agree in French, and always start with a vowel: "qu’un VUS compact typique"', () => {
    applyLocale('fr', fr);
    expect(classLabel('Full-size luxury SUV · Off-roader')).toBe(
      'VUS de luxe pleine grandeur · Tout-terrain',
    );
    expect(classInSentence('Compact SUV')).toBe('VUS compact');
    expect(classInSentence('Compact car')).toBe('voiture compacte');
    expect(typicalOf('Electric sedan')).toBe('une berline électrique typique');
    expect(searchedClass('luxury compact SUVs')).toBe('VUS compacts de luxe');
    // Entries built from a class's name are out of the coverage test's sight.
    for (const name of NAMES) expect(typicalOf(name), name).toMatch(/^une? .+ typique$/);
    for (const label of SEARCHED_CLASSES) expect(searchedClass(label)).not.toBe('');
  });
});
