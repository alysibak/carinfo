/**
 * The kinds of vehicle the site covers past the cars EPA rates, and two kinds
 * of equipment a family buys for theirs, each with its address and the
 * categories Transport Canada files its recalls under
 * (scripts/build-vehicles.ts). A kind's pages are at /{slug}: its makes,
 * then /{slug}/{make}, /{slug}/{make}/{model} and the model's years.
 */
export const VEHICLE_KINDS = [
  { slug: 'motorcycles', categories: ['Motorcycle', 'Competition Vehicle'], complaints: true },
  { slug: 'motorhomes', categories: ['Motorhome', 'RV Chassis'], complaints: true },
  { slug: 'trailers', categories: ['RV Trailer', 'Light Trailer'], complaints: true },
  // ATVs, side-by-sides, dirt bikes ("restricted-use" in Canada's rules) and golf carts.
  {
    slug: 'off-road',
    categories: ['A.T.V.', 'Restricted-Use Vehicle', 'Low Speed Vehicle'],
    complaints: true,
  },
  { slug: 'snowmobiles', categories: ['Snowmobile', 'Snowmobile Cutter'], complaints: true },
  {
    slug: 'three-wheelers',
    categories: ['Motor Tricycle', 'Three Wheeled Vehicle'],
    complaints: true,
  },
  {
    slug: 'scooters',
    categories: ['Minibike/ Moped /Scooter', 'Low Speed Motorcycle'],
    complaints: true,
  },
  // Seats and tires: NHTSA's complaints name them too loosely to match.
  { slug: 'car-seats', categories: ['Child Car Seat', 'Booster Seat'], complaints: false },
  { slug: 'tires', categories: ['Tire'], complaints: false },
  // Pickups and vans past what EPA rates (an F-250, a Ram 3500, a Sprinter):
  // Transport Canada files them with the cars and light trucks, or with the
  // heavy trucks, so they are picked out by name (scripts/build-vehicles.ts).
  { slug: 'heavy-duty', categories: [], complaints: true },
  {
    slug: 'commercial-trucks',
    categories: ['Truck - Med. & H.D.', 'Chassis Cab'],
    complaints: true,
  },
  { slug: 'buses', categories: ['Bus', 'School Bus'], complaints: true },
] as const satisfies readonly {
  slug: string;
  categories: readonly string[];
  complaints: boolean;
}[];

export type VehicleKindSlug = (typeof VEHICLE_KINDS)[number]['slug'];

export function isVehicleKind(slug: string): slug is VehicleKindSlug {
  return VEHICLE_KINDS.some((kind) => kind.slug === slug);
}

const TRAILER_NAME =
  /\b(?:travel trailers?|fifth wheels?|5th wheels?|toy haulers?|camping trailers?|tent trailers?|trailers?)\b/i;
const MOTORHOME_NAME = /\b(?:motor ?homes?|class [abc]|van campers?|camper vans?)\b/i;

/**
 * Transport Canada files some trailers as motorhomes ("Airstream Travel
 * Trailer") and some motorhomes as trailers: the model's own name says which.
 */
export function shelfFor(kind: VehicleKindSlug, model: string): VehicleKindSlug {
  if (kind === 'motorhomes' && TRAILER_NAME.test(model) && !MOTORHOME_NAME.test(model)) {
    return 'trailers';
  }
  if (kind === 'trailers' && MOTORHOME_NAME.test(model) && !TRAILER_NAME.test(model)) {
    return 'motorhomes';
  }
  return kind;
}

/** A name in an address: "Harley-Davidson" → "harley-davidson", "MX Z" → "mx-z". */
export function vehicleSlug(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** "/motorcycles/harley-davidson/street-glide/2014", as far as it is given. */
export function vehiclePath(
  kind: VehicleKindSlug,
  make?: string,
  model?: string,
  year?: number,
): string {
  return [`/${kind}`, make, model, year].filter((part) => part != null && part !== '').join('/');
}
