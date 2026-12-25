import type { CarSpecs, GearboxSpec } from '../types/car.types.js';
import { ENGLISH, msg, type Wording } from './wording.js';

type TransmissionInfo = CarSpecs['transmission'];
type ListingCar = Pick<CarSpecs, 'trim' | 'model' | 'transmission'>;
type ModelCar = Pick<CarSpecs, 'make' | 'model' | 'trim' | 'engine'> & { variant?: string };
type NameTrimCar = ModelCar & Partial<Pick<CarSpecs, 'bodyStyle'>>;

/** EPA parenthetical annotations that are not consumer-facing model names. */
const EPA_MODEL_PAREN =
  /\s*\([^)]*(?:energy\s+capacity|(?:\d+\s*)?ah\b|ffv|flex[- ]?fuel|ethanol|gas\s+guzzler|tier\s*\d|bin\s*\d|\d+\s*dr\b)[^)]*\)/gi;

/** Technical parentheticals with measured units (kW, kWh, mi, etc.). */
const TECHNICAL_PAREN = /\s*\([^)]*\d+\s*(?:ah|kw|kwh|mi|mpg|cc|hp|lb)[^)]*\)/gi;

const EPA_MODEL_SUFFIX = /\s+(?:FFV|4WD|AWD|FWD|RWD|2WD|4\s*Dr|2\s*Dr|5\s*Dr)\s*$/i;

/**
 * Configuration notes EPA writes into model names: wheel and tire sizes, test
 * modes, stop-start. They tell one configuration from another, so they go
 * under the name, not in it: a card read "2026 BMW i4 eDrive40 Gran Coupe (19
 * inch Wheels)", "Sentra (3-mode)", "Elantra w Stop-Start".
 */
const CONFIG_NOTES: Array<{
  pattern: RegExp;
  note: (hit: RegExpExecArray, wording: Wording) => string | null;
}> = [
  // "(19 inch Wheels)", "(22in)", "(20in Cyber wheels)", "(20 inch All-Season Tires)"
  {
    pattern: /\s*\([^)]*?\b(\d{2})\s*(?:-?\s?inch\b|in\b\.?|")\s*(alloy|steel)?[^)]*\)/i,
    note: ([, size, metal], { t }) => {
      if (!metal) return t('{size}-inch wheels', { size });
      return metal.toLowerCase() === 'alloy'
        ? t('{size}-inch alloy wheels', { size })
        : t('{size}-inch steel wheels', { size });
    },
  },
  // "19in. Wheels", "with19 inch wheels", "w/19 inch wheels" (a Lucid read "Air Dream R AWD w/"),
  // "w/21in All-Season Tires"
  {
    pattern:
      /\s*\b(?:with\s?|w\/\s?)?(\d{2})\s*(?:-?\s?inch\b|in\b\.?)\s*(?:alloy\s+|aero-design\s+)?(all-season\s+)?(?:wheels?|tires?)\b/i,
    note: ([, size, allSeason], { t }) =>
      allSeason
        ? t('{size}-inch wheels, all-season tires', { size })
        : t('{size}-inch wheels', { size }),
  },
  // "Taycan 4S Perf Battery Plus 19in All-Season (M+S)"
  {
    pattern: /\s+(\d{2})in all-season(?:\s*\(M\+S\))?/i,
    note: ([, size], { t }) => t('{size}-inch wheels, all-season tires', { size }),
  },
  // The BMW i3's battery: "i3 REX (94 Amp-hour battery)".
  {
    pattern: /\s*\((\d{2,3}) amp-hour battery\)/i,
    note: ([, charge], { t }) => t('{charge} Ah battery', { charge }),
  },
  // Staggered wheels: "Gravity GT w/20F21R wheels (2R)"
  {
    pattern: /\s*\bw\/\s?(\d{2})F(\d{2})R wheels\b/i,
    note: ([, front, rear], { t }) =>
      t('{front}-inch front, {rear}-inch rear wheels', { front, rear }),
  },
  // Its seats, in the same name: "(2R)" is two rows, "(3R)" three.
  {
    pattern: /\s*\(([23])R\)/,
    note: ([, rows], { t }) => (rows === '2' ? t('Two rows of seats') : t('Three rows of seats')),
  },
  { pattern: /\s*\bmud terrain tires\b/i, note: (_hit, { t }) => t('Mud-terrain tires') },
  // Electric pickups name their battery and charger: "Silverado EV 24-mod
  // battery, 19kW 6-mode charger", "OPTIQ ... 11 kW Charger 15 modes".
  {
    pattern: /\s*\b(\d{1,2})-mod battery,?/i,
    note: ([, count], { t }) => t('{count}-module battery', { count }),
  },
  {
    pattern: /\s*\b(\d{1,2})\s?kW\s+(?:\d{1,2}-mode\s+)?charger(?:\s+\d{1,2}\s+modes)?/i,
    note: ([, power], { t }) => t('{power} kW onboard charger', { power }),
  },
  // Tire sizes and brands: "Charger Daytona R/T AWD 255/45R20", "... 325/35ZR20 Rear A/S",
  // "AWD 20in Goodyear", "AWD 18in".
  {
    pattern: /\s*\b(\d{3}\/\d{2}Z?R\d{2})\b(\s+rear)?/i,
    note: ([, size, rear], { t }) =>
      rear
        ? t('{size} rear tires', { size: size.toUpperCase() })
        : t('{size} tires', { size: size.toUpperCase() }),
  },
  // "Taycan Turbo 21in Aero-Design wheel (285/35)"
  { pattern: /\s*\((\d{3}\/\d{2})\)/, note: ([, size], { t }) => t('{size} tires', { size }) },
  {
    pattern: /\s*\b(\d{2})in\s+(goodyear|nexen|michelin|pirelli|bridgestone)\b/i,
    note: ([, size, maker], { t }) =>
      t('{size}-inch wheels, {brand} tires', {
        size,
        brand: maker.charAt(0).toUpperCase() + maker.slice(1).toLowerCase(),
      }),
  },
  {
    pattern: /\s+(\d{2})\s?in(?:ch)?$/i,
    note: ([, size], { t }) => t('{size}-inch wheels', { size }),
  },
  { pattern: /\s+A\/S$/i, note: (_hit, { t }) => t('All-season tires') },
  { pattern: /\s*\(?\b(?:with )?sport mode\b\)?/i, note: (_hit, { t }) => t('Sport mode') },
  // A bare charger rating: "TZ 450e 11kW (20 inch Wheels)". Not kWh, a battery.
  {
    pattern: /\s+(\d{1,2}(?:\.\d)?)\s?kW\b(?!h)/i,
    note: ([, power], { t }) => t('{power} kW onboard charger', { power }),
  },
  // EPA test annotations, and stop-start or driver monitoring every car has.
  { pattern: /\s*\(\d-mode(?: tm| transmission)?\)/i, note: () => null },
  // "Tacoma 2WD 3-mode(Sport/Normal/Eco)", "Tundra 2WD (3 drive mode)", "GV70 AWD (5 Mode)"
  { pattern: /\s*\(?\b\d[\s-]?(?:drive\s)?modes?\b\)?(?:\s?\([a-z/]+\))?/i, note: () => null },
  // "Corolla Hybrid (Sport/Normal/Eco Modes)", "Sentra with Normal/Eco Modes"
  { pattern: /\s*(?:\(|\bwith\s+)(?:sport\/)?normal\/eco modes\)?/i, note: () => null },
  { pattern: /\s+(?:w\/|with)\s*(?:stop-start|start-stop|dms|ss)\b/i, note: () => null },
  { pattern: /\s+(?:non-)?ISG\b/i, note: () => null },
  // The F-150's test set-ups: "F150 2WD FFV BASE PAYLOAD LT TIRE", "F150 5.0L
  // 2WD FFV GVWR>7599 LBS PAYLOAD PACKAGE". The weight class and tires tell
  // set-ups apart; "base payload" is the standard one.
  {
    pattern: /\s+GVWR\s*([<>])=?\s*(\d{4,5})\s*LBS?\b/i,
    note: ([, over, pounds], { t, number }) => {
      const weight = number(Number(pounds));
      return over === '>'
        ? t('GVWR over {weight} lb', { weight })
        : t('GVWR up to {weight} lb', { weight });
    },
  },
  {
    pattern: /\s+(?:BASE\s+)?PAYLOAD(\s+PACKAGE)?(\s+LT(?:\s+TIRES?)?)?\b/i,
    note: ([, kit, tires], { t }) => (tires ? t('LT tires') : kit ? t('Payload package') : null),
  },
  { pattern: /\s+LT\s+TIRES?\b/i, note: (_hit, { t }) => t('LT tires') },
  // Flex fuel, bare or in brackets: "Taurus FWD FFV", "Crown Victoria (FFV)".
  { pattern: /\s*\(?\bFFV\b\)?/i, note: (_hit, { t }) => t('Flex fuel (E85)') },
];

function takeConfigNotes(model: string, wording: Wording): { rest: string; notes: string[] } {
  let rest = model;
  const notes: string[] = [];
  for (const { pattern, note } of CONFIG_NOTES) {
    const hit = pattern.exec(rest);
    if (!hit) continue;
    rest = rest.replace(hit[0], '');
    const text = note(hit, wording);
    if (text && !notes.includes(text)) notes.push(text);
  }
  return { rest: rest.trim(), notes };
}

/** "19-inch wheels", "Mud-terrain tires": what EPA's name says about this configuration. */
export function displayConfigNotes(car: Pick<CarSpecs, 'model'>, wording: Wording): string[] {
  return takeConfigNotes(car.model, wording).notes;
}

/**
 * A body EPA writes in brackets, read as its bare ones are and as the maker
 * names it: "E320 (Wagon)" is the E320 Wagon, "EQS 450 4matic (SUV)" the EQS
 * SUV, "Metris (Passenger Van)" the Metris Passenger Van.
 */
const BRACKETED_BODY =
  /\s*\((wagon|station wagon|sw|suv|coupe|cabriolet|convertible|passenger van|cargo van(?:, lwb)?|[35]-doors?)\)/gi;
const BODY_NAMES: Record<string, string> = {
  wagon: 'Wagon',
  'station wagon': 'Wagon',
  sw: 'Wagon',
  suv: 'SUV',
  coupe: 'Coupe',
  cabriolet: 'Cabriolet',
  convertible: 'Convertible',
  'passenger van': 'Passenger Van',
  'cargo van': 'Cargo Van',
  'cargo van, lwb': 'Cargo Van LWB',
};

function stripEpaModelNoise(model: string): string {
  // The notes themselves are not used here, so their language does not matter.
  const { rest } = takeConfigNotes(model.trim(), ENGLISH);
  // A bracketed body reads as a bare one; "(3-doors)" is a door count like any other.
  const bodyName = (_: string, body: string) =>
    ` ${BODY_NAMES[body.toLowerCase()] ?? body.toLowerCase().replace(/s$/, '')}`;
  let cleaned = rest
    // EPA can leave out the space before a bracket: "Nativa 2WD(Puerto Rico Only)".
    .replace(/(?<=\w)\(/g, ' (')
    .replace(BRACKETED_BODY, bodyName);
  let prev = '';
  while (prev !== cleaned) {
    prev = cleaned;
    cleaned = cleaned.replace(EPA_MODEL_PAREN, '').replace(TECHNICAL_PAREN, '').trim();
  }
  cleaned = cleaned
    .replace(/\s*\(FFV\)/gi, '')
    .replace(EPA_MODEL_SUFFIX, '')
    // EPA's powertrain codes in words: "Camry HEV FF LE" is the Camry Hybrid
    // LE, FF its front engine and drive. A name of its own keeps them ("FF").
    .replace(/(?<=\S\s)HEV\b/g, 'Hybrid')
    .replace(/(?<=\S)\s+FF\b/g, '')
    // A door count inside the name ("Charger 2-Dr Daytona R/T"), EPA's
    // shorthand for the Grand Voyager.
    .replace(/(?<=\S)\s+\d-Dr\b/gi, '')
    .replace(/\bGrand Voy\.(?=\s|\/|$)/g, 'Grand Voyager')
    .trim();
  return cleaned.replace(/\s{2,}/g, ' ');
}

/** Lightweight client mirror of server canonicalizeDisplayModel for common disambiguations. */
function clientCanonicalizeModel(car: ModelCar): string {
  const h = `${car.make} ${car.model} ${car.trim ?? ''}`.toLowerCase();
  const disp = car.engine?.displacement ?? 0;

  if (car.make === 'Volkswagen') {
    if (/sportwagen|sport wagen/.test(h)) return 'Golf SportWagen';
    if (/\balltrack\b/.test(h)) return 'Golf Alltrack';
    if (/e-golf|e golf/.test(h)) return 'e-Golf';
    if (/golf r|\bgolf-r\b/.test(h)) return 'Golf R';
    // As the server's canonicalizeDisplayModel: EPA files the Golf and the GTI
    // under one base model, so every trim slug reads "golf-gti" and only EPA's
    // model name tells them apart. A diesel Golf is a TDI.
    const epaModel = car.model.trim().toLowerCase();
    const lumped = /golf\s*(?:iii\s*)?\/\s*gti/.test(epaModel);
    if (/\bgti\b/.test(epaModel) && !lumped) return 'Golf GTI';
    if (lumped || /^(?:new )?golf$/.test(epaModel))
      return car.engine?.fuelType === 'diesel' ? 'Golf TDI' : 'Golf';
    // The GTI is the 2.0 turbo; the 1.8 and the 2.5 five-cylinder are Golfs.
    if (/golf|gti/.test(epaModel) && /golf-gti/.test(h))
      return disp >= 1.95 && disp <= 2.05 ? 'Golf GTI' : 'Golf';
  }
  if (car.make === 'Honda') {
    if (/civic.*type r|type r.*civic/.test(h)) return 'Civic Type R';
    if (/civic.*si|\bsi\b/.test(h) && /civic/.test(h)) return 'Civic Si';
    if (/civic.*hatch|hatch.*civic/.test(h)) return 'Civic Hatchback';
  }
  // EPA's "F150 Pickup" is the F-150 on the badge, its "RAPTOR" a Raptor.
  if (car.make === 'Ford' && /^f150\b/i.test(car.model.trim())) {
    return car.model
      .trim()
      .replace(/^f150(?:\s+pickup)?/i, 'F-150')
      .replace(/\bRAPTOR\b/, 'Raptor');
  }
  // EPA's 2027 "BOLT" is the Bolt on the badge, as the Bolt EV before it.
  if (car.make === 'Chevrolet' && /^BOLT\b/.test(car.model.trim())) {
    return car.model.trim().replace(/^BOLT\b/, 'Bolt');
  }
  if (car.make === 'Mini' && /\bcooper s\b/.test(h)) return 'Cooper S';
  if (car.make === 'Subaru' && /\bwrx\b|\bsti\b/.test(h)) {
    return car.model.match(/WRX|STI/i)?.[0] ?? car.model;
  }

  // EPA named some 1995-98 Ferraris after the make: "Ferrari 456 GT".
  const model = car.model.trim();
  const maker = `${car.make.toLowerCase()} `;
  return model.toLowerCase().startsWith(maker) ? model.slice(maker.length) : model;
}

/**
 * Canonical human-readable model name — strips EPA technical annotations
 * (e.g. "bZ (energy capacity 200 Ah)" → "bZ") and applies common disambiguation.
 */
export function displayModelLabel(car: ModelCar): string {
  const label = baseModelLabel(car);
  // A trim EPA leaves out of the name ("Mustang" + GT), so a compare column
  // or sibling list can tell a GT from an EcoBoost.
  const variant = car.variant;
  if (!variant || ` ${label.toLowerCase()} `.includes(` ${variant.toLowerCase()} `)) return label;
  return `${label} ${variant}`;
}

/** The model name alone, without a derived trim. */
function baseModelLabel(car: ModelCar): string {
  const base = clientCanonicalizeModel(car);
  const cleaned = stripEpaModelNoise(base);
  return cleaned || base || car.model.trim();
}

/**
 * Drive / door / config tokens that are not part of the shopper-facing model
 * name, EPA's powertrain codes among them: "Camry HEV FF" is a Camry hybrid
 * with front engine and front drive, "Defender 110 MHEV" a mild hybrid. (The
 * Ferrari FF, all one word of a name, keeps it.)
 */
const MODEL_CONFIG_SUFFIX =
  /^(?:\d+-door|\d+dr|\d+wd|awd|fwd|rwd|4x4|4x2|di|automatic|manual|cvt|auto|s\d+|er\d+|sr|pro|platinum|hybrid|phev|hev|mhev|bev|ff|fr|ffv|si|type|trd|xse|xle|le|se|ex|lx|base|payload|lt|\d\.\dl)$/i;

/**
 * Shopper-facing model family — "3 4-Door 2WD" → "3", "Model 3" → "Model 3".
 * Keeps short tokens like Mazda 3 / 6 readable in card titles.
 */
export function displayModelFamilyLabel(car: ModelCar): string {
  const full = baseModelLabel(car);
  // A slash stays in its word: Dodge's R/T, and EPA's names for one car
  // ("Caravan/Grand Caravan", "318i/318is"). The name still stops at a trim
  // inside one: "Camry LE/SE" is a Camry.
  let label = '';
  let first = '';
  let spaced = false;
  name: for (const word of full.split(/[\s_]+/).filter(Boolean)) {
    if (word === '/') {
      spaced = true;
      continue;
    }
    for (const [i, piece] of word.split('/').entries()) {
      if (!piece) continue;
      first ||= piece;
      if (MODEL_CONFIG_SUFFIX.test(piece)) break name;
      label += label ? (spaced ? ' / ' : i === 0 ? ' ' : '/') + piece : piece;
      spaced = false;
    }
  }
  return label || first || full;
}

/**
 * Year + make + family, e.g. "2026 Mazda 3", plus a trim EPA leaves out of the
 * name ("2020 Honda Civic Type R", "2021 Ford Mustang GT"; the server derives
 * it from the engine).
 */
export function displayVehicleTitle(
  car: Pick<CarSpecs, 'year' | 'make' | 'variant'> & ModelCar,
): string {
  const family = displayModelFamilyLabel(car);
  // The family label stops at config words, which include "Type" and "Si";
  // a Type R or Si EPA does name ("Civic Type R", 2017–18) keeps it.
  const trim =
    car.variant ?? displayModelConfigRemainder(car)?.match(/^(type r|si)\b/i)?.[0] ?? undefined;
  const suffix =
    trim && !` ${family.toLowerCase()} `.includes(` ${trim.toLowerCase()} `) ? ` ${trim}` : '';
  return `${car.year} ${car.make} ${family}${suffix}`;
}

/** Config remainder after the family name, e.g. "4-Door 2WD" from "3 4-Door 2WD". */
export function displayModelConfigRemainder(car: ModelCar): string | null {
  const full = baseModelLabel(car);
  const family = displayModelFamilyLabel(car);
  if (full.toLowerCase() === family.toLowerCase()) return null;
  const rest = full
    .slice(family.length)
    .trim()
    .replace(/^[\s/_-]+/, '');
  return rest || null;
}

/** Which van it is: EPA's name says so ("(cargo)"), or its base model does. */
const VAN_KINDS = new Map([
  ['passenger', msg('Passenger')],
  ['cargo', msg('Cargo')],
]);

/** Words in EPA's name a card or page says apart: the drive, the gearbox, the engine size. */
const SAID_APART =
  /^(?:2wd|4wd|awd|fwd|rwd|4x4|4x2|4matic\+?|4motion|quattro|all4|xdrive|manual|automatic|auto|cvt|mt|at|\d{1,2}(?:at|mt|dct)|\d\.\d[lt]?)$/i;
/** The fuel, said apart where it is not gasoline. */
const FUEL_WORDS: Partial<Record<CarSpecs['engine']['fuelType'], RegExp>> = {
  hybrid: /^(?:hybrid|hev|mhev)$/i,
  'plug-in hybrid': /^(?:hybrid|hev|phev|plug-in)$/i,
  electric: /^(?:ev|bev|electric)$/i,
  'natural gas': /^cng$/i,
};
/** A body EPA names that the body label already says. */
const BODY_WORDS: Partial<Record<CarSpecs['bodyStyle'], RegExp>> = {
  truck: /^pickup$/i,
  coupe: /^coupe$/i,
  convertible: /^(?:convertible|cabriolet|cabrio|roadster)$/i,
  wagon: /^(?:wagon|avant|estate)$/i,
  sedan: /^sedan$/i,
  hatchback: /^hatchback$/i,
  van: /^van$/i,
};
/**
 * Bodies whose label says how many doors: a sedan has four, a coupe two. A
 * hatchback comes with three or five, and its count can be all that tells two
 * apart (the 2008 Astra's 2DR and 4DR).
 */
const DOORS_SAID = new Set(['sedan', 'coupe', 'convertible', 'wagon']);

/**
 * The trim or edition EPA wrote into the name after the model, which can be
 * all that tells a year's versions apart: "Limited & XSE" in "RAV4 AWD
 * Limited & XSE", "TrailBoss" in "Silverado K10 4WD TrailBoss", "Passenger"
 * in "Express 1500 2WD Passenger". What the rest of a card says is left out:
 * the drive, the gearbox, the fuel, a body the label names, a trim the title
 * carries (a Civic Si).
 */
export function displayNameTrim(car: NameTrimCar, { t }: Wording): string | null {
  const rest = displayModelConfigRemainder(car);
  if (!rest) return null;
  const titled = (car.variant ?? rest.match(/^(?:type r|si)\b/i)?.[0] ?? '').toLowerCase();
  const fuel = FUEL_WORDS[car.engine?.fuelType];
  const body = car.bodyStyle ? BODY_WORDS[car.bodyStyle] : undefined;
  const keep = (word: string) => !SAID_APART.test(word) && !fuel?.test(word) && !body?.test(word);
  // The title's trim as a whole word: "GT" leaves "GT-Line" be.
  const untitled =
    titled && rest.toLowerCase().startsWith(titled) && /^(?:\s|$)/.test(rest.slice(titled.length))
      ? rest.slice(titled.length)
      : rest;
  const words = untitled
    .replace(/[()]/g, ' ')
    .replace(/\b(\d)\s+door\b/gi, '$1-door')
    .replace(/\bstation\s+wagon\b/gi, 'wagon')
    .split(/\s+/)
    // "AWD/SE": each side of a slash on its own.
    .map((word) => word.split('/').filter(keep).join('/'))
    .filter(Boolean)
    .flatMap((word) => {
      const doors = /^(\d)-?(?:door|dr)$/i.exec(word);
      if (doors) {
        const said = car.bodyStyle && DOORS_SAID.has(car.bodyStyle);
        return said ? [] : [t('{count}-door', { count: doors[1] })];
      }
      if (/^mhev$/i.test(word)) return [t('Mild hybrid')];
      // Mazda's direct-injection engine, the 2012-13 Mazda 3's SKYACTIV.
      if (word === 'DI') return [t('Direct injection')];
      const van = VAN_KINDS.get(word.toLowerCase());
      if (van) return [t(van)];
      // EPA's lower case: "(turbo)".
      return [/^[a-z]+$/.test(word) ? word.charAt(0).toUpperCase() + word.slice(1) : word];
    });
  while (words.length && /^(?:&|\/|-|w\/|with)$/i.test(words[0])) words.shift();
  while (words.length && /^(?:&|\/|-|w\/|with)$/i.test(words[words.length - 1])) words.pop();
  return words.length ? words.join(' ') : null;
}

/**
 * The trim beside a car's name, where there is one to show. A maker's trim
 * name shows as it is. EPA names no trims: a listing's trim is a slug of the
 * base model EPA files it under and its gearbox codes, and those words name
 * the line or a sibling, not this car: every 2010 Golf read "GTI", every
 * 1995 Legacy "Outback", a GLE350 "GLE". Only a van's says what its name may
 * not: that it is the passenger van.
 */
export function displayTrimLabel(
  car: Pick<CarSpecs, 'trim' | 'model'>,
  { t }: Wording,
): string | null {
  const { trim, model } = car;
  if (!trim || trim === 'base') return null;
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(trim)) {
    const cleaned = trim.trim();
    return /^[a-z0-9]+(-[a-z0-9]+)+$/i.test(cleaned) ? null : cleaned;
  }
  const named = new Set(model.toLowerCase().split(/[^a-z0-9]+/));
  const kind = VAN_KINDS.get(trim.split('-').find((w) => VAN_KINDS.has(w) && !named.has(w)) ?? '');
  return kind ? t(kind) : null;
}

/** Valid passenger-car gear counts only — never parse model names like S90. */
function isPlausibleSpeedCount(n: number): boolean {
  return Number.isFinite(n) && n >= 1 && n <= 12;
}

/**
 * Speed count from transmission.speeds or EPA description codes (AV-S6, S8, 6-spd).
 * Never from trim slugs — avoids "S90" → 90-Speed Automatic.
 */
function parseEpaTransmissionSpeeds(
  speeds?: number | null,
  description?: string,
): number | undefined {
  if (speeds != null && isPlausibleSpeedCount(speeds)) return speeds;

  if (!description) return undefined;
  const d = description.trim();

  // "(AV-S7)", "(AM-S7)", and an automated manual without select shift: "(AM7)".
  const avMatch = d.match(/(?:AV|AM)-S(\d+)/i) ?? d.match(/\(AM(\d+)\)/i);
  if (avMatch && isPlausibleSpeedCount(Number(avMatch[1]))) return Number(avMatch[1]);

  const parenS = d.match(/\(S(\d+)\)/i);
  if (parenS && isPlausibleSpeedCount(Number(parenS[1]))) return Number(parenS[1]);

  const spdMatch = d.match(/(\d+)[- ]?spd/i);
  if (spdMatch && isPlausibleSpeedCount(Number(spdMatch[1]))) return Number(spdMatch[1]);

  return undefined;
}

function isCvtDescription(description?: string, type?: TransmissionInfo['type']): boolean {
  if (type === 'cvt') return true;
  if (!description) return false;
  const d = description.toLowerCase();
  if (d.includes('cvt')) return true;
  // EPA's AV and AV-S codes are CVTs ("AV-S7": seven simulated steps).
  if (/\(av(?:-s\d+)?\)/.test(d)) return true;
  if (d.includes('variable') && !/(?:av|am)-s\d+/i.test(description)) return true;
  if (d.includes('variable gear')) return true;
  return false;
}

/** Human-readable transmission — e.g. "6-Speed Automatic", "CVT". */
export function formatTransmissionLabel(
  trans: Pick<TransmissionInfo, 'type' | 'speeds' | 'description'>,
  { t }: Wording,
): string {
  if (isCvtDescription(trans.description, trans.type)) return 'CVT';

  // EPA's "AM" and "AM-S7" codes: a manual gearbox the car shifts itself,
  // mostly with two clutches (PDK, DSG), in older cars with one (a smart).
  const automatedManual =
    trans.type === 'automatic' && /\(AM(?:-S)?\d*\)/i.test(trans.description ?? '');
  const speeds = parseEpaTransmissionSpeeds(trans.speeds, trans.description);
  if (automatedManual) {
    return speeds ? t('{speeds}-Speed Automated Manual', { speeds }) : t('Automated Manual');
  }
  if (trans.type === 'manual') {
    return speeds ? t('{speeds}-Speed Manual', { speeds }) : t('Manual');
  }
  if (trans.type === 'dual-clutch') {
    return speeds ? t('{speeds}-Speed Dual-clutch', { speeds }) : t('Dual-clutch');
  }
  return speeds ? t('{speeds}-Speed Automatic', { speeds }) : t('Automatic');
}

/**
 * The gearbox an EPA code names, by the rules the label above reads it with:
 * "Automatic (AV-S7)" a CVT, "Automatic (AM-S7)" a 7-speed automated manual,
 * "Manual 6-spd" a 6-speed manual. No gear count where the code gives none.
 */
export function gearboxOf(
  trans: Pick<TransmissionInfo, 'type' | 'speeds' | 'description'>,
): GearboxSpec {
  if (isCvtDescription(trans.description, trans.type)) return { type: 'cvt' };
  const type =
    trans.type === 'manual'
      ? 'manual'
      : trans.type === 'dual-clutch' || /\(AM(?:-S)?\d*\)/i.test(trans.description ?? '')
        ? 'automated-manual'
        : 'automatic';
  const speeds = parseEpaTransmissionSpeeds(trans.speeds, trans.description);
  return speeds ? { type, speeds } : { type };
}

/**
 * Line under the model name in lists/cards. Uses trim when readable; otherwise
 * surfaces transmission so same-year/model variants are distinguishable.
 */
export function displayListingSubtitle(car: ListingCar, wording: Wording): string | null {
  const trim = displayTrimLabel(car, wording);
  if (trim) return trim;

  if (car.transmission?.type) {
    return formatTransmissionLabel(car.transmission, wording);
  }

  return null;
}

/**
 * The line under a card or page title: the configuration notes taken out of
 * the name ("19-inch wheels"), the trim the name gives ("Limited & XSE"), then
 * the trim, else the gearbox.
 */
export function displayConfigSubtitle(
  car: ListingCar & NameTrimCar,
  wording: Wording,
): string | null {
  const parts = [
    ...displayConfigNotes(car, wording),
    displayNameTrim(car, wording),
    displayListingSubtitle(car, wording),
  ].filter((part): part is string => !!part);
  return parts.length ? parts.join(' · ') : null;
}
