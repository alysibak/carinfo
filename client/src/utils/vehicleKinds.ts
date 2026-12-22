import type { VehicleKindSlug } from '@carinfo/shared/vehicle-kinds';
import { msg, t } from '../i18n';

/**
 * Each kind past the cars as the pages name it (server/src/shared/vehicle-kinds.ts
 * has their addresses; server/src/seo/vehicles-seo.ts, their names for crawlers).
 */
export interface KindCopy {
  /** "Child car seats". */
  title: string;
  /** "Child car seat": what one of them is. */
  one: string;
  /** "Britax car seats": a make's page. */
  ofMake: string;
  /** What it takes in, in a line. */
  blurb: string;
  /** A year is the model year, or when a seat or tire was made. */
  made?: true;
  /** A search's hint: names people look for. */
  example: string;
}

export const KIND_COPY: Record<VehicleKindSlug, KindCopy> = {
  'heavy-duty': {
    title: msg('Heavy-duty pickups and vans'),
    one: msg('Heavy-duty pickup or van'),
    ofMake: msg('{make} heavy-duty pickups and vans'),
    blurb: msg('The F-250 and up, Ram 2500 and up, Silverado HD, Sprinter, ProMaster, E-Series'),
    example: msg('F-250, Ram 3500, Sprinter'),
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
};

/** The Government of Canada's recall search: every kind of vehicle, those no longer covered here too. */
export const CANADA_RECALLS = {
  en: 'https://recalls-rappels.canada.ca/en',
  fr: 'https://recalls-rappels.canada.ca/fr',
} as const;

/**
 * A model Transport Canada files under its make's name alone, as the records
 * name it (scripts/build-vehicles.ts): shown as `t(model.name)`.
 */
export const UNNAMED_MODEL = msg('(model not named)');

/** A model's name as a page shows it: its own, or that it has none. */
export const modelName = (name: string) => (name === UNNAMED_MODEL ? t(name) : name);

/** "2014–2026", or one year alone. */
export const yearSpan = (from: number, to: number) => (from === to ? `${from}` : `${from}–${to}`);
