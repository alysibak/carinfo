import { msg } from './wording.js';

/**
 * The classes cars are compared within, as the site names them; which cars
 * are in each is in utils/competitive-sets.ts. The app translates the names.
 */
export const CLASS_NAMES = {
  'subcompact-car': msg('Subcompact car'),
  'compact-car': msg('Compact car'),
  'sport-compact': msg('Sport compact'),
  'midsize-car': msg('Midsize car'),
  'large-car': msg('Full-size car'),
  'entry-luxury-car': msg('Entry luxury car'),
  'midsize-luxury-car': msg('Midsize luxury car'),
  'flagship-sedan': msg('Flagship sedan'),
  'subcompact-suv': msg('Subcompact SUV'),
  'compact-suv': msg('Compact SUV'),
  'midsize-suv': msg('Midsize SUV'),
  'three-row-suv': msg('Three-row SUV'),
  'full-size-suv': msg('Full-size SUV'),
  'off-roader': msg('Off-roader'),
  'subcompact-luxury-suv': msg('Subcompact luxury SUV'),
  'compact-luxury-suv': msg('Compact luxury SUV'),
  'midsize-luxury-suv': msg('Midsize luxury SUV'),
  'full-size-luxury-suv': msg('Full-size luxury SUV'),
  'compact-pickup': msg('Compact pickup'),
  'midsize-pickup': msg('Midsize pickup'),
  'full-size-pickup': msg('Full-size pickup'),
  'heavy-duty-pickup': msg('Heavy-duty pickup'),
  'pony-car': msg('Pony car'),
  'affordable-sports-car': msg('Sports car'),
  'premium-sports-car': msg('Premium sports car'),
  'grand-tourer': msg('Grand tourer'),
  supercar: msg('Supercar'),
  'small-ev': msg('Small EV'),
  'ev-sedan': msg('Electric sedan'),
  'ev-suv': msg('Electric SUV'),
  'ev-pickup': msg('Electric pickup'),
  minivan: msg('Minivan'),
  'compact-van': msg('Compact van'),
  'full-size-van': msg('Full-size van'),
  'family-coupe': msg('Family coupe'),
};

export type CompetitiveSet = keyof typeof CLASS_NAMES;

/**
 * The vehicles a search's words can ask for, as utils/search-modifiers.ts
 * names them, less a leading "luxury": "Showing compact SUVs, classed by model."
 */
export const SEARCHED_CLASSES: readonly string[] = [
  msg('cars'),
  msg('sedans'),
  msg('hatchbacks'),
  msg('SUVs'),
  msg('pickups'),
  msg('vans'),
  msg('vehicles'),
  msg('subcompact cars'),
  msg('subcompact sedans'),
  msg('subcompact hatchbacks'),
  msg('subcompact SUVs'),
  msg('subcompact vehicles'),
  msg('small cars'),
  msg('small sedans'),
  msg('small hatchbacks'),
  msg('small SUVs'),
  msg('small pickups'),
  msg('small vans'),
  msg('compact cars'),
  msg('compact sedans'),
  msg('compact hatchbacks'),
  msg('compact SUVs'),
  msg('compact pickups'),
  msg('compact vans'),
  msg('compact vehicles'),
  msg('midsize cars'),
  msg('midsize sedans'),
  msg('midsize hatchbacks'),
  msg('midsize SUVs'),
  msg('midsize pickups'),
  msg('midsize vehicles'),
  msg('full-size cars'),
  msg('full-size sedans'),
  msg('full-size hatchbacks'),
  msg('full-size SUVs'),
  msg('full-size pickups'),
  msg('full-size vans'),
  msg('full-size vehicles'),
  msg('heavy-duty pickups'),
  msg('family cars'),
  msg('family sedans'),
  msg('family hatchbacks'),
  msg('family SUVs'),
  msg('family pickups'),
  msg('family vans'),
  msg('family vehicles'),
  msg('rear-drive sports cars'),
  msg('sports cars and hot hatches'),
  msg('pickups and full-size SUVs'),
  msg('sedans, hatchbacks, SUVs and minivans for ride-hailing'),
  msg('muscle cars'),
  msg('pony cars'),
  msg('supercars'),
  msg('hot hatches'),
  msg('sport sedans'),
  msg('sport compacts'),
  msg('sports cars'),
  msg('grand tourers'),
  msg('off-roaders'),
  msg('economy cars'),
];

/**
 * EPA's size classes, by the room inside, as it files them; it ends some with
 * the drive ("Small Sport Utility Vehicle 4WD"), left out here.
 */
export const EPA_CLASSES = [
  msg('Two Seaters'),
  msg('Minicompact Cars'),
  msg('Subcompact Cars'),
  msg('Compact Cars'),
  msg('Midsize Cars'),
  msg('Large Cars'),
  msg('Small Station Wagons'),
  msg('Midsize Station Wagons'),
  msg('Midsize-Large Station Wagons'),
  msg('Small Pickup Trucks'),
  msg('Standard Pickup Trucks'),
  msg('Vans'),
  msg('Vans, Cargo Type'),
  msg('Vans, Passenger Type'),
  msg('Vans Passenger'),
  msg('Minivan'),
  msg('Sport Utility Vehicle'),
  msg('Small Sport Utility Vehicle'),
  msg('Standard Sport Utility Vehicle'),
  msg('Special Purpose Vehicle'),
  msg('Special Purpose Vehicles'),
];

/** EPA's class and the drive it ends some with: "Minivan - 2WD", "Standard Pickup Trucks/2wd". */
export function epaClassParts(vClass: string): { name: string; drive: string } {
  const [, name, drive = ''] = /^(.*?)(?:[\s/-]+([24]wd))?$/i.exec(vClass.trim())!;
  return { name, drive: drive.toUpperCase() };
}
