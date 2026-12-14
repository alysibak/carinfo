import { msg, t } from '../i18n';

/** The brands' countries on file, as the server names them. */
const COUNTRY_NAMES: Record<string, string> = {
  USA: msg('USA'),
  Japan: msg('Japan'),
  Germany: msg('Germany'),
  'South Korea': msg('South Korea'),
  UK: msg('UK'),
  Sweden: msg('Sweden'),
  Italy: msg('Italy'),
  France: msg('France'),
  Vietnam: msg('Vietnam'),
  Netherlands: msg('Netherlands'),
  China: msg('China'),
  Croatia: msg('Croatia'),
  India: msg('India'),
  Canada: msg('Canada'),
};

/** "Japan", or "Japon" in French; a country not listed reads as on file. */
export function countryName(country: string): string {
  const name = COUNTRY_NAMES[country];
  return name ? t(name) : country;
}
