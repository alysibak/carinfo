import type { BodyStyle, Car, DriveType } from '../types/car.types.js';

/**
 * Until the 2010 model year EPA filed every car driving all four wheels under
 * one drive, "4-Wheel or All-Wheel Drive", which the importer read as AWD: a
 * 1999 K1500 pickup and a 2007 Sierra Classic 4WD showed as all-wheel drive.
 * From 2010 EPA files the two apart, and a model line keeps its system, so an
 * older car takes the drive EPA gives its line's 2010–13 listings: a Tacoma
 * 4WD 4-wheel drive, a RAV4 "4WD" all-wheel drive. A line gone by then goes by
 * EPA's name, save a car or minivan, whose system is all-wheel drive (a 1990s
 * Town and Country "4WD").
 *
 * "AWD" in EPA's name is the maker's word, "4WD" EPA's suffix for either: a
 * Model S AWD or a Flex AWD filed as 4-wheel drive is all-wheel drive.
 */

const COMBINED_UNTIL = 2009;
const LATER_FROM = 2010;
const LATER_TO = 2013;
/** Bodies whose 4WD-named lines were 4-wheel drive, a transfer case and all. */
const FOUR_BY_FOUR_BODIES = new Set<BodyStyle>(['truck', 'suv', 'van']);

/** The drive EPA's name gives, where it gives one. */
function namedDrive(model: string): DriveType | null {
  const fourWd = /\b(?:4WD|4x4)\b/i.test(model);
  const awd = /\bAWD\b/i.test(model);
  if (fourWd === awd) return null;
  return fourWd ? '4WD' : 'AWD';
}

const fourWheel = (drive: DriveType | null): drive is 'AWD' | '4WD' =>
  drive === 'AWD' || drive === '4WD';

export function resolveFourWheelDrive(
  cars: Car[],
  lineOf: (car: Car) => string,
): { cars: Car[]; changed: number } {
  // Each EPA record's drive, the maker's "AWD" over EPA's 4-wheel class. A
  // drive set from the name already (car-normalize) is left as it is.
  const told = cars.map((car): DriveType | null => {
    if (car.provenance?.driveType !== 'epa') return null;
    return car.driveType === '4WD' && namedDrive(car.model) === 'AWD' ? 'AWD' : car.driveType;
  });

  // How EPA files each line's four-wheel listings once it tells them apart.
  const later = new Map<string, Record<'AWD' | '4WD', number>>();
  cars.forEach((car, i) => {
    const drive = told[i];
    if (car.year < LATER_FROM || car.year > LATER_TO || !fourWheel(drive)) return;
    const line = lineOf(car);
    const counts = later.get(line) ?? { AWD: 0, '4WD': 0 };
    counts[drive] += 1;
    later.set(line, counts);
  });

  let changed = 0;
  const resolved = cars.map((car, i) => {
    let drive = told[i];
    if (drive === 'AWD' && car.year <= COMBINED_UNTIL && namedDrive(car.model) === '4WD') {
      const counts = later.get(lineOf(car));
      if (counts) drive = counts['4WD'] >= counts.AWD ? '4WD' : 'AWD';
      else if (FOUR_BY_FOUR_BODIES.has(car.bodyStyle)) drive = '4WD';
    }
    if (!drive || drive === car.driveType) return car;
    changed += 1;
    // Only the maker's word against EPA's 4-wheel class overrules EPA; the
    // rest picks one of the two drives EPA wrote.
    const overruled = car.driveType === '4WD';
    return {
      ...car,
      driveType: drive,
      ...(overruled ? { provenance: { ...car.provenance, driveType: 'estimated' as const } } : {}),
    };
  });
  return { cars: changed ? resolved : cars, changed };
}
