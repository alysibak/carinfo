import type { VehicleComplaintYear, VehicleModelPage, VehicleRecall } from '../types/vehicle.types';

/** Several years' complaints as one: their counts added, their parts named most. */
export function sumComplaints(years: VehicleComplaintYear[]): VehicleComplaintYear {
  const parts = new Map<string, number>();
  const total = { complaints: 0, crashes: 0, fires: 0, injuries: 0, deaths: 0 };
  for (const year of years) {
    total.complaints += year.complaints;
    total.crashes += year.crashes;
    total.fires += year.fires;
    total.injuries += year.injuries;
    total.deaths += year.deaths;
    for (const [part, n] of year.parts) parts.set(part, (parts.get(part) ?? 0) + n);
  }
  return { ...total, parts: [...parts].sort((a, b) => b[1] - a[1]).slice(0, 5) };
}

/** A model's complaints for one year, or for every year on file together. */
export function complaintsFor(
  page: Pick<VehicleModelPage, 'complaints'>,
  year: number | null,
): VehicleComplaintYear | undefined {
  const byYear = page.complaints ?? {};
  if (year != null) return byYear[String(year)];
  const years = Object.values(byYear);
  return years.length ? sumComplaints(years) : undefined;
}

/** The parts recalls name most, as Transport Canada files them: [["Brakes", 5], ...]. */
export function recalledParts(
  recalls: Pick<VehicleRecall, 'system'>[],
  top = 3,
): Array<[string, number]> {
  const counts = new Map<string, number>();
  for (const recall of recalls) counts.set(recall.system, (counts.get(recall.system) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, top);
}

/** The model year with the most complaints, where there are several years to compare. */
export function worstComplaintYear(
  page: Pick<VehicleModelPage, 'complaints'>,
): { year: number; complaints: number } | null {
  const rows = Object.entries(page.complaints ?? {}).map(([year, s]) => ({
    year: Number(year),
    complaints: s.complaints,
  }));
  if (rows.length < 2) return null;
  return rows.sort((a, b) => b.complaints - a.complaints || b.year - a.year)[0];
}

/** Every tire size the recalls name, most named first. */
export function recalledSizes(recalls: Pick<VehicleRecall, 'sizes'>[], top = 6): string[] {
  const counts = new Map<string, number>();
  for (const recall of recalls)
    for (const size of recall.sizes ?? []) counts.set(size, (counts.get(size) ?? 0) + 1);
  return [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, top)
    .map(([size]) => size);
}
