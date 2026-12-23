import { ordinal } from '@carinfo/shared/theft';
import { t } from '../i18n';
import { wording } from '../i18n/wording';

/*
 * The server labels a generation in English (server/src/utils/generations.ts):
 * these say it in the language the app reads.
 */

/** "11th generation", "11e génération". The first is "1re", where a rank is "1er". */
function numbered(name: string): string {
  const n = Number(/^(\d+)(?:st|nd|rd|th) generation$/.exec(name)?.[1]);
  if (!n) return name;
  return n === 1
    ? t('1st generation')
    : t('{ordinal} generation', { ordinal: ordinal(n, wording) });
}

/** "2018–2024", or "2022 on" for the generation on sale. */
function yearsOf(years: string): string {
  const from = /^(\d{4}) on$/.exec(years)?.[1];
  return from ? t('{year} on', { year: from }) : years;
}

/**
 * A generation's label in its parts: "FE · 11th generation (2022 on)" names
 * it "11th generation", its years "2022 on" and its maker's code "FE".
 */
export function generationParts(label: string): { name: string; years?: string; code?: string } {
  const match = /^(.*?)\s*\(([^)]+)\)$/.exec(label);
  const head = match ? match[1] : label;
  const years = match ? yearsOf(match[2]) : undefined;
  const [first, second] = head.split(' · ');
  if (second) return { name: numbered(second), years, code: first };
  return { name: numbered(first), years };
}

/** The same label whole: "FE · 11th generation (2022 on)". */
export function generationLabel(label: string): string {
  const { name, years, code } = generationParts(label);
  return `${code ? `${code} · ` : ''}${name}${years ? ` (${years})` : ''}`;
}

/** The generation a search was read as: "2nd-generation Toyota Tacoma, 2005–2015", "E46 BMW 3 Series, 1999–2006". */
export function searchedGeneration(label: string): string {
  const [name, years] = label.split(', ');
  if (!years) return label;
  const [, n, model] = /^(\d+)(?:st|nd|rd|th)-generation (.+)$/.exec(name) ?? [];
  const said = !n
    ? name
    : n === '1'
      ? t('1st-generation {model}', { model })
      : t('{ordinal}-generation {model}', { ordinal: ordinal(Number(n), wording), model });
  return `${said}, ${yearsOf(years)}`;
}
