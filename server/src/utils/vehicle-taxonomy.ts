import type { BodyStyle, CarSpecs } from '../types/car.types.js';

export type VehicleCategory = 'car' | 'suv' | 'truck' | 'van';

export type ShoppingSegment =
  | 'hot-hatch'
  | 'sport-compact'
  | 'sport-sedan'
  | 'muscle'
  | 'sports-car'
  | 'supercar'
  | 'luxury'
  | 'mainstream'
  | 'utility'
  | 'ev'
  | 'truck';

export interface OwnershipProfile {
  label: string;
  tags: string[];
  bestFor: string[];
}

export interface VehicleTaxonomy {
  bodyStyle: BodyStyle;
  vehicleCategory: VehicleCategory;
  shoppingSegment: ShoppingSegment;
  displayModel: string;
  ownershipProfile?: OwnershipProfile;
}

function haystack(car: CarSpecs & { id?: string }): string {
  return `${car.make} ${car.model} ${car.trim ?? ''} ${car.id ?? ''}`.toLowerCase();
}

/**
 * EPA files hatchbacks by size, as "Compact Cars", so they arrive as sedans: a
 * Micra, a Volt and a CT 200h among them. The names here are hatchbacks in
 * Transport Canada's lists and by EPA's own measurements. A model EPA lists
 * once for several bodies (Rio, Accent, Focus) is left as EPA has it, and a
 * liftback sold as a sedan (A7, Model S, Stinger) stays one.
 */
const HATCHBACK_PATTERNS: RegExp[] = [
  /\bgti\b/,
  /\bgolf r\b/,
  /\be-golf\b/,
  /\bhatchback\b/,
  // Not Jaguar's S-Type R or F-Type R.
  /(?<!-)\btype r\b/,
  /\bcivic hatch/i,
  /\bveloster\b/,
  // Kia's Forte5 and Volvo's three-door C30.
  /\bforte ?5\b/,
  /\bvolvo c30\b/,
  /\bi-miev\b/,
  /\bmercedes-benz b(?:-class| ?\d{3}e?)\b/,
  /\bmazdaspeed3\b/,
  /\bfocus st\b/,
  /\bfiesta st\b/,
  /\bveloster n\b/,
  // Small cars EPA files as sedans or station wagons by interior volume.
  /\bspark\b/,
  /\bsonic 5\b/,
  /\b(?:aveo|optra|wave) ?5\b/,
  /\belantra gt\b/,
  /\baccent \(sporty\)/,
  /\bscion (?:xa|xd|im)\b/,
  /\bcorolla im\b/,
  /\bc-max\b/,
  // The car's id is in the haystack too, hyphenated ("ioniq-6"): the
  // exclusions allow for it, or the Ioniq 6, Yaris iA and Mirage G4 sedans
  // read as hatchbacks.
  /\bioniq(?![ -]\d)\b/,
  /\bfocus (rs|electric)\b/,
  /\blancer sportback\b/,
  /\bcaliber\b/,
  /\bmatrix\b/,
  /\bbeetle\b/,
  /\bcooper s\b/,
  /\bmini s\b/,
  /\bgr corolla\b/,
  /\bi20 n\b/,
  /\bleaf\b/,
  /\bbolt ev\b/,
  /\bbolt\b/,
  /\bi3s?\b/,
  // Not the Lexus ES 500e, a sedan. The 500L stands taller than the 500.
  /\bfiat 500(?:e| l)\b/,
  /\bspark ev\b/,
  /\byaris\b(?![ -]ia)/,
  /\bfit\b/,
  /\bsoul\b/,
  // The SX4 hatchback, which EPA filed as a wagon and then a sedan.
  /\bsx4\b(?! (?:sedan|sport))/,
  /\bcube\b/,
  // The Prius Prime is a liftback too.
  /\bprius\b/,
  // The Vibe is the Matrix under another badge.
  /\bpontiac vibe\b/,
  /\bnissan micra\b/,
  /\blexus ct\b/,
  /\bchevrolet volt\b/,
  /\bmalibu maxx\b/,
  /\bvolkswagen (?:rabbit|city golf|r32)\b/,
  /\baudi a3 e-tron\b/,
  /\bmazda (?:2|323|speed ?3)\b/,
  // Suzuki's "SW" is the 1999 Swift; its Reno the Optra 5.
  /\bsuzuki (?:swift|sw|reno)\b/,
  /\bbmw 318ti\b/,
  /\bsaab 900/,
  /\bford aspire\b/,
  /\bcivic hb\b/,
  /\bhonda ev plus\b/,
  /\bkandi k27\b/,
];

const HOT_HATCH_PATTERN =
  /\b(gti|golf r|civic si|(?<!-)type r|focus st|fiesta st|mazdaspeed|speed ?3|r32|veloster n|cooper s|mini.*\bs\b|gr corolla|i20 n|208 gti|clio rs|megane rs|abarth)\b/i;

const SPORT_SEDAN_PATTERN =
  /\b(wrx|sti|si\b|civic si|gli|elantra n|accord sport|camry trd|altima sr|model 3 performance|340i|m340|amg|c63|s4|s5|rs3|giulia)\b/i;

/**
 * Performance trims that make a sedan a sport sedan (a Challenger with the
 * same badge is a coupe, and stays muscle). Badges EPA sometimes puts in the
 * name are read from it; generic words ("GT", "SS") count only as a trim
 * derived from the engine (performance-trims.ts), so an Elantra GT hatchback
 * is not promoted.
 */
const SEDAN_BADGE_IN_NAME = /\b(r\/t|scat pack|hellcat|srt8?)\b/i;
const SEDAN_DERIVED_TRIM = /\b(ss|sho|n line|gt|r\/t|scat pack|hellcat|srt8)\b/i;

/**
 * American pony and muscle cars. With a V8 they are muscle cars; every other
 * two-door is a sports car. By horsepower alone "muscle" held 170 Porsche 911
 * Carreras, the M4, the GT-R, the LC 500 and the Corvette, America's sports car.
 */
const MUSCLE_NAMES =
  /\b(mustang|camaro|challenger|firebird|trans am|gto|monte carlo|shelby|gt ?350|gt ?500|roush|saleen)\b/i;

/** Makes whose two-doors are all sports cars ("Panoz Auto-Development", "RUF Automobile"). */
const SPORTS_CAR_MAKES =
  /^(porsche|lotus|aston martin|polestar|alpine|tvr|morgan|caterham|panoz|qvale|ruf|noble|saleen)\b/i;

/**
 * Sports cars by name, whatever their power: a Miata makes 155 hp and is a
 * sports car, an Accord Coupe makes 278 and is not. By horsepower a smart
 * fortwo was a "sports car" and a 911 Carrera S a "muscle car".
 */
const SPORTS_CAR_NAMES = new RegExp(
  '^(?:' +
    [
      'mazda (?:mx-5|miata|rx-7|rx-8)',
      'toyota (?:mr2|(?:gr )?supra|celica|(?:gr ?)?86)',
      'scion fr-s',
      'subaru (?:brz|svx)',
      'honda (?:s2000|prelude|cr-z|crx|(?:civic )?del sol)',
      'acura (?:integra|rsx)',
      'nissan (?:\\d{3}z|z|gt-r|240sx|300zx)',
      'mitsubishi (?:eclipse|3000 ?gt)',
      'dodge (?:stealth|viper)',
      'srt viper',
      'chevrolet (?:corvette|camaro)',
      'ford (?:mustang|shelby)',
      'dodge challenger',
      'pontiac (?:firebird|solstice|fiero|gto)',
      'saturn sky',
      'chrysler crossfire',
      '(?:plymouth|chrysler) prowler',
      'eagle talon',
      'hyundai genesis coupe',
      'fiat 124 spider',
      'alfa romeo (?:4c|spider|8 ?c)',
      'mercedes-benz (?:amg )?(?:(?:sl|slk|slc)(?: ?\\d+)?|sls|slr|amg gt)',
      'bmw (?:z[348]|i8|1 series m|m coupe|m roadster)',
      'audi tt(?:s| ?rs)?',
      'jaguar (?:f-type|xk[8r]?)',
      'lexus (?:lc|rc ?f|lfa)',
      'infiniti q60s? red sport',
      'cadillac (?:xlr|cts-v|ats-v)',
    ].join('|') +
    ')\\b',
);

/** Coupes of family cars: an Accord or a Solara with two doors. */
const FAMILY_COUPES =
  /^(honda (accord|civic)|nissan (altima|sentra)|toyota (camry|solara|corolla)|chrysler (sebring|200)|dodge (stratus|avenger)|chevrolet (cavalier|cobalt|monte carlo|malibu)|pontiac (sunfire|grand am|grand prix|g6)|oldsmobile (alero|intrigue)|buick|mercury cougar|hyundai (tiburon|elantra)|kia forte)\b/;

/** Makes a shopper means by "luxury": the luxury brands, the marques and the exotics. */
const LUXURY_SEARCH_MAKES = new Set([
  'Aston Martin',
  'Bentley',
  'Bugatti',
  'Ferrari',
  'Koenigsegg',
  'Lamborghini',
  'Lotus',
  'Lucid',
  'Maybach',
  'McLaren Automotive',
  'Mercedes-Maybach',
  'Pagani',
  'Polestar',
  'Rolls-Royce',
  'Tesla',
]);

export function isLuxuryBrand(make: string): boolean {
  return LUXURY_BRAND_MAKES.has(make) || LUXURY_SEARCH_MAKES.has(make);
}

/** Front-drive luxury sedans built for comfort, whatever their V6 makes. */
const COMFORT_LUXURY = /^(lexus es|lincoln (mkz|mks|zephyr)|acura (rl|rlx))\b/i;

/** Makes whose cars are luxury cars, whatever their price today. */
const LUXURY_BRAND_MAKES = new Set([
  'Acura',
  'Alfa Romeo',
  'Audi',
  'BMW',
  'Cadillac',
  'Genesis',
  'Infiniti',
  'Jaguar',
  'Land Rover',
  'Lexus',
  'Lincoln',
  'Maserati',
  'Mercedes-Benz',
  'Porsche',
  'Saab',
  'Volvo',
]);

/**
 * Factory performance badges: Audi S / RS / TT RS, BMW M. These identify a
 * performance car on their own. Relying on a horsepower figure instead let a
 * placeholder rating decide: the 2020-22 Audi S8 was a sport sedan only by
 * virtue of a bogus "999 hp", and dropping that figure made it "mainstream".
 */
const PERFORMANCE_BADGE_PATTERN = /\b(s[3-8]|rs ?[3-7]|tt ?rs|tts|m[2-8])\b/i;

/**
 * Makes whose two-doors are all supercars, and other makes' supercars. By the
 * horsepower rule a Huracán, a 488 or an R8 was a "muscle car".
 */
const SUPERCAR_MAKES = new Set([
  'Ferrari',
  'Lamborghini',
  'McLaren Automotive',
  'Bugatti',
  'Bugatti Rimac',
  'Pagani',
  'Koenigsegg',
  'Spyker',
  'Vector',
]);
const SUPERCAR_NAMES =
  /^(audi r8|acura nsx|ford gt$|porsche (carrera gt|918)|mercedes-benz (slr|sls)|lexus lfa|maserati (mc20|mcpura|gt2 stradale)|aston martin (valkyrie|valhalla))\b/;

/** Marques where every car is a luxury car. */
const LUXURY_MARQUES = new Set(['Rolls-Royce', 'Bentley', 'Maybach', 'Mercedes-Maybach']);

/**
 * Flagship luxury nameplates, by make. These make 250+ hp, so the horsepower
 * rule for sport sedans used to claim them first: a Rolls-Royce Phantom or a
 * Lexus LS was a "Sport Sedan" tagged "Enthusiast", older ones fell to
 * "mainstream" (the luxury rule keys off the estimated value), and the luxury
 * segment held 14 cars in the entire corpus.
 */
const LUXURY_FLAGSHIPS: Record<string, RegExp> = {
  // The CL is the S-Class coupe.
  'Mercedes-Benz': /^(s ?\d{3}|s-class|maybach|cl ?\d{2,3}\b)/i,
  BMW: /^(7\d\d|alpina b7)/i,
  Audi: /^a8\b/i,
  Lexus: /^ls\b/i,
  Jaguar: /^(xj|vanden plas)/i,
  Genesis: /^g90\b/i,
  // The 2009-16 Genesis sedan was the brand before it was one.
  Hyundai: /^(equus|genesis(?! coupe))\b/i,
  Kia: /^k900\b/i,
  Cadillac: /^(ct6|xts|dts|deville)\b/i,
  Lincoln: /^(continental|town car)\b/i,
  Maserati: /^(quattroporte|ghibli)\b/i,
  Volkswagen: /^phaeton\b/i,
};

function isLuxuryFlagship(car: CarSpecs, displayModel: string): boolean {
  if (LUXURY_MARQUES.has(car.make)) return true;
  return LUXURY_FLAGSHIPS[car.make]?.test(displayModel) ?? false;
}

function categoryFromBody(body: BodyStyle): VehicleCategory {
  if (body === 'suv' || body === 'minivan') return 'suv';
  if (body === 'truck') return 'truck';
  if (body === 'van') return 'van';
  return 'car';
}

/** Disambiguate EPA carlines that share "Golf GTI" trim slugs across unrelated configs. */
export function canonicalizeDisplayModel(car: CarSpecs): string {
  const h = haystack(car);
  const disp = car.engine.displacement ?? 0;
  const make = car.make;

  if (make === 'Volkswagen') {
    if (/sportwagen|sport wagen/.test(h)) return 'Golf SportWagen';
    // The SportWagen raised, with all-wheel drive.
    if (/\balltrack\b/.test(h)) return 'Golf Alltrack';
    if (/e-golf|e golf/.test(h)) return 'e-Golf';
    if (/golf r|\bgolf-r\b/.test(h)) return 'Golf R';
    // EPA files the Golf and the GTI under one base model ("Golf/GTI"), so
    // every trim slug reads "golf-gti": only EPA's model name tells them
    // apart. By the slug, Golf TDIs, 2.5-litre Golfs and 1.8T Golfs were GTIs.
    const epaModel = car.model.toLowerCase();
    const lumped = /golf\s*(?:iii\s*)?\/\s*gti/.test(epaModel);
    if (/\bgti\b/.test(epaModel) && !lumped) return 'Golf GTI';
    if (/^(?:new )?golf\b/.test(epaModel) || lumped) return 'Golf';
    // The GTI is the 2.0 turbo; the 1.8 and the 2.5 five-cylinder are Golfs.
    if (/golf|gti/.test(epaModel) && /\bgti\b|golf-gti/.test(h))
      return disp >= 1.95 && disp <= 2.05 ? 'Golf GTI' : 'Golf';
  }

  if (make === 'Honda') {
    if (/civic.*type r|type r.*civic/.test(h)) return 'Civic Type R';
    // "Si" as a word: EPA's "SIL" trim code marks the lean-burn VX and HX and
    // the 2003-05 Civic Hybrid, which read as a 201 hp "Civic Si".
    if (/\bsi\b/.test(h) && /civic/.test(h)) return 'Civic Si';
    if (/civic.*hatch|hatch.*civic/.test(h)) return 'Civic Hatchback';
  }

  if (make === 'Mini' && /\bcooper s\b/.test(h)) return 'Cooper S';
  if (make === 'Subaru' && /\bwrx\b|\bsti\b/.test(h))
    return car.model.match(/WRX|STI/i)?.[0] ?? car.model;

  return stripEpaModelNoise(car.model.trim());
}

const EPA_MODEL_PAREN =
  /\s*\([^)]*(?:energy\s+capacity|(?:\d+\s*)?ah\b|ffv|flex[- ]?fuel|ethanol|gas\s+guzzler|tier\s*\d|bin\s*\d|\d+\s*dr\b)[^)]*\)/gi;

const TECHNICAL_PAREN = /\s*\([^)]*\d+\s*(?:ah|kw|kwh|mi|mpg|cc|hp|lb)[^)]*\)/gi;

function stripEpaModelNoise(model: string): string {
  let cleaned = model.trim();
  let prev = '';
  while (prev !== cleaned) {
    prev = cleaned;
    cleaned = cleaned.replace(EPA_MODEL_PAREN, '').replace(TECHNICAL_PAREN, '').trim();
  }
  return (
    cleaned
      .replace(/\s*\(FFV\)/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim() || model.trim()
  );
}

export function inferBodyStyle(car: CarSpecs, displayModel?: string): BodyStyle {
  const h = haystack(car);
  const model = (displayModel ?? car.model).toLowerCase();
  // EPA's name without the trim and id, slugs that repeat the base name without
  // its suffix ("yaris-manual-6-spd" for a Yaris iA): by them a sedan read as
  // the hatchback.
  const name = `${car.make} ${car.model}`.toLowerCase();
  const isMini = car.make.toLowerCase() === 'mini';

  if (/sportwagen|sport wagen|\balltrack\b/.test(h)) return 'wagon';
  // EPA's "Countryman Coupe" is the Paceman, a two-door crossover.
  if (isMini && /countryman|paceman/.test(model)) return 'suv';
  // BMW's Gran Coupes and Mercedes' "4-Door Coupe" have four doors, as does
  // the AMG GT 43, 53 and 63 without "(coupe)", which EPA filed as a wagon. The
  // Celestiq is a sedan too.
  if (/\bgran coupe\b|\b(?:4|four)-?(?:door|dr) coupe\b/.test(h)) return 'sedan';
  if (/^mercedes-benz amg gt \d\d\b(?!.*(?:coupe|roadster|convertible))/.test(name)) {
    return 'sedan';
  }
  if (/\bsedan\b/.test(name) || /^cadillac celestiq\b/.test(name)) return 'sedan';
  if (MINIVAN_NAMES.test(name)) return 'minivan';
  // Every Impreza five-door since 2008 is a hatchback, whatever EPA calls it:
  // "Impreza Wagon", "Impreza Sport", and from 2024, when the sedan went, plain
  // "Impreza", which "awd wagon" listed first.
  if (
    car.bodyStyle === 'wagon' &&
    car.make === 'Subaru' &&
    /^impreza\b/.test(model) &&
    car.year >= 2008
  ) {
    return 'hatchback';
  }
  // An SUV by name, whatever class EPA used that year: a 2015-19 Q3 was a
  // "Compact Car", a 2023 GV60 a "Large Car", a 2025 GLC 43 Coupe a coupe.
  if (CROSSOVER_NAMES.test(`${car.make} ${model}`.toLowerCase())) return 'suv';
  // A GLE Coupe, a Cayenne Coupe, an Evoque Convertible or a soft-top Tracker
  // is an SUV with a car's name. The PT Cruiser is a car EPA files as a truck.
  const suvNamedLikeACar = car.bodyStyle === 'suv' && !/\bpt cruiser\b/.test(h);
  if (!suvNamedLikeACar) {
    if (OPEN_TOP_WORDS.test(h) || /^porsche .*\bcab\b/.test(name)) return 'convertible';
    if (/\bcoupe\b/.test(h) && !/sport utility|suv/.test(h)) return 'coupe';
  }
  const inYears = BODY_IN_YEARS.find(
    ([names, from, to]) => car.year >= from && car.year <= to && names.test(name),
  );
  if (inYears) return inYears[3];
  if (WAGON_NAMES.test(name)) return 'wagon';
  if (PICKUP_NAMES.test(h)) return 'truck';
  if (/sport utility|\bsuv\b|\brav4\b|\bcrv\b|\bxt\d\b|\bexplorer\b|\btahoe\b/.test(h))
    return 'suv';
  if (/minivan|\bsienna\b|\bodyssey\b|\bcarnival\b/.test(h)) return 'minivan';
  if (/\bvan\b|\btransit\b|\bsprinter\b|\bpromaster\b/.test(h)) return 'van';
  // "Wagon" in a name makes a car a wagon, not a van, minivan or SUV EPA filed
  // as one (Club Wagon, Windstar Wagon, Land Cruiser Wagon, and the older
  // "Outback Wagon", which split the Outback line between two body styles).
  // "Touring" is a trim name (Accord Touring, Pilot Touring, 911 GT3 Touring);
  // together these turned 261 listings into wagons.
  const epaUtility = ['suv', 'truck', 'van', 'minivan'].includes(car.bodyStyle);
  if (!epaUtility && /station wagon|\bwagon\b|\bavant\b|\bestate\b/.test(h)) return 'wagon';

  // MINI builds no sedans: the Clubman is an estate, the Countryman and
  // Paceman crossovers, the rest hatchbacks ("Hardtop 2 door", "3-doors").
  // EPA's size classes split one Countryman between "sedan" and "hatchback".
  if (isMini && !epaUtility) return /clubman|clubvan/.test(model) ? 'wagon' : 'hatchback';

  // EPA's 2019 "Yaris" is two cars: Toyota's hatchback, with four automatic
  // gears or five manual, and the sedan Mazda built (the Yaris iA), with six.
  if (name === 'toyota yaris' && car.year === 2019 && /-(?:6-spd|s6)$/.test(car.trim ?? '')) {
    return 'sedan';
  }
  // Never over an SUV, pickup or van class: a Model Y or Kona Electric is not a hatchback.
  if (!epaUtility && HATCHBACK_PATTERNS.some((re) => re.test(name) || re.test(model)))
    return 'hatchback';
  // "5-Door" names a hatchback whichever size class EPA used (Impreza 5-Door).
  if (car.bodyStyle === 'wagon' && HATCH_DOORS.test(model)) return 'hatchback';

  // Golf without qualifier is a hatchback (not sedan).
  if (car.make === 'Volkswagen' && /^golf$/i.test(model)) return 'hatchback';

  // Roadsters in EPA's two-seater class arrive as coupes: every Boxster,
  // MX-5, S2000, Z4 and SL.
  if (car.bodyStyle === 'coupe' && CONVERTIBLE_NAMES.test(name)) return 'convertible';
  // EPA files cars by interior volume, so these arrive as "sedan".
  if (car.bodyStyle === 'sedan') {
    if (HATCH_DOORS.test(name)) return 'hatchback';
    if (CONVERTIBLE_NAMES.test(name)) return 'convertible';
    if (COUPE_NAMES.test(name) || TWO_DOOR_CAR.test(name)) return 'coupe';
    // EPA's minicompact and two-seater classes are two-door cars bar a few
    // city cars: 304 Porsche 911s, every Evora and DB11 read as sedans.
    if (/^(minicompact|two seaters)/i.test(car.epa?.vClass ?? '')) {
      return CITY_HATCH.test(name) ? 'hatchback' : 'coupe';
    }
  }

  return car.bodyStyle;
}

/**
 * Two-door cars with no "coupe" in their EPA name. They read as sedans, so the
 * coupe filter missed the Mustang, Camaro and Challenger (about 800 listings)
 * and valuation priced a Mustang with a subcompact's anchor and curve.
 */
const COUPE_NAMES = new RegExp(
  [
    'mustang(?!\\s*mach-?e)',
    'camaro',
    'challenger',
    'brz',
    'gr 86',
    'fr-s',
    'toyota 86',
    'toyota supra',
    'celica',
    'prelude',
    'q60',
    'rc (?:200t|300|350|f)',
    'eclipse(?!\\s*cross)',
    'forte koup',
    'scion tc',
    '300zx',
    '3000 ?gt',
    'stealth',
    'rx-8',
    '240sx',
    'talon',
    'probe',
    'mercury cougar',
    'tiburon',
    'monte carlo',
    'lexus sc',
    'rsx',
    'firebird',
    'thunderbird',
    'paseo',
    'saturn sc',
    'clk\\d+',
    'audi tts?',
    // Before 2025 the A5 and S5 were coupes; the four-door said "Sportback".
    'audi (?:a5|s5|rs ?5)(?! sportback| cabriolet)',
    'bmw i8',
    'cadillac elr',
    // Grand tourers and halo cars filed by size class.
    'nissan gt-r',
    'bmw m2',
    'jaguar xk[8r]?',
    'lexus lc',
    'lotus evora',
    'maserati granturismo',
    'mercedes-benz (?:amg )?cl ?\\d+',
    'bentley continental (?:gt|r|t|sc|supersports)',
    'rolls-royce (?:wraith|spectre)',
    'ferrari (?:456|612|ff|gtc4lusso|roma)',
    'aston martin (?:db-?7|db9|db11|db12|dbs|v12 vanquish|vanquish|virage)',
    // BMW's two-doors before "Coupe" was in EPA's name: the 330Ci, 328is, 850CSi.
    'bmw \\d{3}(?:ci|cxi|csi|is)',
    'bmw (?:128i|135i|active e|m[46])',
    'camry solara',
    'cadillac eldorado',
    'buick riviera',
    'lincoln mark viii',
    'hyundai scoupe',
    'subaru svx',
    'mazda mx-[36]',
    'acura \\d\\.\\dcl',
    'chevrolet beretta',
    'escort zx2',
    'civic hx',
    'pontiac gto',
    'volvo c70',
    'infiniti q60s',
    'rolls-royce continental [rt]',
    'ferrari amalfi',
    'saleen performance s281',
  ]
    .map((name) => `\\b${name}\\b`)
    .join('|'),
);
/**
 * Crossovers EPA files as station wagons or cars by size class: every CR-V
 * FWD, HR-V, Juke, Murano, Niro, Mach-E, GLA, Cullinan and X1 read as a
 * wagon or sedan. Its "Tracker Van" and "Pathfinder Van" are the same SUVs
 * with a hard top or no back seat, and the Purosangue was once "F175".
 */
const CROSSOVER_NAMES =
  /^(honda (cr-v|hr-v)|nissan (juke|rogue|murano|kicks|ariya|x-trail|pathfinder)|kia (niro|seltos|ev6)|ford (mustang mach-e|ecosport)|mercedes-benz (?:amg |maybach )?gl[abceks]? ?\d|rolls-royce cullinan|chevrolet (trax|trailblazer|tracker)|geo tracker|pontiac sunrunner|buick (encore|envista)|acura adx|infiniti (?:qx\d0|ex\d\d)|mazda (?:cx-\d+|mx-30)|mitsubishi eclipse sportback|bmw x[1-7]\b|toyota (c-hr|venza)|subaru crosstrek|suzuki x-90|jeep (compass|renegade)|hyundai (kona|venue|ioniq [59]\b)|lincoln (mkc|corsair)|lexus (ux|nx|rx) |audi (?:rs ?|s)?q\d|genesis (?:electrified )?gv\d\d|porsche (?:cayenne|macan)|volvo xc(?:40|60|90)|land rover |lamborghini urus|bentley bentayga|aston martin dbx|maserati (?:levante|grecale)|alfa romeo (?:stelvio|tonale)|jaguar [efi]-pace|lotus eletre|ferrari (?:purosangue|f175))/;

/**
 * Pickups by name, with those EPA filed as SUVs: the Avalanche, Escalade EXT,
 * Explorer Sport Trac, Baja and Santa Cruz carry a bed.
 */
const PICKUP_NAMES =
  /pickup|\bf-150\b|\bsilverado\b|\bram 1500\b|\btundra\b|\btitan\b|\bavalanche\b|\bescalade ext\b|\bsport trac\b|\bsubaru baja\b|\bsanta cruz\b/;

/**
 * Wagons EPA files as SUVs or sedans: Dodge's Magnum, the PT Cruiser and HHR
 * (built on cars, weighed as trucks), the raised Volvos and the first allroad,
 * the X-Type estate and Porsche's Sport and Cross Turismo ("ST").
 */
const WAGON_NAMES =
  /^(?:dodge magnum|chrysler pt cruiser|chevrolet hhr|volvo v[69]0 (?:cc|cross country)|audi allroad)\b|^jaguar x-type sport ?brake\b|^porsche (?:panamera|taycan)\b.*(?:turismo|(?<!\/)\bst)\b/;

/** Minivans EPA files as vans or station wagons. The Oasis is a Honda Odyssey. */
const MINIVAN_NAMES = /^(?:mazda 5$|isuzu oasis\b|toyota previa\b|ford aerostar wagon\b)/;

/** A name's own words for a car with no fixed roof. */
const OPEN_TOP_WORDS =
  /\b(?:convertible|cabrio(?:let)?|roadster|spider|spyder|speedster|volante|drophead|landaulet|aperta)\b/;

/**
 * Names that mean one body in some model years only: a nameplate that changed
 * its body, or one that EPA's size class says nothing about. The body words in
 * a name come first (a "Sebring Convertible" is one).
 */
const BODY_IN_YEARS: ReadonlyArray<
  readonly [name: RegExp, from: number, to: number, body: BodyStyle]
> = [
  // The first A3 sold here came as a five-door only.
  [/^audi a3\b/, 2006, 2013, 'hatchback'],
  // From 2025 the A5 and S5 are the A4's successor, a four-door liftback; the
  // coupe ended with 2024.
  [/^audi (?:a5|s5|rs ?5)\b/, 2025, Infinity, 'sedan'],
  // The open car, renamed Azure when the Continental R coupe took over the name.
  [/^(?:bentley|rolls-royce) continental(?: \(?turbo\)?)?$/, 1995, 1995, 'convertible'],
  [/^bentley brooklands$/, 2008, 2011, 'coupe'],
  [/^bmw (?:228i|m235i)\b/, 2014, 2016, 'coupe'],
  // Not 1997 and 1998, when EPA's "M3" was the four-door too.
  [/^bmw m3$/, 1995, 1996, 'coupe'],
  [/^bmw m3$/, 1999, 2006, 'coupe'],
  // The four-doors of these years are "Sebring 4 Door" and "Stratus 4 Door".
  [/^chrysler sebring$/, 1995, 2005, 'coupe'],
  [/^dodge stratus$/, 2001, 2005, 'coupe'],
  [/^dodge avenger$/, 1995, 2000, 'coupe'],
  // The four-door came for 2026.
  [/^dodge charger daytona\b/, 2024, 2025, 'coupe'],
  // A two-seat convertible whose hardtop comes off; the 1990s cars are coupes.
  [/^ford thunderbird$/, 2002, 2005, 'convertible'],
  // The first two Insights were hatchbacks; the 2019-22 car is a sedan.
  [/^honda insight\b/, 2000, 2014, 'hatchback'],
  // Only the Sports Coupe had this engine before the 2004 sedan.
  [/^mercedes-benz c230 kompressor$/, 2002, 2003, 'coupe'],
  // For 2002 the Lancer replaced the Mirage sedan and the coupe stayed.
  [/^mitsubishi mirage$/, 2002, 2002, 'coupe'],
  [/^mitsubishi mirage$/, 2014, Infinity, 'hatchback'],
  // The third Leaf is a small SUV.
  [/^nissan leaf\b/, 2026, Infinity, 'suv'],
  [/^saab 9-3\b/, 1999, 2002, 'hatchback'],
  // The third MR2 was a roadster.
  [/^toyota mr2$/, 2000, 2005, 'convertible'],
];

/** Convertibles EPA files as sedans, with no "convertible" in the name. */
const CONVERTIBLE_NAMES =
  /\b((?:bentley|rolls-royce) azure|bentley continental gtc|rolls-royce (?:dawn|corniche)|maserati grancabrio|ferrari (?:california|portofino|(?:812|296) gts|812 competizione a|296 speciale a|f60 america|monza sp\d)|porsche (?:718 )?boxster|(?:amg )?sl ?\d+|slk ?\d*|slc ?\d*|\d{3}ic|mazda mx-5|miata|honda s2000|bmw z[348]|pontiac solstice|saturn sky|volkswagen eos|cadillac xlr|(?:plymouth|chrysler) prowler|lexus (?:sc (?:300\/sc )?430|is \d{3} c)|volvo c70 fwd|buick cascada|aston martin db ar1|bugatti mistral|mclaren automotive elva|morgan plus eight|qvale detomaso mangusta)\b/;
/** City cars in EPA's minicompact class: three-door hatchbacks, not coupes. */
const CITY_HATCH = /\b(fiat 500|mini|scion iq|smart|fortwo)/;
const TWO_DOOR_CAR = /\b2[ -]?dr\b|\b2[ -]door\b/;
/** "Civic 5Dr", "Mazda 3 5-Door", "G3 (3-Door)": the odd door is a hatch. */
const HATCH_DOORS = /\b[35][ -]?dr\b|\b[35][ -]door\b/;

export function classifyShoppingSegment(
  car: CarSpecs,
  displayModel: string,
  bodyStyle: BodyStyle,
): ShoppingSegment {
  // The derived trim counts: many listings have no horsepower on file, so the
  // horsepower rule below cannot tell a Charger R/T or an Impreza STI apart.
  const h = `${displayModel} ${car.variant ?? ''} ${car.make}`.toLowerCase();
  const ft = car.engine.fuelType;
  const hp = car.engine.horsepower ?? 0;
  const disp = car.engine.displacement ?? 0;

  if (ft === 'electric' || ft === 'hydrogen') return 'ev';
  if (bodyStyle === 'truck') return 'truck';
  if (bodyStyle === 'suv' || bodyStyle === 'van' || bodyStyle === 'minivan') return 'utility';
  if (
    (bodyStyle === 'coupe' || bodyStyle === 'convertible') &&
    (SUPERCAR_MAKES.has(car.make) || SUPERCAR_NAMES.test(`${car.make} ${car.model}`.toLowerCase()))
  ) {
    return 'supercar';
  }

  const twoDoor = bodyStyle === 'coupe' || bodyStyle === 'convertible';
  const luxuryMake = LUXURY_BRAND_MAKES.has(car.make);
  // By power alone a sporty hatchback is a small, everyday make's car: an A3, a
  // B 250, a Saab 9000 and a Malibu Maxx make 200 hp too.
  const smallHatch =
    bodyStyle === 'hatchback' && !luxuryMake && !/^large/i.test(car.epa?.vClass ?? '');
  // A four-door hybrid's rating is its system output, not a sporting engine:
  // 188 hp made a C-Max a sport compact, 194 a Prius one, 200 a Civic Hybrid
  // hatch a hot hatch and 377 an RLX Sport Hybrid a sport sedan. Badges, a
  // turbo and a luxury make's sporting lines (a Panamera E-Hybrid) still count.
  const hybrid = ft === 'hybrid' || ft === 'plug-in hybrid';
  const powerHp = hybrid && !twoDoor ? 0 : hp;
  // A hot-hatch badge on a sedan (Civic Si, Mazdaspeed6) makes a sport sedan,
  // and on a coupe a sport compact.
  if (
    (!twoDoor && bodyStyle !== 'sedan' && HOT_HATCH_PATTERN.test(h)) ||
    (smallHatch && powerHp >= 200 && disp >= 1.8)
  )
    return 'hot-hatch';
  // Performance badges first (an S63 AMG or an Audi S8 is a sport sedan), then
  // flagships (a Phantom is not), then the horsepower rule for everything else.
  // Coupes and convertibles fall through to their own split below.
  if (
    (!twoDoor && SPORT_SEDAN_PATTERN.test(h)) ||
    ((bodyStyle === 'sedan' || bodyStyle === 'wagon') && PERFORMANCE_BADGE_PATTERN.test(h))
  )
    return 'sport-sedan';
  if (
    (bodyStyle === 'sedan' || bodyStyle === 'hatchback') &&
    (SEDAN_BADGE_IN_NAME.test(displayModel) || SEDAN_DERIVED_TRIM.test(car.variant ?? ''))
  ) {
    return 'sport-sedan';
  }
  if (isLuxuryFlagship(car, displayModel)) return 'luxury';
  // A V6 Camry, Accord, Impala or Charger makes 250-305 hp and is a family
  // sedan: 490 of them were "sport sedans". Output per litre, a turbo or a lot
  // of power tells a WRX, a Stinger or a Fusion Sport apart.
  const forced =
    car.engine.aspiration === 'turbocharged' || car.engine.aspiration === 'supercharged';
  const sporty = forced || powerHp >= 330 || (disp > 0 && powerHp / disp >= 95);
  // An IS 350, a G37 or a CTS is a sport sedan with a big V6; an ES is not.
  const luxurySport = luxuryMake && !COMFORT_LUXURY.test(`${car.make} ${displayModel}`);
  if (bodyStyle === 'sedan' && hp >= 250 && disp >= 2 && (sporty || luxurySport))
    return 'sport-sedan';
  if (twoDoor) {
    const name = `${car.make} ${displayModel}`.toLowerCase();
    if ((hp >= 400 || disp >= 4.5) && MUSCLE_NAMES.test(name)) return 'muscle';
    if (
      SPORTS_CAR_MAKES.test(car.make) ||
      SPORTS_CAR_NAMES.test(name) ||
      PERFORMANCE_BADGE_PATTERN.test(h) ||
      /\bamg\b/.test(h)
    )
      return 'sports-car';
    if (
      HOT_HATCH_PATTERN.test(h) ||
      SPORT_SEDAN_PATTERN.test(h) ||
      /\b(ss|srt-?4|type[- ]s|se-r|spec v)\b/.test(h)
    )
      return 'sport-compact';
    // A 430i, an E350 or an RC 350 coupe is a luxury car with two doors.
    if (luxuryMake) return 'luxury';
    if (hp >= 300) return 'sports-car';
    if (hp >= 180 && !FAMILY_COUPES.test(name)) return 'sport-compact';
    return 'mainstream';
  }
  // A C300, an A4 or an ES is a luxury car at any price. The rule used to key
  // off the estimated value, so older ones read "mainstream".
  if (luxuryMake) return 'luxury';
  // Most compact hatchbacks now make 150-190 hp (a Corolla 169, a Civic 180, a
  // Mazda3 191), and the 150 hp line this replaced made a Soul, a Golf and an
  // Impreza sport compacts. The Veloster Turbo, Elantra GT Sport and Forte5 SX
  // make 201.
  if (smallHatch && powerHp >= 195) return 'sport-compact';

  return 'mainstream';
}

function ownershipProfileFor(
  segment: ShoppingSegment,
  displayModel: string,
): OwnershipProfile | undefined {
  if (
    segment === 'hot-hatch' ||
    (segment === 'sport-compact' && /gti|si|type r|st\b|n\b/i.test(displayModel))
  ) {
    return {
      label: 'Sport Compact',
      tags: ['Daily Driver', 'Enthusiast Favorite'],
      bestFor: ['Fun commuting', 'Manual enthusiasts', 'Affordable performance'],
    };
  }
  if (segment === 'sport-sedan') {
    return {
      label: 'Sport Sedan',
      tags: ['All-weather capable', 'Enthusiast'],
      bestFor: ['Year-round performance', 'Back-seat practicality', 'Weekend drives'],
    };
  }
  if (segment === 'supercar') {
    return {
      label: 'Supercar',
      tags: ['Exotic', 'Performance'],
      bestFor: ['Weekend drives', 'Track days', 'Collector appeal'],
    };
  }
  if (segment === 'sports-car' || segment === 'muscle') {
    return {
      label: segment === 'muscle' ? 'Muscle Car' : 'Sports Car',
      tags: ['Weekend warrior', 'Performance'],
      bestFor: ['Open-road driving', 'Track days', 'Collector appeal'],
    };
  }
  return undefined;
}

/**
 * The segment of a car whose body style is settled: classified with the body
 * it has rather than one inferred again, which for a car already normalized
 * can differ (a 2013 Impreza five-door, a hatchback made from EPA's "wagon",
 * read as a wagon again).
 */
export function resolveShoppingSegment(
  car: CarSpecs,
): Pick<VehicleTaxonomy, 'shoppingSegment' | 'ownershipProfile'> {
  const displayModel = canonicalizeDisplayModel(car);
  const shoppingSegment = classifyShoppingSegment(car, displayModel, car.bodyStyle);
  return { shoppingSegment, ownershipProfile: ownershipProfileFor(shoppingSegment, displayModel) };
}

export function resolveVehicleTaxonomy(car: CarSpecs): VehicleTaxonomy {
  const displayModel = canonicalizeDisplayModel(car);
  const bodyStyle = inferBodyStyle(car, displayModel);
  const vehicleCategory = categoryFromBody(bodyStyle);
  const shoppingSegment = classifyShoppingSegment(car, displayModel, bodyStyle);
  const ownershipProfile = ownershipProfileFor(shoppingSegment, displayModel);

  return { bodyStyle, vehicleCategory, shoppingSegment, displayModel, ownershipProfile };
}

/** Segment affinity for cross-shopping — higher = closer competitor. */
export function segmentAffinity(a: ShoppingSegment, b: ShoppingSegment): number {
  if (a === b) return 1;
  const related: Record<ShoppingSegment, ShoppingSegment[]> = {
    'hot-hatch': ['sport-compact', 'sport-sedan'],
    'sport-compact': ['hot-hatch', 'mainstream'],
    'sport-sedan': ['hot-hatch', 'sport-compact', 'luxury'],
    muscle: ['sports-car', 'supercar', 'luxury'],
    'sports-car': ['muscle', 'supercar', 'luxury'],
    supercar: ['sports-car', 'muscle', 'luxury'],
    luxury: ['sport-sedan', 'sports-car'],
    mainstream: ['sport-compact'],
    utility: ['truck'],
    ev: ['mainstream'],
    truck: ['utility'],
  };
  return related[a]?.includes(b) ? 0.55 : 0;
}
