import type { CarDashboard, CarSpecs } from '../types/car.types';
import { stillOpen } from '@carinfo/shared/investigation-status';
import { t } from '../i18n';
import { efficiencyOf, rangeKm } from './efficiency';
import { displayModelLabel } from './trimLabel';
import { rolloverRiskText } from './safetyTech';
import { splitInvestigations, splitRecalls } from '@carinfo/shared/recall-scope';
import { ordinal } from '@carinfo/shared/theft';

export interface ComparePair {
  car: CarSpecs;
  dashboard?: CarDashboard;
}

export interface CompareLine {
  carId: string;
  /** "2025 Toyota RAV4". */
  name: string;
  /** "The SUV, with a 5-star NHTSA rating and the lowest running costs." */
  sentence: string;
  /** What to look into before buying it: "1st on Canada's most-stolen list (2024)". */
  watch?: string;
}

const isAwd = (drive?: string) => drive === 'AWD' || drive === '4WD';

function bodyWord(style?: string): string | null {
  if (!style) return null;
  if (style === 'suv') return 'SUV';
  if (style === 'truck') return 'pickup';
  return style;
}

const FUEL_WORD: Record<string, string> = {
  hybrid: 'hybrid',
  'plug-in hybrid': 'plug-in hybrid',
  electric: 'EV',
  diesel: 'diesel',
  hydrogen: 'fuel-cell car',
};

function fuelWord(fuel: string): string {
  if (fuel === 'hybrid') return t('hybrid');
  if (fuel === 'plug-in hybrid') return t('plug-in hybrid');
  if (fuel === 'EV') return t('EV');
  if (fuel === 'diesel') return t('diesel');
  if (fuel === 'fuel-cell car') return t('fuel-cell car');
  return fuel;
}

interface Scored {
  id: string;
  value: number;
}

/**
 * The one car ahead on a figure, if it is ahead by enough to matter: its
 * value and the runner-up's. Ties and near-ties crown nobody.
 */
function leader(
  scored: Scored[],
  lowerIsBetter: boolean,
  enough: (best: number, next: number) => boolean,
): { id: string; best: number; next: number } | null {
  if (scored.length < 2) return null;
  const sorted = [...scored].sort((a, b) =>
    lowerIsBetter ? a.value - b.value : b.value - a.value,
  );
  const [first, second] = sorted;
  return enough(first.value, second.value)
    ? { id: first.id, best: first.value, next: second.value }
    : null;
}

function joinWords(parts: string[]): string {
  if (parts.length <= 1) return parts[0] ?? '';
  return t('{head} and {tail}', {
    head: parts.slice(0, -1).join(', '),
    tail: parts[parts.length - 1],
  });
}

/**
 * What each car on a compare page has that the others do not, in a sentence,
 * from the records: the only SUV, the only AWD, the least fuel, the best NHTSA
 * rating, the fewest recalls, the most power, the longest range; and what to
 * watch for. The section used to print "Body styles: sedan, suv" and
 * "Different shape — the sedan in this set", and called a CX-5 with no recalls
 * "much the same" as a RAV4 with five.
 */
export function summarizeComparison(pairs: ComparePair[]): CompareLine[] {
  if (pairs.length < 2) return [];
  const strengths = new Map<string, string[]>(pairs.map(({ car }) => [car.id, []]));
  const add = (id: string, text: string) => strengths.get(id)?.push(text);
  const cars = pairs.map((p) => p.car);

  // What kind of car it is, when it is the only one of its kind here.
  const kinds = new Map<string, string>();
  const bodies = new Set(cars.map((c) => bodyWord(c.bodyStyle)));
  for (const car of cars) {
    const body = bodyWord(car.bodyStyle);
    if (
      bodies.size > 1 &&
      body &&
      cars.filter((c) => bodyWord(c.bodyStyle) === body).length === 1
    ) {
      kinds.set(
        car.id,
        body === 'SUV'
          ? t('the SUV')
          : body === 'pickup'
            ? t('the pickup')
            : t('the {body}', { body }),
      );
    }
    const fuel = FUEL_WORD[car.engine.fuelType];
    if (fuel && cars.filter((c) => c.engine.fuelType === car.engine.fuelType).length === 1) {
      add(car.id, t('the only {fuel}', { fuel: fuelWord(fuel) }));
    }
    if (isAwd(car.driveType) && cars.filter((c) => isAwd(c.driveType)).length === 1) {
      add(car.id, t('the only {drive} (better in snow)', { drive: car.driveType }));
    }
    if (
      car.transmission?.type === 'manual' &&
      cars.filter((c) => c.transmission?.type === 'manual').length === 1
    ) {
      add(car.id, t('the only manual'));
    }
  }

  // The cheapest to buy or run is an estimate; the summary sticks to what was
  // measured. The estimates have their own rows further down the table.

  // Litres and kilowatt-hours do not compare: only when every car shares a unit.
  const efficiencies = cars.map((car) => ({ car, eff: efficiencyOf(car) }));
  const units = new Set(efficiencies.map(({ eff }) => eff?.unit));
  if (units.size === 1 && !units.has(undefined)) {
    const fuel = leader(
      efficiencies.map(({ car, eff }) => ({ id: car.id, value: eff!.value })),
      true,
      (best, next) => next - best >= 0.5,
    );
    if (fuel) {
      const unit = efficiencies[0].eff!.unit;
      add(
        fuel.id,
        t('the least fuel ({best} against {next} {unit})', {
          best: fuel.best.toFixed(1),
          next: fuel.next.toFixed(1),
          unit: unit!,
        }),
      );
    }
  }

  const rated = cars.filter((c) => (c.safetyRating?.overall ?? 0) > 0);
  if (rated.length === 1 && cars.length > 1) {
    add(
      rated[0].id,
      t('the only one NHTSA has rated ({rating}/5)', {
        rating: rated[0].safetyRating!.overall!,
      }),
    );
  } else {
    const safety = leader(
      rated.map((c) => ({ id: c.id, value: c.safetyRating!.overall! })),
      false,
      (best, next) => best - next >= 1,
    );
    if (safety) add(safety.id, t('the best NHTSA rating ({rating}/5)', { rating: safety.best }));
  }

  // NHTSA's rollover risk compares across classes, unlike its frontal stars.
  const rollover = leader(
    cars.flatMap((c) =>
      c.safetyRating?.rolloverRisk != null
        ? [{ id: c.id, value: c.safetyRating.rolloverRisk }]
        : [],
    ),
    true,
    (best, next) => next - best >= 0.05,
  );
  if (rollover) {
    add(
      rollover.id,
      t('the least rollover risk ({best} against {next})', {
        best: rolloverRiskText(rollover.best),
        next: rolloverRiskText(rollover.next),
      }),
    );
  }

  // Only among cars NHTSA lists at all: "not listed" is not "lacks it".
  if (cars.length > 1 && cars.every((c) => c.safetyRating?.nhtsaIds?.length)) {
    for (const [feature, name] of [
      ['fcw', 'forward collision warning'],
      ['ldw', 'lane departure warning'],
    ] as const) {
      const standard = cars.filter((c) => c.safetyTech?.[feature] === 'standard');
      if (standard.length === 1) {
        add(
          standard[0].id,
          name === 'forward collision warning'
            ? t('the only one with forward collision warning standard')
            : t('the only one with lane departure warning standard'),
        );
      }
    }
  }

  const power = leader(
    cars.flatMap((c) => (c.engine.horsepower ? [{ id: c.id, value: c.engine.horsepower }] : [])),
    false,
    (best, next) => best - next >= 25 && (best - next) / next >= 0.1,
  );
  if (power)
    add(
      power.id,
      t('the most power ({best} against {next} hp)', { best: power.best, next: power.next }),
    );

  const range = leader(
    cars.flatMap((c) =>
      c.engine.fuelType === 'electric' && c.epa?.rangeMiles
        ? [{ id: c.id, value: c.epa.rangeMiles }]
        : [],
    ),
    false,
    (best, next) => best - next >= 20,
  );
  if (range)
    add(
      range.id,
      t('the longest range ({best} against {next} km)', {
        best: rangeKm(range.best),
        next: rangeKm(range.next),
      }),
    );

  // Recalls that can cover each version, where every car's are on file: a
  // count of campaigns, which, unlike complaints, does not grow with sales.
  if (pairs.length > 1 && pairs.every((p) => p.dashboard?.recalls)) {
    const recalls = leader(
      pairs.map(({ car, dashboard }) => ({
        id: car.id,
        value: splitRecalls(dashboard!.recalls!, {
          fuelType: car.engine.fuelType,
          mildHybrid: car.engine.mildHybrid,
        }).applies.length,
      })),
      true,
      (best, next) => next - best >= 2,
    );
    if (recalls) {
      add(
        recalls.id,
        t('the fewest recalls in Canada ({best} against {next})', {
          best: recalls.best,
          next: recalls.next,
        }),
      );
    }
  }

  // Off Canada's most-stolen list where another here is on it.
  const listed = pairs.filter((p) => p.dashboard?.theft);
  if (listed.length && listed.length < pairs.length && pairs.every((p) => p.dashboard)) {
    for (const { car, dashboard } of pairs) {
      if (!dashboard?.theft) add(car.id, t('not on Canada’s most-stolen list'));
    }
  }

  const year = leader(
    cars.map((c) => ({ id: c.id, value: c.year })),
    false,
    (best, next) => best - next >= 2,
  );
  if (year) add(year.id, t('the newest ({year})', { year: year.best }));

  return pairs.map(({ car, dashboard }) => {
    const found = (strengths.get(car.id) ?? []).slice(0, 3);
    // What its model page's verdict says of the year, where it says something.
    if (dashboard?.yearStanding === 'best' && found.length < 3)
      found.push(t('one of its model’s best years to buy'));
    const watch = [
      dashboard?.yearStanding === 'avoid' ? t('one of its model’s years to watch out for') : null,
      dashboard?.theft
        ? t('{rank} on Canada’s most-stolen list ({year})', {
            rank: ordinal(dashboard.theft.rank),
            year: dashboard.theft.year,
          })
        : null,
      dashboard?.investigations &&
      splitInvestigations(dashboard.investigations, {
        fuelType: car.engine.fuelType,
        mildHybrid: car.engine.mildHybrid,
      }).applies.some((inv) => stillOpen(inv))
        ? t('an NHTSA investigation still open')
        : null,
    ].filter((w): w is string => !!w);
    const kind = kinds.get(car.id);
    let sentence: string;
    if (kind && found.length) sentence = t('{kind}: {found}', { kind, found: joinWords(found) });
    else if (kind) sentence = kind;
    else if (found.length) sentence = joinWords(found);
    else sentence = t('much the same as the others on paper');
    return {
      carId: car.id,
      name: `${car.year} ${car.make} ${displayModelLabel(car)}`,
      sentence: sentence.charAt(0).toUpperCase() + sentence.slice(1) + '.',
      ...(watch.length ? { watch: `${joinWords(watch)}.` } : {}),
    };
  });
}
