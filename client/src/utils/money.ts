import { t } from '../i18n';
import { fmtMoney, fmtNumber } from '../i18n/format';

/**
 * Money for display, without the " CAD (est.)" every figure used to carry: the
 * section or cell around a figure says once that it is an estimate in CAD.
 */

/** "$34k" from $10,000 up, "$5,800" below: thousands round a small figure away. */
export function formatMoneyShort(n: number): string {
  if (Math.abs(n) >= 10000) return thousands(n);
  return fmtMoney(Math.round(n / 100) * 100);
}

/** "$34k", or "34 k$" in French. */
export function thousands(n: number): string {
  return t('${k}k', { k: fmtNumber(Math.round(n / 1000)) });
}

/** A limit as it was set: "$15k", or "$12,500" where thousands would say "$13k". */
export function formatPriceLimit(n: number): string {
  return n % 1000 === 0 ? thousands(n) : fmtMoney(n);
}

/** "$29k–$39k", "$5,400–$6,100", or one figure when the ends meet. */
export function formatMoneyRange(low: number, high: number): string {
  const a = formatMoneyShort(low);
  const b = formatMoneyShort(high);
  return a === b ? a : `${a}–${b}`;
}
