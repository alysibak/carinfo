import { epaClassParts } from '@carinfo/shared/class-names';
import { t } from '../i18n';

/** "Compact SUV" within a sentence: "compact SUV". French leads with an acronym, kept: "VUS compact". */
function inSentence(name: string): string {
  return /^\p{Lu}\p{Lu}/u.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1);
}

/** A car's class, or two, as the server names them (shared/class-names.ts): "Full-size luxury SUV · Off-roader". */
export function classLabel(names: string): string {
  return names
    .split(' · ')
    .map((name) => t(name))
    .join(' · ');
}

/** EPA's size class: "Small Sport Utility Vehicle 4WD", in French "Petit VUS 4WD". */
export function epaClassLabel(vClass: string): string {
  const { name, drive } = epaClassParts(vClass);
  return drive ? `${t(name)} ${drive}` : t(name);
}

/** "compact SUV", in "Against 24 other compact SUV models". */
export function classInSentence(name: string): string {
  return inSentence(t(name));
}

/**
 * "a typical compact SUV". Each class has an entry of its own, as the French
 * agrees with its noun: "un VUS compact typique", "une berline électrique
 * typique". Every one starts with a vowel, so sentences can say "qu’{typical}".
 */
export function typicalOf(name: string): string {
  return t(`a typical ${inSentence(name)}`);
}

/** The vehicles a search asked for: "luxury compact SUVs". */
export function searchedClass(label: string): string {
  const luxury = label.startsWith('luxury ');
  const vehicles = t(luxury ? label.slice('luxury '.length) : label);
  return luxury ? t('luxury {vehicles}', { vehicles }) : vehicles;
}
