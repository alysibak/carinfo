import type {
  Aspiration,
  Car,
  DriveType,
  EngineSpec,
  FuelType,
  GearboxSpec,
  ModelYearSummary,
  YearChange,
} from '../types/car.types.js';
import { gearboxOf } from '../shared/vehicle-labels.js';

/**
 * What changed from one model year of a model to the next, from its records:
 * EPA's listings (fuels, engines, gearboxes, drive), NHTSA's equipment lists
 * and the generation table. EPA lists each of those apart, as each is tested
 * for fuel use; bodies it may not (2013 on, it lists the Accord coupe with the
 * sedan), so a body is never said to come or go. Fuel use and power are left
 * to the figures each year shows.
 *
 * Only what the records can say:
 * - Between consecutive years. After a gap the model was off sale or off
 *   file, and only a new generation is said.
 * - Not a flip undone the next year (A, B, A): EPA drops a turbo flag or
 *   lists another gear count for a year, and nothing changed.
 * - In a model year EPA is still listing (from `listingFrom`), only what was
 *   added: what is missing may not be listed yet.
 * - One engine within a tenth of a litre, and one gearbox whether EPA codes
 *   it an automatic or an automated manual: EPA lists 6.2 L one year and 6.3
 *   the next for one engine, and re-coded whole lineups' gearboxes in 2010
 *   and 2013. AWD and 4WD are one, as EPA's word for a model's system flips.
 */

/** Fuels burned in an engine with gears: EPA lists an electric motor's single gear. */
const burns = (fuel: FuelType) => fuel !== 'electric' && fuel !== 'hydrogen';

/** Two listings of one engine: the same cylinders and boost, within a tenth of a litre. */
export function sameEngine(a: EngineSpec, b: EngineSpec): boolean {
  return (
    a.cylinders === b.cylinders &&
    !a.aspiration === !b.aspiration &&
    Math.abs(Math.round(a.litres * 10) - Math.round(b.litres * 10)) <= 1
  );
}

const shiftsItself = (gearbox: GearboxSpec) => gearbox.type !== 'manual';

/** Two codes for one gearbox: a CVT, or the same gears shifted the same way. */
export function sameGearbox(a: GearboxSpec, b: GearboxSpec): boolean {
  if (a.type === 'cvt' || b.type === 'cvt') return a.type === b.type;
  return shiftsItself(a) === shiftsItself(b) && a.speeds === b.speeds;
}

const fourWheel = (drive: DriveType) => drive === 'AWD' || drive === '4WD';
const sameDrive = (a: DriveType, b: DriveType) => a === b || (fourWheel(a) && fourWheel(b));

/** One car's engine, where EPA gives its size. */
export function engineOf(car: Car): EngineSpec | null {
  const { displacement, cylinders, aspiration } = car.engine;
  if (!displacement || !cylinders) return null;
  return {
    litres: Math.round(displacement * 10) / 10,
    cylinders,
    ...(aspiration ? { aspiration } : {}),
  };
}

/** The value listed most often, ties to the first. */
function mostListed<T>(values: T[]): T {
  const counts = new Map<T, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].reduce((best, entry) => (entry[1] > best[1] ? entry : best))[0];
}

/**
 * The engines of one fuel a model year lists, one entry each, or null where
 * a car's size is missing and the list cannot be told whole.
 */
function enginesOf(cars: Car[]): EngineSpec[] | null {
  const specs: EngineSpec[] = [];
  for (const car of cars) {
    const spec = engineOf(car);
    if (!spec) return null;
    specs.push(spec);
  }
  specs.sort((a, b) => a.cylinders - b.cylinders || a.litres - b.litres);
  const groups: EngineSpec[][] = [];
  for (const spec of specs) {
    const group = groups.find((g) => sameEngine(g[0], spec));
    if (group) group.push(spec);
    else groups.push([spec]);
  }
  return groups.map((group) => {
    const boost =
      group[0].aspiration && mostListed(group.map((spec) => spec.aspiration as Aspiration));
    return {
      litres: mostListed(group.map((spec) => spec.litres)),
      cylinders: group[0].cylinders,
      ...(boost ? { aspiration: boost } : {}),
    };
  });
}

/** The gearboxes of one fuel a model year lists, or null where a code gives no gear count. */
function gearboxesOf(cars: Car[]): GearboxSpec[] | null {
  const groups: GearboxSpec[][] = [];
  for (const car of cars) {
    if (!car.transmission) return null;
    const gearbox = gearboxOf(car.transmission);
    if (gearbox.type !== 'cvt' && !gearbox.speeds) return null;
    const group = groups.find((g) => sameGearbox(g[0], gearbox));
    if (group) group.push(gearbox);
    else groups.push([gearbox]);
  }
  // "Automated manual" only where every listing of it is coded so.
  return groups.map((group) =>
    group.every((g) => g.type === group[0].type) ? group[0] : { ...group[0], type: 'automatic' },
  );
}

/** The drives a model year lists; one with both AWD and 4WD is said to have AWD. */
function drivesOf(cars: Car[]): DriveType[] | null {
  const drives: DriveType[] = [];
  for (const car of cars) {
    if (!car.driveType) return null;
    const known = drives.findIndex((d) => sameDrive(d, car.driveType));
    if (known < 0) drives.push(car.driveType);
    else if (car.driveType === 'AWD') drives[known] = 'AWD';
  }
  return drives;
}

/** What a model year offers of one kind of thing, and how to tell two apart. */
interface Offering<T> {
  /** The year's list, or null where the year is not on file or its records cannot say. */
  of(year: number): T[] | null;
  same(a: T, b: T): boolean;
  /**
   * One added and one dropped of the same family read as one in place of the
   * other: a manual for a manual. Absent: never.
   */
  family?(item: T): string;
  change(now: T | undefined, was: T | undefined): YearChange;
}

function differences<T>(was: T[], now: T[], same: (a: T, b: T) => boolean) {
  return {
    added: now.filter((n) => !was.some((w) => same(w, n))),
    dropped: was.filter((w) => !now.some((n) => same(w, n))),
  };
}

/**
 * Whether a model year's move from the year before stands: not a year the
 * next undoes (A, B, A), nor the undoing of one (B, A after A).
 */
function stands<V>(
  value: (year: number) => V | null | undefined,
  equal: (a: V, b: V) => boolean,
  year: number,
  nextCounts: boolean,
): boolean {
  const [before, was, now] = [value(year - 2), value(year - 1), value(year)];
  const next = nextCounts ? value(year + 1) : null;
  if (was == null || now == null) return false;
  if (next != null && equal(was, next) && !equal(was, now)) return false;
  if (before != null && equal(before, now) && !equal(before, was)) return false;
  return true;
}

/**
 * Every year's changes from the year before, by year. `listingFrom` is the
 * first model year EPA is still listing (LATEST_FULL_MODEL_YEAR + 1).
 */
export function modelYearChanges(
  byYear: ReadonlyMap<number, Car[]>,
  summaries: ReadonlyMap<number, ModelYearSummary>,
  listingFrom: number,
): Map<number, YearChange[]> {
  const out = new Map<number, YearChange[]>();
  const years = [...summaries.keys()].sort((a, b) => a - b);
  const ofFuel = (year: number, fuel: FuelType) =>
    byYear.get(year)?.filter((car) => car.engine.fuelType === fuel) ?? [];

  years.forEach((year, i) => {
    const changes: YearChange[] = [];
    const now = summaries.get(year)!;
    const onFileBefore = i > 0 ? summaries.get(years[i - 1]) : undefined;
    if (now.generation && onFileBefore && now.generation !== onFileBefore.generation) {
      changes.push({ kind: 'generation' });
    }
    const was = summaries.get(year - 1);
    if (was) {
      const listing = year >= listingFrom;
      // A year EPA is still listing cannot show the year before was a flip.
      const nextCounts = year + 1 < listingFrom;

      const offered = <T>(offering: Offering<T>) => {
        const [then, nowList] = [offering.of(year - 1), offering.of(year)];
        if (!then || !nowList) return;
        const { added, dropped } = differences(then, nowList, offering.same);
        if (!added.length && !dropped.length) return;
        const equal = (a: T[], b: T[]) => {
          const d = differences(a, b, offering.same);
          return !d.added.length && !d.dropped.length;
        };
        if (!stands(offering.of, equal, year, nextCounts)) return;
        if (listing) {
          for (const item of added) changes.push(offering.change(item, undefined));
          return;
        }
        const { family } = offering;
        const paired = new Set<T>();
        if (family) {
          for (const item of added) {
            const kin = (list: T[]) => list.filter((other) => family(other) === family(item));
            const [newKin, oldKin] = [kin(added), kin(dropped)];
            if (newKin.length === 1 && oldKin.length === 1) {
              changes.push(offering.change(item, oldKin[0]));
              paired.add(item).add(oldKin[0]);
            }
          }
        }
        for (const item of added)
          if (!paired.has(item)) changes.push(offering.change(item, undefined));
        for (const item of dropped)
          if (!paired.has(item)) changes.push(offering.change(undefined, item));
      };
      const pair = <T>(now: T | undefined, was: T | undefined) => ({
        ...(now !== undefined ? { now } : {}),
        ...(was !== undefined ? { was } : {}),
      });

      offered<FuelType>({
        of: (y) => summaries.get(y)?.fuelTypes ?? null,
        same: (a, b) => a === b,
        change: (n, w) => ({ kind: 'fuel', ...pair(n, w) }),
      });
      const fuels = now.fuelTypes.filter((fuel) => burns(fuel) && was.fuelTypes.includes(fuel));
      const read =
        <T>(fuel: FuelType, list: (cars: Car[]) => T[] | null) =>
        (y: number) => {
          const cars = ofFuel(y, fuel);
          return cars.length ? list(cars) : null;
        };
      for (const fuel of fuels) {
        offered<EngineSpec>({
          of: read(fuel, enginesOf),
          same: sameEngine,
          family: () => 'engine',
          change: (n, w) => ({ kind: 'engine', fuel, ...pair(n, w) }),
        });
      }
      for (const fuel of fuels) {
        offered<GearboxSpec>({
          of: read(fuel, gearboxesOf),
          same: sameGearbox,
          family: (g) => (shiftsItself(g) ? 'shifts itself' : 'manual'),
          change: (n, w) => ({ kind: 'gearbox', fuel, ...pair(n, w) }),
        });
      }
      offered<DriveType>({
        of: (y) => {
          const cars = byYear.get(y);
          return cars?.length ? drivesOf(cars) : null;
        },
        same: sameDrive,
        family: () => 'drive',
        change: (n, w) => ({ kind: 'drive', ...pair(n, w) }),
      });

      // Only between years NHTSA tested, all of them: an untested year says
      // nothing of it, nor does one EPA is still listing.
      for (const feature of ['fcw', 'ldw'] as const) {
        if (listing) break;
        const value = (y: number) => summaries.get(y)?.standardTech?.includes(feature);
        if (
          value(year - 1) === false &&
          value(year) === true &&
          stands(value, (a, b) => a === b, year, nextCounts)
        ) {
          changes.push({ kind: 'standard', feature });
        }
      }
    }
    if (changes.length) out.set(year, changes);
  });
  return out;
}

/** This car's engine or gearbox, where its model year's changes list it as new. */
export function newThisYear(
  car: Car,
  changes: YearChange[] | undefined,
): Array<'engine' | 'gearbox'> {
  const parts: Array<'engine' | 'gearbox'> = [];
  if (!changes) return parts;
  const fuel = car.engine.fuelType;
  const engine = engineOf(car);
  if (
    engine &&
    changes.some(
      (c) => c.kind === 'engine' && c.fuel === fuel && c.now && sameEngine(c.now, engine),
    )
  ) {
    parts.push('engine');
  }
  const gearbox = car.transmission ? gearboxOf(car.transmission) : null;
  if (
    gearbox &&
    changes.some(
      (c) => c.kind === 'gearbox' && c.fuel === fuel && c.now && sameGearbox(c.now, gearbox),
    )
  ) {
    parts.push('gearbox');
  }
  return parts;
}

/**
 * The parts new on at least half the year's versions. Beside complaints about
 * that part, the new one is then most owners' part, not a rare option's: the
 * 2002 Explorer's new manual, on a fifth of its versions, says nothing of
 * complaints about its automatic.
 */
export function mostlyNew(
  cars: Car[],
  changes: YearChange[] | undefined,
): Array<'engine' | 'gearbox'> {
  if (!changes || !cars.length) return [];
  const counts = { engine: 0, gearbox: 0 };
  for (const car of cars) for (const part of newThisYear(car, changes)) counts[part]++;
  return (['engine', 'gearbox'] as const).filter((part) => counts[part] * 2 >= cars.length);
}
