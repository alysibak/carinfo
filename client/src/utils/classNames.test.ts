import { CLASS_NAMES, EPA_CLASSES, SEARCHED_CLASSES } from '@carinfo/shared/class-names';
import { afterEach, describe, expect, it } from 'vitest';
import { applyLocale } from '../i18n';
import fr from '../i18n/fr';
import { classInSentence, classLabel, epaClassLabel, searchedClass, typicalOf } from './classNames';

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

  it('give EPA’s size classes in its words, and in French, each with its drive', () => {
    expect(epaClassLabel('Midsize Cars')).toBe('Midsize Cars');
    expect(epaClassLabel('Small Sport Utility Vehicle 4WD')).toBe(
      'Small Sport Utility Vehicle 4WD',
    );
    // Its older rows punctuate the drive in ways of their own.
    expect(epaClassLabel('Sport Utility Vehicle - 2WD')).toBe('Sport Utility Vehicle 2WD');
    expect(epaClassLabel('Standard Pickup Trucks/2wd')).toBe('Standard Pickup Trucks 2WD');
    applyLocale('fr', fr);
    expect(epaClassLabel('Midsize Cars')).toBe('Voitures intermédiaires');
    expect(epaClassLabel('Small Sport Utility Vehicle 4WD')).toBe('Petit VUS 4WD');
    for (const name of EPA_CLASSES) expect(epaClassLabel(name), name).not.toBe(name);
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
