/**
 * What the site covers past the cars EPA rates: the heavy-duty pickups and
 * vans EPA does not rate, and two kinds of equipment a family buys for its
 * car, each with its address and the categories Transport Canada files its
 * recalls under (scripts/build-vehicles.ts). A kind's pages are at /{slug}:
 * its makes, then /{slug}/{make}, /{slug}/{make}/{model} and the model's years.
 */
export const VEHICLE_KINDS = [
  // Pickups and vans past what EPA rates (an F-250, a Ram 3500, a Sprinter):
  // Transport Canada files them with the cars and light trucks, or with the
  // heavy trucks, so they are picked out by name (scripts/build-vehicles.ts).
  { slug: 'heavy-duty', categories: [], complaints: true },
  // Seats and tires: NHTSA's complaints name them too loosely to match.
  { slug: 'car-seats', categories: ['Child Car Seat', 'Booster Seat'], complaints: false },
  { slug: 'tires', categories: ['Tire'], complaints: false },
] as const satisfies readonly {
  slug: string;
  categories: readonly string[];
  complaints: boolean;
}[];

/**
 * Kinds the site no longer covers: their old addresses say so, and send to
 * the Government of Canada's recall search, which has them all.
 */
export const RETIRED_VEHICLE_KINDS = [
  'motorcycles',
  'motorhomes',
  'trailers',
  'off-road',
  'snowmobiles',
  'three-wheelers',
  'scooters',
  'commercial-trucks',
  'buses',
] as const;

export function isRetiredVehicleKind(slug: string): boolean {
  return (RETIRED_VEHICLE_KINDS as readonly string[]).includes(slug);
}

export type VehicleKindSlug = (typeof VEHICLE_KINDS)[number]['slug'];

export function isVehicleKind(slug: string): slug is VehicleKindSlug {
  return VEHICLE_KINDS.some((kind) => kind.slug === slug);
}

/** A name in an address: "Mercedes-Benz" → "mercedes-benz", "F 250" → "f-250". */
export function vehicleSlug(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** "/heavy-duty/ford/f-250/2019", as far as it is given. */
export function vehiclePath(
  kind: VehicleKindSlug,
  make?: string,
  model?: string,
  year?: number,
): string {
  return [`/${kind}`, make, model, year].filter((part) => part != null && part !== '').join('/');
}
