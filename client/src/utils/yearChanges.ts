import type { ModelYearSummary } from '../types/car.types';
import { newPartNames, yearChangeFacts, type Wording } from '@carinfo/shared/year-change-text';
import { areaOfPart } from '@carinfo/shared/problem-areas';
import { t } from '../i18n';
import { fmtNumber } from '../i18n/format';

/** The shared words in the reader's language, with its decimal mark: "1.5L", "1,5 L". */
const wording: Wording = {
  t,
  litres: (value) => fmtNumber(value, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
};

/** A model year's changes from the year before, a line each: "CVT (was 5-speed automatic)". */
export function yearChangeLines(row: Pick<ModelYearSummary, 'changes' | 'fuelTypes'>): string[] {
  return row.changes ? yearChangeFacts(row.changes, row.fuelTypes, wording) : [];
}

/**
 * The part its owners complained of most, where most of the year's versions
 * had it new: "new 1.5L turbo 4-cylinder" beside complaints mostly about the
 * engine, "new CVT" beside the transmission's. Null where neither was.
 */
export function newPartNote(
  row: Pick<ModelYearSummary, 'changes' | 'complaintPart' | 'newParts'>,
): string | null {
  const area = row.complaintPart ? areaOfPart(row.complaintPart)?.slug : undefined;
  if (area === 'engine' && row.newParts?.includes('engine')) {
    const engines = newPartNames(row.changes, 'engine', wording);
    return engines.length ? t('new {engine}', { engine: engines.join(', ') }) : null;
  }
  if (area === 'transmission' && row.newParts?.includes('gearbox')) {
    const gearboxes = newPartNames(row.changes, 'gearbox', wording);
    return gearboxes.length ? t('new {gearbox}', { gearbox: gearboxes.join(', ') }) : null;
  }
  return null;
}
