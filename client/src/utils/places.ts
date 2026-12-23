import { t } from '../i18n';

/*
 * The places of Statistics Canada's pump-price table, by its own names:
 * "Calgary, Alberta" (config/pump-prices.ts). The app names them in French
 * too; config/regions.ts marks the provinces for translation.
 */

/** The city alone: "Calgary". */
export function cityName(place: string): string {
  // The one name that is two cities.
  if (place.startsWith('Charlottetown')) return t('Charlottetown and Summerside');
  return place.split(', ')[0];
}

/** "Calgary, Alberta", "Calgary (Alberta)" in French. */
export function placeName(place: string): string {
  // On file as "Ottawa-Gatineau, Ontario part, Ontario/Quebec".
  if (place.startsWith('Ottawa')) return t('Ottawa-Gatineau, Ontario part');
  const province = place.split(', ')[1];
  if (!province) return place;
  return t('{city}, {province}', {
    city: cityName(place),
    province: province === 'Northwest Territories' ? t('Northwest Territories') : t(province),
  });
}
