import type { RegionId } from './regional-assumptions';
import { msg } from '../shared/wording';

/**
 * Each region's full name, translated by the app, apart from its figures: the client names the
 * visitor's region on every page ("fuel in British Columbia"), and the
 * figures behind it (regional-assumptions.ts) stay out of its first load.
 * regions.test.ts keeps the two in step.
 */
export const REGION_NAMES: Record<RegionId, string> = {
  ontario: msg('Ontario'),
  'british-columbia': msg('British Columbia'),
  alberta: msg('Alberta'),
  quebec: msg('Quebec'),
  manitoba: msg('Manitoba'),
  saskatchewan: msg('Saskatchewan'),
  'nova-scotia': msg('Nova Scotia'),
  'new-brunswick': msg('New Brunswick'),
  'prince-edward-island': msg('Prince Edward Island'),
  'newfoundland-and-labrador': msg('Newfoundland and Labrador'),
};

/** A yearly distance worth taking as someone's own, km. */
export const OWN_KM_RANGE = { min: 1000, max: 100_000 } as const;

/** 1,000 to 100,000 km: what the client may set and the server takes. */
export function plausibleAnnualKm(km: unknown): km is number {
  return (
    typeof km === 'number' &&
    Number.isFinite(km) &&
    km >= OWN_KM_RANGE.min &&
    km <= OWN_KM_RANGE.max
  );
}
