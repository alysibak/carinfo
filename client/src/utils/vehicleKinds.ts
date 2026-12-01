import type { VehicleKindSlug } from '@carinfo/shared/vehicle-kinds';
import { msg, t } from '../i18n';

/**
 * Each kind past the cars as the pages name it (server/src/shared/vehicle-kinds.ts
 * has their addresses; server/src/seo/vehicles-seo.ts, their names for crawlers).
 */
export interface KindCopy {
  /** "Motorcycles". */
  title: string;
  /** "Motorcycle": what one of them is. */
  one: string;
  /** "Harley-Davidson motorcycles": a make's page. */
  ofMake: string;
  /** What it takes in, in a line. */
  blurb: string;
  /** A year is the model year, or when a seat or tire was made. */
  made?: true;
  /** A search's hint: names people look for. */
  example: string;
}

export const KIND_COPY: Record<VehicleKindSlug, KindCopy> = {
  motorcycles: {
    title: msg('Motorcycles'),
    one: msg('Motorcycle'),
    ofMake: msg('{make} motorcycles'),
    blurb: msg('Street, touring, sport and dirt bikes'),
    example: msg('Street Glide, GL1800, Ninja 650'),
  },
  motorhomes: {
    title: msg('Motorhomes'),
    one: msg('Motorhome'),
    ofMake: msg('{make} motorhomes'),
    blurb: msg('Class A, B and C motorhomes and their chassis'),
    example: msg('Bounder, Vista, Greyhawk'),
  },
  trailers: {
    title: msg('Trailers'),
    one: msg('Trailer'),
    ofMake: msg('{make} trailers'),
    blurb: msg('Travel trailers, fifth wheels, tent trailers, boat and utility trailers'),
    example: msg('Jay Flight, Salem, Airstream'),
  },
  'off-road': {
    title: msg('Off-road vehicles'),
    one: msg('Off-road vehicle'),
    ofMake: msg('{make} off-road vehicles'),
    blurb: msg('ATVs, side-by-sides, off-road bikes and golf carts'),
    example: msg('Sportsman, RZR, Outlander'),
  },
  snowmobiles: {
    title: msg('Snowmobiles'),
    one: msg('Snowmobile'),
    ofMake: msg('{make} snowmobiles'),
    blurb: msg('Trail, mountain and utility sleds'),
    example: msg('Summit, MXZ, Skandic'),
  },
  'three-wheelers': {
    title: msg('Three-wheelers'),
    one: msg('Three-wheeler'),
    ofMake: msg('{make} three-wheelers'),
    blurb: msg('Trikes and three-wheeled roadsters'),
    example: msg('Spyder, Ryker, Slingshot'),
  },
  scooters: {
    title: msg('Scooters and mopeds'),
    one: msg('Scooter or moped'),
    ofMake: msg('{make} scooters and mopeds'),
    blurb: msg('Scooters, mopeds and minibikes'),
    example: msg('Vespa, Burgman, Giorno'),
  },
  'car-seats': {
    title: msg('Child car seats'),
    one: msg('Child car seat'),
    ofMake: msg('{make} car seats'),
    blurb: msg('Infant seats, convertible seats and boosters'),
    made: true,
    example: msg('SnugRide, Pavilion, Radian'),
  },
  tires: {
    title: msg('Tires'),
    one: msg('Tire'),
    ofMake: msg('{make} tires'),
    blurb: msg('Car, truck, motorcycle and trailer tires'),
    made: true,
    example: msg('Discoverer, CrossClimate, Champiro'),
  },
  'heavy-duty': {
    title: msg('Heavy-duty pickups and vans'),
    one: msg('Heavy-duty pickup or van'),
    ofMake: msg('{make} heavy-duty pickups and vans'),
    blurb: msg('The F-250 and up, Ram 2500 and up, Silverado HD, Sprinter, ProMaster, E-Series'),
    example: msg('F-250, Ram 3500, Sprinter'),
  },
  'commercial-trucks': {
    title: msg('Commercial trucks'),
    one: msg('Commercial truck'),
    ofMake: msg('{make} trucks'),
    blurb: msg('Medium and heavy trucks, chassis cabs and fire trucks'),
    example: msg('Cascadia, W900, LT'),
  },
  buses: {
    title: msg('Buses'),
    one: msg('Bus'),
    ofMake: msg('{make} buses'),
    blurb: msg('School buses, coaches and transit buses'),
    example: msg('Vision, Saf-T-Liner, Nova'),
  },
};

/** The kinds as the page at /vehicles groups them. */
export const KIND_GROUPS: Array<{ title: string; kinds: VehicleKindSlug[] }> = [
  { title: msg('On the road'), kinds: ['motorcycles', 'heavy-duty', 'three-wheelers', 'scooters'] },
  { title: msg('Camping'), kinds: ['motorhomes', 'trailers'] },
  { title: msg('Off the road'), kinds: ['off-road', 'snowmobiles'] },
  { title: msg('For the family car'), kinds: ['car-seats', 'tires'] },
  { title: msg('At work'), kinds: ['commercial-trucks', 'buses'] },
];

/**
 * A model Transport Canada files under its make's name alone, as the records
 * name it (scripts/build-vehicles.ts): shown as `t(model.name)`.
 */
export const UNNAMED_MODEL = msg('(model not named)');

/** A model's name as a page shows it: its own, or that it has none. */
export const modelName = (name: string) => (name === UNNAMED_MODEL ? t(name) : name);

/** "2014–2026", or one year alone. */
export const yearSpan = (from: number, to: number) => (from === to ? `${from}` : `${from}–${to}`);
