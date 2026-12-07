import type { CarDashboard } from '../types/car.types';
import { efficiencyOf } from './efficiency';
import { msg, t, tp } from '../i18n';
import { fmtMoney, fmtNumber } from '../i18n/format';

/** Which of the two comes out ahead on a figure; none where neither does (power, value). */
export type Ahead = 'this' | 'yours' | 'same' | null;

export interface VsRow {
  key: 'efficiency' | 'running' | 'crash' | 'power' | 'value';
  label: string;
  /** The page's car's figure, and the visitor's. */
  here: string;
  yours: string;
  /** "0.9 L/100 km less": the page's car against the visitor's. Empty where they cannot be set against each other. */
  difference: string;
  ahead: Ahead;
}

const round = (value: number, to: number) => Math.round(value / to) * to;

/** "more" or "less" of a difference, in words: "$420 more a year". */
function moreOrLess(diff: number, more: string, less: string, value: string): string {
  return diff === 0 ? t('The same') : t(diff > 0 ? more : less, { value });
}

/** Lower is better (fuel, costs): who comes out ahead. */
const lowerAhead = (diff: number): Ahead => (diff < 0 ? 'this' : diff > 0 ? 'yours' : 'same');

/**
 * A car page's car set against the visitor's own, figure by figure: fuel or
 * energy use, what a year costs to run (at the visitor's distance and
 * region), NHTSA's crash rating, power and estimated value. Only figures both
 * cars have on file, and only facts that compare fairly between models: not
 * recalls or complaints, which follow how many of each were sold.
 */
export function carVsMine(here: CarDashboard, mine: CarDashboard): VsRow[] {
  const rows: VsRow[] = [];

  const a = efficiencyOf(here.car);
  const b = efficiencyOf(mine.car);
  if (a && b) {
    const same = a.unit === b.unit;
    // From the figures as shown, to one decimal, so the difference adds up.
    const diff = same ? Math.round((a.value - b.value) * 10) / 10 : 0;
    rows.push({
      key: 'efficiency',
      label: same ? t(a.label) : t('Fuel or energy use'),
      here: a.text,
      yours: b.text,
      difference: same
        ? moreOrLess(
            diff,
            msg('{value} more'),
            msg('{value} less'),
            `${fmtNumber(Math.abs(diff))} ${a.unit}`,
          )
        : '',
      ahead: same ? lowerAhead(diff) : null,
    });
  }

  // Each rounded as shown, and the difference between them as shown, so they add up.
  const costHere = here.annualRunningCost?.mid && round(here.annualRunningCost.mid, 10);
  const costMine = mine.annualRunningCost?.mid && round(mine.annualRunningCost.mid, 10);
  if (costHere && costMine) {
    const diff = costHere - costMine;
    rows.push({
      key: 'running',
      label: t('A year to run'),
      here: fmtMoney(costHere),
      yours: fmtMoney(costMine),
      difference: moreOrLess(
        diff,
        msg('{value} more a year'),
        msg('{value} less a year'),
        fmtMoney(Math.abs(diff)),
      ),
      ahead: lowerAhead(diff),
    });
  }

  const starsHere = here.car.safetyRating?.overall;
  const starsMine = mine.car.safetyRating?.overall;
  if (starsHere && starsMine) {
    const diff = starsHere - starsMine;
    rows.push({
      key: 'crash',
      label: t('Crash rating'),
      here: t('{count} of 5 stars', { count: starsHere }),
      yours: t('{count} of 5 stars', { count: starsMine }),
      difference:
        diff === 0
          ? t('The same')
          : diff > 0
            ? tp(diff, '{count} star more', '{count} stars more', { count: diff })
            : tp(-diff, '{count} star less', '{count} stars less', { count: -diff }),
      ahead: diff > 0 ? 'this' : diff < 0 ? 'yours' : 'same',
    });
  }

  const hpHere = here.car.engine.horsepower;
  const hpMine = mine.car.engine.horsepower;
  if (hpHere && hpMine) {
    const diff = hpHere - hpMine;
    rows.push({
      key: 'power',
      label: t('Power'),
      here: t('{value} hp', { value: fmtNumber(hpHere) }),
      yours: t('{value} hp', { value: fmtNumber(hpMine) }),
      difference: moreOrLess(
        diff,
        msg('{value} more'),
        msg('{value} less'),
        t('{value} hp', { value: fmtNumber(Math.abs(diff)) }),
      ),
      ahead: null,
    });
  }

  if (!here.ownership.unvalued && !mine.ownership.unvalued) {
    const valueHere = round(here.ownership.marketValue.mid, 100);
    const valueMine = round(mine.ownership.marketValue.mid, 100);
    if (valueHere > 0 && valueMine > 0) {
      const diff = valueHere - valueMine;
      rows.push({
        key: 'value',
        label: t('Estimated value'),
        here: fmtMoney(valueHere),
        yours: fmtMoney(valueMine),
        difference: moreOrLess(
          diff,
          msg('{value} more'),
          msg('{value} less'),
          fmtMoney(Math.abs(diff)),
        ),
        ahead: null,
      });
    }
  }

  return rows;
}
