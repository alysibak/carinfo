import type { CanadianRecall, FuelType } from '../types/car.types';
import { recallWarning, type RecallWarning } from '@carinfo/shared/recall-warning';
import { splitRecalls } from '@carinfo/shared/recall-scope';
import { noticeText } from './recalls';

/**
 * A recall that tells owners not to drive the car, or to park it outside,
 * leads only where it covers at least this many vehicles in Canada. Narrower
 * ones (three Jettas, a few dozen Ferraris) are listed with their count: the
 * car in front of you is very unlikely to be one of them.
 */
export const FEW_VEHICLES = 500;

export interface VerdictRecall {
  recall: CanadianRecall;
  /** What the notice tells owners to do meanwhile, where it says. */
  warning: RecallWarning | null;
}

/**
 * What a VIN check says first of a car: red where a recall on its model year
 * tells owners not to drive it, or to park it outside, until it is repaired;
 * amber where recalls are on file; green where none are. A model year's
 * recalls, not the car's: whether this car's were done is in the maker's
 * records alone, by VIN.
 */
export type RecallVerdict =
  | { tone: 'stop' | 'park'; lead: VerdictRecall; recalls: VerdictRecall[] }
  | { tone: 'recalls'; recalls: VerdictRecall[] }
  | { tone: 'clear'; recalls: VerdictRecall[] };

export function recallVerdict(
  recalls: CanadianRecall[],
  car: { fuelType: FuelType; mildHybrid?: boolean },
): RecallVerdict {
  // Not those for another powertrain alone: the RAV4 Prime's, on a gasoline RAV4.
  const list = splitRecalls(recalls, car).applies.map((recall): VerdictRecall => ({
    recall,
    warning: recallWarning(recall.summary, noticeText(recall)),
  }));
  if (!list.length) return { tone: 'clear', recalls: [] };
  const leads = (entry: VerdictRecall, kind: 'stop' | 'park') =>
    entry.warning?.kind === kind &&
    !entry.warning.conditional &&
    (entry.recall.units == null || entry.recall.units >= FEW_VEHICLES);
  const lead = list.find((entry) => leads(entry, 'stop')) ?? list.find((e) => leads(e, 'park'));
  return lead
    ? { tone: lead.warning!.kind, lead, recalls: list.filter((entry) => entry !== lead) }
    : { tone: 'recalls', recalls: list };
}
