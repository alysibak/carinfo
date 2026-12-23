import type { Wording } from '@carinfo/shared/wording';
import { msg } from '../i18n';
import { wording } from '../i18n/wording';

const LABELS: Record<string, string> = {
  sedan: msg('Sedan'),
  hatchback: msg('Hatchback'),
  wagon: msg('Wagon'),
  coupe: msg('Coupe'),
  convertible: msg('Convertible'),
  suv: msg('SUV'),
  truck: msg('Truck'),
  minivan: msg('Minivan'),
  van: msg('Van'),
};

/**
 * A body style in the reader's language: "SUV", not the "Suv" CSS
 * capitalization gave, and "Berline" in French.
 */
export function bodyStyleLabel(style: string | undefined | null, w: Wording = wording): string {
  if (!style) return '';
  const label = LABELS[style.toLowerCase()];
  return label ? w.t(label) : style.charAt(0).toUpperCase() + style.slice(1);
}
