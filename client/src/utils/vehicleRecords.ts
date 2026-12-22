import type { VehicleComplaintYear, VehicleModelPage } from '../types/vehicle.types';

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
