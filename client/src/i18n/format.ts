import { intlLocale, locale } from './index';

/** "1,234" or "1 234". */
export function fmtNumber(value: number, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(intlLocale(), options).format(value);
}

/**
 * A figure to so many decimals: "7.6", or "7,6" in French. Rounded as the
 * server's pages round it (toFixed), so both read the same.
 */
export function fmtDecimal(value: number, decimals: number): string {
  return fmtNumber(Number(value.toFixed(decimals)), {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/** Canadian dollars, whole unless told otherwise: "$1,234" in English, "1 234 $" in French. */
export function fmtMoney(value: number, decimals = 0): string {
  const amount = fmtDecimal(Math.abs(value), decimals);
  const sign = value < 0 ? '−' : '';
  return locale() === 'fr' ? `${sign}${amount}\u00a0$` : `${sign}$${amount}`;
}

/** "Oct 2025" or "oct. 2025", from Statistics Canada's "2025-10". */
export function fmtMonth(month: string): string {
  return fmtDate(`${month}-01`, { month: 'short', year: 'numeric' });
}

/** "November 4, 2026" or "4 novembre 2026", from an ISO date, whatever the timezone. */
export function fmtDate(
  iso: string,
  options: Intl.DateTimeFormatOptions = { dateStyle: 'long' },
): string {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T12:00:00Z`) : new Date(iso);
  return date.toLocaleDateString(intlLocale(), { timeZone: 'UTC', ...options });
}
