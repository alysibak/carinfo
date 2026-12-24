import { locale } from '../i18n';

/** The Government of Canada's recall search: every kind of vehicle, those no longer covered here too. */
export const CANADA_RECALLS = 'https://recalls-rappels.canada.ca/en';

/**
 * A federal page in the page's language: these sites keep each page at one
 * address under /en and /fr (recalls-rappels.canada.ca, open.canada.ca,
 * Statistics Canada's tables). Not for one whose French address differs.
 */
export function inPageLanguage(url: string): string {
  return locale() === 'fr' ? url.replace(/\/en(?=\/|$)/, '/fr') : url;
}
