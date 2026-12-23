import type { TheftRank } from '../types/car.types.js';
import type { Wording } from './wording.js';

/**
 * How a model's place on Équité Association's list of Canada's most stolen
 * vehicles is said, on the car and model pages and in the HTML crawlers get.
 */

/** 1 → "1st", 12 → "12th", 23 → "23rd". */
export function ordinal(n: number, { t }: Wording): string {
  // Apart from "21st": French has a form for the first alone ("1er", "21e").
  if (n === 1) return t('1st');
  const tens = n % 100;
  const last = tens >= 11 && tens <= 13 ? 0 : n % 10;
  if (last === 1) return t('{n}st', { n });
  if (last === 2) return t('{n}nd', { n });
  if (last === 3) return t('{n}rd', { n });
  return t('{n}th', { n });
}

/** "the most stolen vehicle in Canada in 2024", "the 3rd most stolen vehicle in Canada in 2024". */
export function theftPlace(theft: TheftRank, w: Wording): string {
  const { rank, year } = theft;
  return rank === 1
    ? w.t('the most stolen vehicle in Canada in {year}', { year })
    : w.t('the {rank} most stolen vehicle in Canada in {year}', { rank: ordinal(rank, w), year });
}

/** "The Toyota RAV4 was the most stolen vehicle in Canada in 2024, by Équité Association's count." */
export function theftSentence(theft: TheftRank, w: Wording): string {
  return w.t('The {model} was {place}, by Équité Association’s count.', {
    model: theft.model,
    place: theftPlace(theft, w),
  });
}
