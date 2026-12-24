/**
 * Model generations, by chassis code, nickname and number, in North American
 * model years. EPA files years, not generations, so "e46 m3", "c8 corvette",
 * "mk7 gti" and "fk8 type r" found nothing, and "c7 corvette" a 2026 C8.
 * The labels are in English; the app says them in French too
 * (client/src/utils/generationLabel.ts).
 */
import { ordinal } from '../shared/theft.js';
import { ENGLISH } from '../shared/wording.js';

/**
 * The newest model year this list was checked against. A later car may be a
 * new generation, so its page names none until the list says which it is; the
 * EPA refresh says when that year has come (scripts/update-model-years.ts).
 */
export const GENERATIONS_THROUGH = 2027;

/** Where a generation still on sale ends: nowhere yet. */
const ON_SALE = Infinity;

interface Generation {
  /** The generation's number as the maker counts it ("2nd gen Tacoma"). */
  gen?: number;
  years: [number, number];
  /** Chassis codes and nicknames, as typed ("e46", "mk7", "new edge"). */
  codes?: string[];
  /** What to search when the code stands alone, when it is narrower than the line ("fk8"). */
  insert?: string;
  /** For the results page, when narrower than the line ("Honda Civic Type R"). */
  name?: string;
  /** A nickname for part of a generation ("new edge", "bugeye"), not a generation. */
  nickname?: boolean;
}

/**
 * Cars that the years alone would put in the wrong generation, told by the
 * name and engine EPA lists them with ("tahoe 1500 4wd 5.7l"): the old truck
 * sold on beside the new one (Ram's 1500 Classic), the body that changed a
 * year late (the C-Class coupe), and the old and the new of a year both share.
 */
interface Apart {
  /** Left out for the rest of the cars of a year two generations share. */
  words?: RegExp;
  years: [number, number];
  /** The code of one of the line's generations, or one with years of its own. */
  on: string | Generation;
}

interface Line {
  /** For the results page: "BMW 3 Series". */
  name: string;
  /** The makes that build it, for placing a car in a generation. */
  makes: string[];
  /** Where EPA's model names differ from how shoppers type them (EPA's "3 4-Door" is a Mazda3). */
  carWords?: RegExp;
  /** The words that name this line in a query. */
  words: RegExp;
  /** Trims that name it only beside a code: "wk2 srt" is a Grand Cherokee SRT. */
  trims?: RegExp;
  /** What to search when a code stands alone ("e46" is a BMW 3 Series). */
  insert: string;
  generations: Generation[];
  apart?: Apart[];
  /** Two-letter codes are read alone only for lines whose codes are known by themselves (Wrangler's JK). */
  shortCodesAlone?: boolean;
}

const g = (gen: number | undefined, from: number, to: number, ...codes: string[]): Generation => ({
  ...(gen != null ? { gen } : {}),
  years: [from, to],
  ...(codes.length ? { codes } : {}),
});

/**
 * One of BMW's M cars, which have years of their own, and later codes too
 * ("f80", the M3 of 2015–2018). BMW counts their generations apart, so none is
 * numbered.
 */
const mCar = (car: string, from: number, to: number, ...codes: string[]): Apart => ({
  words: new RegExp(`\\b${car}\\b`, 'i'),
  years: [from, to],
  on: {
    ...g(undefined, from, to, ...codes),
    name: `BMW ${car}`,
    insert: `bmw ${car.toLowerCase()}`,
  },
});

const LINES: Line[] = [
  {
    name: 'BMW 3 Series',
    makes: ['BMW'],
    words: /\b(?:3[- ]?series|activehybrid 3|m3|m?3\d\d(?:[a-z]{1,3})?)\b/,
    insert: 'bmw 3 series',
    generations: [
      g(3, 1992, 1999, 'e36'),
      g(4, 1999, 2006, 'e46'),
      g(5, 2006, 2013, 'e90', 'e91', 'e92', 'e93'),
      g(6, 2012, 2019, 'f30', 'f31', 'f34'),
      g(7, 2019, 2026, 'g20', 'g21'),
      g(8, 2027, ON_SALE, 'g50'),
    ],
    apart: [
      mCar('M3', 1995, 1999, 'e36'),
      mCar('M3', 2001, 2006, 'e46'),
      mCar('M3', 2008, 2013, 'e90'),
      mCar('M3', 2015, 2018, 'f80'),
      mCar('M3', 2021, ON_SALE, 'g80'),
      // The sedan changes first; the other bodies follow a year or two later.
      { words: /\bconvertible\b|\d(?:is|ti)\b/, years: [1999, 1999], on: 'e36' },
      { years: [1999, 1999], on: 'e46' },
      { words: /\dci\b/, years: [2006, 2006], on: 'e46' },
      { years: [2006, 2006], on: 'e90' },
      { words: /\b(?:coupe|convertible|wagon)\b/, years: [2012, 2013], on: 'e90' },
      { years: [2012, 2013], on: 'f30' },
      { words: /\b(?:wagon|gran turismo)\b/, years: [2019, 2019], on: 'f30' },
      { years: [2019, 2019], on: 'g20' },
    ],
  },
  {
    name: 'BMW 4 Series',
    makes: ['BMW'],
    words: /\b(?:4[- ]?series|m4|m?4\d\d(?:[a-z]{1,2})?)\b/,
    insert: 'bmw 4 series',
    generations: [g(1, 2014, 2020, 'f32', 'f33', 'f36'), g(2, 2021, ON_SALE, 'g22', 'g23', 'g26')],
    apart: [mCar('M4', 2015, 2020, 'f82', 'f83'), mCar('M4', 2021, ON_SALE, 'g82', 'g83')],
  },
  {
    name: 'BMW 5 Series',
    makes: ['BMW'],
    words: /\b(?:5[- ]?series|activehybrid 5|m5|m?5\d\d(?:[a-z]{1,2})?)\b/,
    insert: 'bmw 5 series',
    generations: [
      g(3, 1989, 1995, 'e34'),
      g(4, 1997, 2003, 'e39'),
      g(5, 2004, 2010, 'e60', 'e61'),
      g(6, 2011, 2016, 'f10', 'f11', 'f07'),
      g(7, 2017, 2023, 'g30', 'g31'),
      g(8, 2024, ON_SALE, 'g60', 'g61'),
    ],
    apart: [
      mCar('M5', 2000, 2003, 'e39'),
      mCar('M5', 2006, 2010, 'e60'),
      mCar('M5', 2013, 2016, 'f10'),
      mCar('M5', 2018, 2023, 'f90'),
      mCar('M5', 2025, ON_SALE, 'g90', 'g99'),
      // The Gran Turismo came a year before the sedan of its generation, and left a year after.
      { words: /\bgt\b|\bgran turismo\b/, years: [2010, 2017], on: g(6, 2010, 2017, 'f07') },
    ],
  },
  {
    name: 'BMW M2',
    makes: ['BMW'],
    words: /\bm2\b/,
    insert: 'bmw m2',
    generations: [g(1, 2016, 2021, 'f87'), g(2, 2023, ON_SALE, 'g87')],
  },
  {
    name: 'BMW Z4',
    makes: ['BMW'],
    words: /\bz4\b/,
    insert: 'bmw z4',
    generations: [g(1, 2003, 2008, 'e85', 'e86'), g(2, 2009, 2016, 'e89'), g(3, 2019, 2026, 'g29')],
  },
  {
    name: 'BMW X5',
    makes: ['BMW'],
    words: /\bx5\b/,
    insert: 'bmw x5',
    generations: [
      g(1, 1999, 2006, 'e53'),
      g(2, 2007, 2013, 'e70'),
      g(3, 2014, 2018, 'f15'),
      g(4, 2019, 2026, 'g05'),
      g(5, 2027, ON_SALE, 'g65'),
    ],
    apart: [
      mCar('X5 M', 2010, 2013, 'e70'),
      mCar('X5 M', 2015, 2018, 'f85'),
      mCar('X5 M', 2020, 2026, 'f95'),
    ],
  },
  {
    name: 'BMW X3',
    makes: ['BMW'],
    words: /\bx3\b/,
    insert: 'bmw x3',
    generations: [
      g(1, 2004, 2010, 'e83'),
      g(2, 2011, 2017, 'f25'),
      g(3, 2018, 2024, 'g01'),
      g(4, 2025, ON_SALE, 'g45'),
    ],
    apart: [mCar('X3 M', 2020, 2024, 'f97')],
  },
  {
    name: 'Mercedes-Benz C-Class',
    makes: ['Mercedes-Benz'],
    words: /\b(?:c[- ]?class|c ?\d{2,3}e?|amg c ?\d{2})\b/,
    insert: 'mercedes c class',
    generations: [
      g(undefined, 1994, 2000, 'w202'),
      g(undefined, 2001, 2007, 'w203'),
      g(undefined, 2008, 2014, 'w204'),
      g(undefined, 2015, 2021, 'w205'),
      g(undefined, 2022, ON_SALE, 'w206'),
    ],
    // The coupe and convertible changed after the sedan, and never came as a W206.
    apart: [
      { words: /\bcoupe\b/, years: [2015, 2015], on: g(undefined, 2008, 2015, 'w204') },
      {
        words: /\b(?:coupe|convertible)\b/,
        years: [2022, 2023],
        on: g(undefined, 2015, 2023, 'w205'),
      },
    ],
  },
  {
    name: 'Mercedes-Benz E-Class',
    makes: ['Mercedes-Benz'],
    words: /\b(?:e[- ]?class|e ?\d{2,3}e?|amg e ?\d{2})\b/,
    insert: 'mercedes e class',
    generations: [
      g(undefined, 1986, 1995, 'w124'),
      g(undefined, 1996, 2002, 'w210'),
      g(undefined, 2003, 2009, 'w211'),
      g(undefined, 2010, 2016, 'w212'),
      g(undefined, 2017, 2023, 'w213'),
      g(undefined, 2024, ON_SALE, 'w214'),
    ],
    // The wagon, then the coupe and convertible, changed a year after the sedan.
    apart: [
      { words: /\bwagon\b/, years: [2003, 2003], on: g(undefined, 1996, 2003, 'w210') },
      {
        words: /\b(?:coupe|convertible)\b/,
        years: [2017, 2017],
        on: g(undefined, 2010, 2017, 'w212'),
      },
    ],
  },
  {
    name: 'Mercedes-Benz S-Class',
    makes: ['Mercedes-Benz'],
    // Beside its make, "S63 AMG" is no Volvo; the plug-in was the "S550e".
    carWords: /\bs(?:[- ]?class| ?\d{2,3}e?)\b/,
    words: /\b(?:s[- ]?class|s ?\d{3}|amg s ?\d{2})\b/,
    insert: 'mercedes s class',
    generations: [
      g(undefined, 1992, 1999, 'w140'),
      g(undefined, 2000, 2006, 'w220'),
      g(undefined, 2007, 2013, 'w221'),
      g(undefined, 2014, 2020, 'w222'),
      g(undefined, 2021, ON_SALE, 'w223'),
    ],
    apart: [
      {
        words: /\b(?:coupe|convertible)\b/,
        years: [2021, 2021],
        on: g(undefined, 2014, 2021, 'w222'),
      },
    ],
  },
  {
    name: 'Porsche 911',
    makes: ['Porsche'],
    // EPA named the 911 Turbo just "Turbo" for a time.
    carWords: /\b(?:911|carrera(?! gt\b)|gt[23]|targa)\b|^turbo\b/,
    words: /\b(?:911|carrera(?! gt\b)|gt3|gt2|targa)\b/,
    trims: /\b(?:turbo|gts|speedster|4s)\b/,
    insert: 'porsche 911',
    generations: [
      g(undefined, 1995, 1998, '993'),
      g(undefined, 1999, 2005, '996'),
      g(undefined, 2005, 2012, '997'),
      g(undefined, 2012, 2019, '991'),
      g(undefined, 2020, ON_SALE, '992'),
    ],
    // The Carrera changes first. A plain 2005 Carrera is not told: EPA lists one for both.
    apart: [
      { words: /\b(?:turbo|gt[23]|targa|carrera 4)\b/, years: [2005, 2005], on: '996' },
      { words: /\bcarrera 2 s\b/, years: [2005, 2005], on: '997' },
      { words: /^new\b/, years: [2012, 2012], on: '991' },
      { words: /^911\b/, years: [2012, 2012], on: '997' },
    ],
  },
  {
    name: 'Porsche Boxster/Cayman',
    makes: ['Porsche'],
    words: /\b(?:boxster|cayman|718)\b/,
    insert: 'porsche boxster',
    generations: [
      g(1, 1997, 2004, '986'),
      g(2, 2005, 2012, '987'),
      g(3, 2013, 2016, '981'),
      g(4, 2017, 2025, '982'),
    ],
  },
  {
    name: 'Chevrolet Corvette',
    makes: ['Chevrolet'],
    words: /\b(?:corvette|vette)\b/,
    trims: /\b(?:z06|zr1|zr1x|z51|grand sport|stingray|e-ray)\b/,
    insert: 'chevrolet corvette',
    generations: [
      g(4, 1984, 1996, 'c4'),
      g(5, 1997, 2004, 'c5'),
      g(6, 2005, 2013, 'c6'),
      g(7, 2014, 2019, 'c7'),
      g(8, 2020, ON_SALE, 'c8'),
    ],
  },
  {
    name: 'Chevrolet Camaro',
    makes: ['Chevrolet'],
    words: /\bcamaro\b/,
    trims: /\b(?:ss|zl1|z28|z\/28)\b/,
    insert: 'chevrolet camaro',
    generations: [g(4, 1993, 2002), g(5, 2010, 2015), g(6, 2016, 2024)],
  },
  {
    name: 'Chevrolet Silverado and GMC Sierra',
    makes: ['Chevrolet', 'GMC'],
    words: /\b(?:silverado|sierra)\b(?! ev)/,
    insert: 'chevrolet silverado',
    generations: [
      g(undefined, 1988, 1998, 'gmt400'),
      g(1, 1999, 2006, 'gmt800'),
      g(2, 2007, 2013, 'gmt900'),
      g(3, 2014, 2018, 'k2xx'),
      g(4, 2019, 2026, 't1xx'),
      g(5, 2027, ON_SALE),
    ],
    // The old truck sold on for a year: 2007's Classic, 2019's Silverado LD and Sierra Limited.
    apart: [
      { words: /\bclassic\b/, years: [2007, 2007], on: g(1, 1999, 2007, 'gmt800') },
      { words: /\b(?:ld|ltd)\b/, years: [2019, 2019], on: g(3, 2014, 2019, 'k2xx') },
    ],
  },
  {
    name: 'GM full-size SUVs',
    makes: ['Chevrolet', 'GMC'],
    words: /\b(?:tahoe|suburban|yukon|avalanche)\b/,
    insert: 'chevrolet tahoe',
    generations: [
      g(undefined, 1992, 2000, 'gmt400'),
      g(undefined, 2000, 2006, 'gmt800'),
      g(undefined, 2007, 2014, 'gmt900'),
      g(undefined, 2015, 2020, 'k2xx'),
      g(undefined, 2021, ON_SALE, 't1xx'),
    ],
    // Some Tahoes and Yukons of 2000 were still the old truck, with its 5.7 L V8.
    apart: [
      { words: /^(?:tahoe|yukon) 1500 .*\b5\.7l$/, years: [2000, 2000], on: 'gmt400' },
      { years: [2000, 2000], on: 'gmt800' },
    ],
  },
  {
    name: 'Cadillac Escalade',
    makes: ['Cadillac'],
    words: /\bescalade\b(?! iq)/,
    insert: 'cadillac escalade',
    generations: [
      g(1, 1999, 2000, 'gmt400'),
      g(2, 2002, 2006, 'gmt800'),
      g(3, 2007, 2014, 'gmt900'),
      g(4, 2015, 2020, 'k2xx'),
      g(5, 2021, ON_SALE, 't1xx'),
    ],
  },
  {
    name: 'Ford Mustang',
    makes: ['Ford'],
    // The Mach 1 is a Mustang; the Mach-E only has its name.
    words: /\bmustang\b(?! mach[- ]?e\b)/,
    trims: /\b(?:gt|gt350|gt500|ecoboost|mach 1|bullitt|shelby|cobra)\b/,
    insert: 'ford mustang',
    generations: [
      g(4, 1994, 2004, 'sn95'),
      { ...g(undefined, 1999, 2004, 'new edge'), nickname: true },
      g(5, 2005, 2014, 's197'),
      g(6, 2015, 2023, 's550'),
      g(7, 2024, ON_SALE, 's650'),
    ],
  },
  {
    name: 'Ford F-150',
    makes: ['Ford'],
    words: /\bf[- ]?150\b/,
    insert: 'ford f150',
    generations: [
      g(9, 1992, 1996),
      g(10, 1997, 2004, 'pn96'),
      g(11, 2004, 2008, 'p221'),
      g(12, 2009, 2014, 'p415'),
      g(13, 2015, 2020, 'p552'),
      g(14, 2021, ON_SALE, 'p702'),
    ],
    // The old truck stayed for 2004 as the Heritage, the only one with the V6 or natural gas.
    apart: [{ words: /\bcng\b|\bdual-fuel\b|\b4\.2l$/, years: [2004, 2004], on: 'pn96' }],
  },
  {
    name: 'Ford Explorer',
    makes: ['Ford'],
    words: /\bexplorer\b(?! sport)/,
    insert: 'ford explorer',
    generations: [
      g(2, 1995, 2001),
      g(3, 2002, 2005),
      g(4, 2006, 2010),
      g(5, 2011, 2019),
      g(6, 2020, ON_SALE),
    ],
  },
  {
    name: 'Ford Focus',
    makes: ['Ford'],
    words: /\bfocus\b/,
    insert: 'ford focus',
    generations: [g(1, 2000, 2007, 'mk1'), g(2, 2008, 2011, 'mk2'), g(3, 2012, 2018, 'mk3')],
  },
  {
    name: 'Ford Bronco',
    makes: ['Ford'],
    words: /\bbronco\b(?! sport)/,
    insert: 'ford bronco',
    generations: [g(5, 1992, 1996), g(6, 2021, ON_SALE)],
  },
  {
    // Before the Camry, whose years it does not follow.
    name: 'Toyota Camry Solara',
    makes: ['Toyota'],
    words: /\bsolara\b/,
    insert: 'toyota camry solara',
    generations: [g(1, 1999, 2003), g(2, 2004, 2008)],
  },
  {
    name: 'Toyota Camry',
    makes: ['Toyota'],
    words: /\bcamry\b/,
    insert: 'toyota camry',
    generations: [
      g(3, 1992, 1996, 'xv10'),
      g(4, 1997, 2001, 'xv20'),
      g(5, 2002, 2006, 'xv30'),
      g(6, 2007, 2011, 'xv40'),
      g(7, 2012, 2017, 'xv50'),
      g(8, 2018, 2024, 'xv70'),
      g(9, 2025, ON_SALE, 'xv80'),
    ],
  },
  {
    name: 'Toyota Corolla',
    makes: ['Toyota'],
    words: /\bcorolla\b(?! cross)/,
    insert: 'toyota corolla',
    generations: [
      g(7, 1993, 1997, 'e100'),
      g(8, 1998, 2002, 'e110'),
      g(9, 2003, 2008, 'e120', 'e130'),
      g(10, 2009, 2013, 'e140'),
      g(11, 2014, 2019, 'e170'),
      g(12, 2020, ON_SALE, 'e210'),
    ],
    // The hatchback changed a year before the sedan; the iM was Europe's hatchback.
    apart: [
      { words: /\bhatchback\b/, years: [2019, 2019], on: g(12, 2019, ON_SALE, 'e210') },
      { words: /\bim\b/, years: [2017, 2018], on: g(11, 2017, 2018, 'e180') },
    ],
  },
  {
    name: 'Toyota RAV4',
    makes: ['Toyota'],
    words: /\brav ?4\b/,
    insert: 'toyota rav4',
    generations: [
      g(1, 1996, 2000, 'xa10'),
      g(2, 2001, 2005, 'xa20'),
      g(3, 2006, 2012, 'xa30'),
      g(4, 2013, 2018, 'xa40'),
      g(5, 2019, 2025, 'xa50'),
      g(6, 2026, ON_SALE, 'xa60'),
    ],
    // Each electric one was built on the RAV4 before.
    apart: [
      { words: /\bev\b/, years: [2001, 2003], on: g(1, 1996, 2003, 'xa10') },
      { words: /\bev\b/, years: [2013, 2014], on: g(3, 2006, 2014, 'xa30') },
    ],
  },
  {
    name: 'Toyota Tacoma',
    makes: ['Toyota'],
    words: /\btacoma\b/,
    insert: 'toyota tacoma',
    generations: [g(1, 1995, 2004), g(2, 2005, 2015), g(3, 2016, 2023), g(4, 2024, ON_SALE)],
  },
  {
    name: 'Toyota Tundra',
    makes: ['Toyota'],
    words: /\btundra\b/,
    insert: 'toyota tundra',
    generations: [g(1, 2000, 2006), g(2, 2007, 2021), g(3, 2022, ON_SALE)],
  },
  {
    name: 'Toyota 4Runner',
    makes: ['Toyota'],
    words: /\b4 ?runner\b/,
    insert: 'toyota 4runner',
    generations: [
      g(2, 1990, 1995),
      g(3, 1996, 2002),
      g(4, 2003, 2009),
      g(5, 2010, 2024),
      g(6, 2025, ON_SALE),
    ],
  },
  {
    name: 'Toyota Highlander',
    makes: ['Toyota'],
    // The Grand Highlander is a model of its own.
    words: /\b(?<!grand )highlander\b/,
    insert: 'toyota highlander',
    generations: [
      g(1, 2001, 2007),
      g(2, 2008, 2013),
      g(3, 2014, 2019),
      g(4, 2020, 2026),
      g(5, 2027, ON_SALE),
    ],
  },
  {
    name: 'Toyota Prius',
    makes: ['Toyota'],
    // The Prius c and v are cars of their own, and never changed with it.
    carWords: /\bprius\b(?! [cv]\b)/,
    words: /\bprius\b/,
    insert: 'toyota prius',
    generations: [
      g(1, 2001, 2003),
      g(2, 2004, 2009),
      g(3, 2010, 2015),
      g(4, 2016, 2022),
      g(5, 2023, ON_SALE),
    ],
  },
  {
    name: 'Toyota Sienna',
    makes: ['Toyota'],
    words: /\bsienna\b/,
    insert: 'toyota sienna',
    generations: [g(1, 1998, 2003), g(2, 2004, 2010), g(3, 2011, 2020), g(4, 2021, ON_SALE)],
  },
  {
    name: 'Toyota Supra',
    makes: ['Toyota'],
    words: /\bsupra\b/,
    insert: 'toyota supra',
    generations: [g(4, 1993, 1998, 'a80', 'mk4', 'mkiv'), g(5, 2020, 2026, 'a90', 'mk5', 'mkv')],
  },
  {
    name: 'Honda Civic',
    makes: ['Honda'],
    words: /\bcivic\b/,
    trims: /\b(?:si|type[- ]r)\b/,
    insert: 'honda civic',
    generations: [
      g(5, 1992, 1995, 'eg'),
      g(6, 1996, 2000, 'ek'),
      g(7, 2001, 2005, 'es', 'em2'),
      { years: [2002, 2005], codes: ['ep3'], insert: 'honda civic si', name: 'Honda Civic Si' },
      g(8, 2006, 2011, 'fa', 'fg'),
      {
        years: [2006, 2011],
        codes: ['fa5', 'fg2'],
        insert: 'honda civic si',
        name: 'Honda Civic Si',
      },
      g(9, 2012, 2015, 'fb', 'fg3'),
      {
        years: [2012, 2015],
        codes: ['fb6', 'fg4'],
        insert: 'honda civic si',
        name: 'Honda Civic Si',
      },
      g(10, 2016, 2021, 'fc', 'fk'),
      {
        years: [2017, 2021],
        codes: ['fk8'],
        insert: 'honda civic type r',
        name: 'Honda Civic Type R',
      },
      {
        years: [2017, 2020],
        codes: ['fc1', 'fc3'],
        insert: 'honda civic si',
        name: 'Honda Civic Si',
      },
      g(11, 2022, ON_SALE, 'fe', 'fl'),
      {
        years: [2023, ON_SALE],
        codes: ['fl5'],
        insert: 'honda civic type r',
        name: 'Honda Civic Type R',
      },
      { years: [2022, ON_SALE], codes: ['fe1'], insert: 'honda civic si', name: 'Honda Civic Si' },
    ],
  },
  {
    name: 'Honda Accord',
    makes: ['Honda'],
    words: /\baccord\b/,
    insert: 'honda accord',
    generations: [
      g(5, 1994, 1997),
      g(6, 1998, 2002),
      g(7, 2003, 2007),
      g(8, 2008, 2012),
      g(9, 2013, 2017),
      g(10, 2018, 2022),
      g(11, 2023, ON_SALE),
    ],
  },
  {
    name: 'Honda CR-V',
    makes: ['Honda'],
    words: /\bcr-?v\b/,
    insert: 'honda cr-v',
    generations: [
      g(1, 1997, 2001),
      g(2, 2002, 2006),
      g(3, 2007, 2011),
      g(4, 2012, 2016),
      g(5, 2017, 2022),
      g(6, 2023, ON_SALE),
    ],
  },
  {
    name: 'Honda S2000',
    makes: ['Honda'],
    words: /\bs2000\b/,
    insert: 'honda s2000',
    generations: [g(undefined, 2000, 2003, 'ap1'), g(undefined, 2004, 2009, 'ap2')],
  },
  {
    name: 'Honda Pilot',
    makes: ['Honda'],
    words: /\bpilot\b/,
    insert: 'honda pilot',
    generations: [g(1, 2003, 2008), g(2, 2009, 2015), g(3, 2016, 2022), g(4, 2023, ON_SALE)],
  },
  {
    name: 'Honda Odyssey',
    makes: ['Honda'],
    words: /\bodyssey\b/,
    insert: 'honda odyssey',
    generations: [
      g(1, 1995, 1998),
      g(2, 1999, 2004),
      g(3, 2005, 2010),
      g(4, 2011, 2017),
      g(5, 2018, ON_SALE),
    ],
  },
  {
    name: 'Nissan Z',
    makes: ['Nissan'],
    carWords: /^(?:(?:350|370) ?)?z\b/,
    words: /\b(?:350 ?z|370 ?z|nissan z)\b/,
    insert: 'nissan z',
    generations: [
      { years: [2003, 2009], codes: ['z33'], insert: 'nissan 350z' },
      { years: [2009, 2021], codes: ['z34'], insert: 'nissan 370z' },
      { years: [2023, ON_SALE], codes: ['rz34'], insert: 'nissan z' },
    ],
    // The last 350Z was the roadster, beside the first 370Z.
    apart: [
      { words: /^350/, years: [2009, 2009], on: 'z33' },
      { years: [2009, 2009], on: 'z34' },
    ],
  },
  {
    name: 'Nissan GT-R',
    makes: ['Nissan'],
    words: /\bgt-?r\b/,
    insert: 'nissan gt-r',
    generations: [g(undefined, 2009, 2024, 'r35')],
  },
  {
    name: 'Mazda MX-5',
    makes: ['Mazda'],
    words: /\b(?:miata|mx-?5)\b/,
    insert: 'mazda mx-5',
    generations: [
      g(1, 1990, 1997, 'na'),
      g(2, 1999, 2005, 'nb'),
      g(3, 2006, 2015, 'nc'),
      g(4, 2016, ON_SALE, 'nd'),
    ],
  },
  {
    name: 'Mazda3',
    makes: ['Mazda'],
    carWords: /^(?:mazda ?)?3\b/,
    words: /\bmazda ?3\b/,
    insert: 'mazda 3',
    generations: [
      g(1, 2004, 2009, 'bk'),
      g(2, 2010, 2013, 'bl'),
      g(3, 2014, 2018, 'bm', 'bn'),
      g(4, 2019, ON_SALE, 'bp'),
    ],
  },
  {
    name: 'Mazda RX-7',
    makes: ['Mazda'],
    words: /\brx-?7\b/,
    insert: 'mazda rx-7',
    generations: [g(3, 1993, 1995, 'fd')],
  },
  {
    name: 'Subaru Impreza/WRX',
    makes: ['Subaru'],
    // The plain Impreza has a line of its own below: from 2008 they part.
    carWords: /\b(?:wrx|sti)\b/,
    words: /\b(?:wrx|sti|impreza)\b/,
    insert: 'subaru wrx',
    generations: [
      g(undefined, 1993, 2001, 'gc'),
      g(undefined, 2002, 2007, 'gd', 'gg'),
      { ...g(undefined, 2002, 2003, 'bugeye'), nickname: true },
      { ...g(undefined, 2004, 2005, 'blobeye'), nickname: true },
      { ...g(undefined, 2006, 2007, 'hawkeye'), nickname: true },
      g(undefined, 2008, 2014, 'gr', 'gv', 'gh'),
      g(undefined, 2015, 2021, 'va'),
      g(undefined, 2022, ON_SALE, 'vb'),
    ],
  },
  {
    name: 'Subaru Impreza',
    makes: ['Subaru'],
    words: /\bimpreza\b/,
    insert: 'subaru impreza',
    generations: [
      g(undefined, 1993, 2001, 'gc'),
      g(undefined, 2002, 2007, 'gd', 'gg'),
      g(undefined, 2008, 2011, 'ge', 'gh'),
      g(undefined, 2012, 2016, 'gj', 'gp'),
      g(undefined, 2017, 2023, 'gk', 'gt'),
      g(undefined, 2024, ON_SALE, 'gu'),
    ],
  },
  {
    name: 'Subaru BRZ and Toyota 86',
    makes: ['Subaru', 'Toyota', 'Scion'],
    words: /\b(?:brz|gr ?86|fr-?s|86)\b/,
    insert: 'subaru brz',
    generations: [g(1, 2013, 2020, 'zc6', 'zn6'), g(2, 2022, ON_SALE, 'zd8', 'zn8')],
  },
  {
    name: 'Volkswagen Golf',
    makes: ['Volkswagen'],
    words: /\b(?:golf|gti|rabbit)\b/,
    insert: 'volkswagen golf',
    generations: [
      g(3, 1993, 1999, 'mk3', 'mkiii'),
      g(4, 1999, 2006, 'mk4', 'mkiv'),
      g(5, 2006, 2009, 'mk5', 'mkv'),
      g(6, 2010, 2014, 'mk6', 'mkvi'),
      g(7, 2015, 2021, 'mk7', 'mkvii', 'mk7.5'),
      g(8, 2022, ON_SALE, 'mk8', 'mkviii'),
    ],
    apart: [
      // Canada kept the Mk4 on sale beside the new Golf, at a lower price.
      { words: /\bcity\b/, years: [2007, 2010], on: g(4, 1999, 2010, 'mk4') },
      // The new one was the Rabbit, and the GTI with the 2.0 turbo.
      { words: /\brabbit\b|\bgti 2l$/, years: [2006, 2006], on: 'mk5' },
      { words: /\bgolf\b/, years: [2006, 2006], on: 'mk4' },
    ],
  },
  {
    name: 'Volkswagen Jetta',
    makes: ['Volkswagen'],
    words: /\b(?:jetta|gli)\b/,
    insert: 'volkswagen jetta',
    generations: [
      g(3, 1993, 1999, 'mk3'),
      g(4, 1999, 2005, 'mk4'),
      g(5, 2005, 2010, 'mk5'),
      g(6, 2011, 2018, 'mk6'),
      g(7, 2019, ON_SALE, 'mk7'),
    ],
    apart: [
      { words: /\bcity\b/, years: [2007, 2009], on: g(4, 1999, 2009, 'mk4') },
      // EPA lists a "New Jetta" beside the Jetta.
      { words: /^jetta\b/, years: [1999, 1999], on: 'mk3' },
      { years: [1999, 1999], on: 'mk4' },
      // The five-cylinder came with the new one; the diesel sedan was sold as both.
      { words: /\b2\.5l$/, years: [2005, 2005], on: 'mk5' },
      { words: /\bwagon\b|\b(?:1\.8|2)l$/, years: [2005, 2005], on: 'mk4' },
    ],
  },
  {
    name: 'Jeep Wrangler',
    makes: ['Jeep'],
    words: /\bwrangler\b/,
    trims: /\b(?:rubicon|sahara|unlimited|392|4xe)\b/,
    insert: 'jeep wrangler',
    shortCodesAlone: true,
    generations: [
      g(undefined, 1987, 1995, 'yj'),
      g(undefined, 1997, 2006, 'tj'),
      g(undefined, 2007, 2018, 'jk'),
      g(undefined, 2018, ON_SALE, 'jl'),
    ],
    // EPA lists a "New Wrangler" beside the Wrangler.
    apart: [
      { words: /^wrangler\b/, years: [2018, 2018], on: 'jk' },
      { years: [2018, 2018], on: 'jl' },
    ],
  },
  {
    name: 'Jeep Grand Cherokee',
    makes: ['Jeep'],
    words: /\bgrand cherokee\b/,
    trims: /\b(?:srt8?|trackhawk|overland|summit|laredo|trailhawk)\b/,
    insert: 'jeep grand cherokee',
    generations: [
      g(1, 1993, 1998, 'zj'),
      g(2, 1999, 2004, 'wj'),
      g(3, 2005, 2010, 'wk'),
      g(4, 2011, 2021, 'wk2'),
      g(5, 2022, ON_SALE, 'wl'),
    ],
    // The three-row L came first, and the old one stayed a year beside the new, as the WK.
    apart: [
      { words: /\bcherokee l\b/, years: [2021, 2021], on: g(5, 2021, ON_SALE, 'wl') },
      { words: /\bwk\b/, years: [2022, 2022], on: g(4, 2011, 2022, 'wk2') },
    ],
  },
  {
    name: 'Jeep Cherokee',
    makes: ['Jeep'],
    words: /\b(?<!grand )cherokee\b/,
    insert: 'jeep cherokee',
    generations: [g(undefined, 1984, 2001, 'xj'), g(undefined, 2014, 2023, 'kl')],
  },
  {
    name: 'Ram 1500',
    makes: ['Ram', 'Dodge'],
    carWords: /^(?:ram )?1500\b/,
    words: /\bram(?: 1500)?\b/,
    insert: 'ram 1500',
    generations: [
      g(2, 1994, 2001),
      g(3, 2002, 2008),
      g(4, 2009, 2018, 'ds'),
      g(5, 2019, ON_SALE, 'dt'),
    ],
    // The old truck, sold beside the new one for six years.
    apart: [{ words: /\bclassic\b/, years: [2019, 2024], on: g(4, 2009, 2024, 'ds') }],
  },
  {
    name: 'Dodge Charger',
    makes: ['Dodge'],
    words: /\bcharger\b/,
    insert: 'dodge charger',
    generations: [g(6, 2006, 2010, 'lx'), g(7, 2011, 2023, 'ld'), g(8, 2024, ON_SALE)],
  },
  {
    name: 'Audi A4 and S4',
    makes: ['Audi'],
    // The A6 allroad is an A6; an allroad by itself was one too, until 2005.
    carWords: /\b(?:a4|s4|rs ?4)\b|^allroad\b/,
    words: /\b(?:a4|s4|rs ?4|allroad)\b/,
    insert: 'audi a4',
    generations: [
      g(undefined, 1996, 2001, 'b5'),
      g(undefined, 2002, 2005, 'b6'),
      g(undefined, 2005, 2009, 'b7'),
      g(undefined, 2009, 2016, 'b8', 'b8.5'),
      g(undefined, 2017, 2025, 'b9', 'b9.5'),
    ],
    apart: [
      { words: /^allroad\b/, years: [2001, 2005], on: g(undefined, 2001, 2005, 'c5') },
      // The cabriolet changed two years after the sedan, and stayed a year after it.
      { words: /\bcabriolet\b/, years: [2005, 2006], on: g(undefined, 2002, 2006, 'b6') },
      // Told by the engine, but for the S4, whose V8 both had.
      { words: /^a4\b.*\b(?:1\.8|3)l$/, years: [2005, 2005], on: 'b6' },
      { words: /^a4\b/, years: [2005, 2005], on: 'b7' },
      { words: /\bcabriolet\b/, years: [2009, 2009], on: 'b7' },
      { years: [2009, 2009], on: 'b8' },
    ],
  },
  {
    name: 'Audi A5 and S5',
    makes: ['Audi'],
    words: /\b(?:a5|s5|rs ?5)\b/,
    insert: 'audi a5',
    generations: [
      g(1, 2008, 2017, 'b8', 'b8.5'),
      g(2, 2018, 2025, 'b9', 'b9.5'),
      g(3, 2025, ON_SALE, 'b10'),
    ],
    apart: [
      { words: /\bsportback\b/, years: [2025, 2025], on: 'b9' },
      { years: [2025, 2025], on: 'b10' },
    ],
  },
  {
    name: 'Audi TT',
    makes: ['Audi'],
    words: /\btts?\b/,
    insert: 'audi tt',
    generations: [g(1, 2000, 2006, '8n'), g(2, 2008, 2015, '8j'), g(3, 2016, 2023, '8s')],
  },
  {
    name: 'Lexus IS',
    makes: ['Lexus'],
    words: /\bis ?\d{3}|\bis[- ]?f\b/,
    insert: 'lexus is',
    generations: [g(1, 2001, 2005, 'xe10'), g(2, 2006, 2013, 'xe20'), g(3, 2014, ON_SALE, 'xe30')],
    // The IS F and the convertible never moved to the new sedan.
    apart: [
      { words: /\bis ?f\b|\bis ?\d{3} ?c\b/, years: [2014, 2015], on: g(2, 2006, 2015, 'xe20') },
    ],
  },
];

const ORDINALS: Record<string, number> = {
  first: 1,
  second: 2,
  third: 3,
  fourth: 4,
  fifth: 5,
  sixth: 6,
  seventh: 7,
  eighth: 8,
  ninth: 9,
  tenth: 10,
  eleventh: 11,
  twelfth: 12,
};

/** "gen 2", "2nd gen", "second generation", "gen2". */
const ORDINAL_PHRASE =
  /\b(?:gen(?:eration)?[- ]?(\d{1,2})|(\d{1,2})(?:st|nd|rd|th)[- ]?gen(?:eration)?|(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth)[- ]gen(?:eration)?)\b/;

export interface GenerationRead {
  /** The query with the generation words taken out, and the line named when a code stood alone. */
  text: string;
  /** The words read ("e46", "2nd gen"), which ranking leaves out. */
  words: string[];
  /** Open at the end for a generation still on sale. */
  year: { min: number; max?: number };
  /** For the results page: "E46 BMW 3 Series, 1999–2006". */
  label: string;
}

/** Codes that mean something else alone: E85 is also ethanol fuel. */
const NEVER_ALONE = new Set(['e85']);

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** "1999–2006"; the current generation runs on: "2020 on", not to the last year on file. */
function yearsOf({ years: [from, to] }: Generation): string {
  return to === ON_SALE ? `${from} on` : `${from}–${to}`;
}

const yearRange = ({ years: [min, max] }: Generation) => (max === ON_SALE ? { min } : { min, max });

function describe(line: Line, generation: Generation, said: string): string {
  return `${said} ${generation.name ?? line.name}, ${yearsOf(generation)}`;
}

/**
 * The generation a query names, if any. A code is read alone only when it is
 * not itself a model's name ("s550" is a Mercedes, "g80" a Genesis) and the
 * rest of the query names no other vehicle ("mercedes e53" is not an X5).
 */
export function readGeneration(
  raw: string,
  namesAVehicle: (words: string) => boolean = () => false,
): GenerationRead | null {
  const text = ` ${raw.toLowerCase().replace(/\s+/g, ' ').trim()} `;

  const numbered = ORDINAL_PHRASE.exec(text);
  if (numbered) {
    const n = Number(numbered[1] ?? numbered[2]) || ORDINALS[numbered[3]];
    const rest = text.replace(numbered[0], ' ');
    for (const line of LINES) {
      if (!line.words.test(rest)) continue;
      const generation = line.generations.find((gen) => gen.gen === n);
      if (!generation) continue;
      return {
        text: rest.replace(/\s+/g, ' ').trim(),
        words: numbered[0].split(/[\s-]+/),
        year: yearRange(generation),
        label: describe(line, generation, `${ordinal(n, ENGLISH)}-generation`),
      };
    }
  }

  // Codes and nicknames: named with the line ("e46 m3", "mk7 gti") or alone ("e46").
  const alone: Array<{ line: Line; generation: Generation; code: string; hit: RegExp }> = [];
  for (const line of LINES) {
    const own = (line.apart ?? []).flatMap(({ on }) =>
      typeof on === 'object' && on.name ? [on] : [],
    );
    for (const generation of [...line.generations, ...own]) {
      for (const code of generation.codes ?? []) {
        const hit = new RegExp(`(?<![\\w.-])${escape(code)}(?![\\w-]|\\.\\d)`);
        if (!hit.test(text)) continue;
        const rest = text.replace(hit, ' ');
        const read = {
          words: code.split(' '),
          year: yearRange(generation),
          label: describe(line, generation, code.toUpperCase()),
        };
        if (line.words.test(rest)) return { text: rest.replace(/\s+/g, ' ').trim(), ...read };
        if (line.trims?.test(rest)) {
          return { text: `${line.insert} ${rest}`.replace(/\s+/g, ' ').trim(), ...read };
        }
        // "e46" by itself is the 3 Series, not also its M3.
        if (alone.some((other) => other.line === line && other.code === code)) continue;
        alone.push({ line, generation, code, hit });
      }
    }
  }
  // Alone, a code must mean one generation of one line, and not be a model's name.
  const [only] = alone;
  if (alone.length === 1) {
    const short = only.code.length < 3;
    const rest = text.replace(only.hit, ' ').trim();
    const ok =
      (!short || only.line.shortCodesAlone) &&
      !NEVER_ALONE.has(only.code) &&
      !namesAVehicle(only.code);
    if (ok && (!rest || !namesAVehicle(rest))) {
      const insert = only.generation.insert ?? only.line.insert;
      return {
        text: text.replace(only.hit, ` ${insert} `).replace(/\s+/g, ' ').trim(),
        words: only.code.split(' '),
        year: yearRange(only.generation),
        label: describe(only.line, only.generation, only.code.toUpperCase()),
      };
    }
  }
  return null;
}

const codeLabel = (code: string) =>
  /^mk/.test(code) ? `Mk${code.slice(2).toUpperCase()}` : code.toUpperCase();

interface GenerationCar {
  make: string;
  model: string;
  year: number;
  variant?: string;
  engine?: { displacement?: number | null };
}

const nameOf = (car: GenerationCar) => `${car.model} ${car.variant ?? ''}`.trim().toLowerCase();

const lineOf = (car: GenerationCar) =>
  LINES.find((l) => l.makes.includes(car.make) && (l.carWords ?? l.words).test(nameOf(car)));

const within = (year: number, [from, to]: [number, number]) => year >= from && year <= to;

const generationOn = (line: Line, on: string | Generation) =>
  typeof on === 'object' ? on : line.generations.find((gen) => gen.codes?.includes(on));

/** The generation of a line's cars of a year, but for the ones apart. */
function mainOf(line: Line, year: number): Generation | undefined {
  const rest = line.apart?.find(({ words, years }) => !words && within(year, years));
  if (rest) return generationOn(line, rest.on);
  const sold = line.generations.filter(
    (gen) => !gen.nickname && !gen.name && within(year, gen.years),
  );
  return sold.length === 1 ? sold[0] : undefined;
}

function labelOf(gen: Generation | undefined): string | undefined {
  if (!gen) return undefined;
  const code = gen.codes?.[0];
  const number = gen.gen != null ? `${ordinal(gen.gen, ENGLISH)} generation` : undefined;
  const parts = [code && codeLabel(code), number].filter(Boolean).join(' · ');
  return parts ? `${parts} (${yearsOf(gen)})` : undefined;
}

/**
 * The generation a car belongs to, for its page: "E46 · 4th generation
 * (1999–2006)", "2nd generation (2005–2015)". Nothing where two were sold as
 * one year's and EPA's listing can't tell them apart (a 2004 F-150 with the
 * 4.6 L V8).
 */
export function generationOf(car: GenerationCar): string | undefined {
  const line = car.year <= GENERATIONS_THROUGH ? lineOf(car) : undefined;
  if (!line) return undefined;
  const litres = car.engine?.displacement;
  const listed = litres ? `${nameOf(car)} ${litres}l` : nameOf(car);
  const apart = line.apart?.find(
    ({ words, years }) => words?.test(listed) && within(car.year, years),
  );
  return labelOf(apart ? generationOn(line, apart.on) : mainOf(line, car.year));
}

/**
 * The generation of a model's year: the one its cars are of, less any apart.
 * The 2021 S-Class is the new sedan, though its base car here is the old
 * coupe, sold for one more year; an M3's is its own.
 */
export function generationOfYear(base: GenerationCar, cars: GenerationCar[]): string | undefined {
  const line = lineOf(base);
  const main = line && labelOf(mainOf(line, base.year));
  const labels = new Set(cars.map(generationOf));
  if (main && labels.has(main)) return main;
  return labels.size === 1 ? generationOf(base) : undefined;
}

/**
 * A model's years, newest first, in runs of one generation, each from its
 * first year. A year whose cars are of two has no label, and starts the newer:
 * the F-150's 2004.
 */
export function generationRuns(
  years: Array<{ year: number; generation?: string }>,
): Array<{ label: string; from: number; to: number }> {
  const runs: Array<{ label: string; from: number; to: number }> = [];
  for (const { year, generation } of years) {
    const run = runs.at(-1);
    const shared = !generation && year >= Number(run?.label.match(/\((\d{4})/)?.[1]);
    if (run && (shared || generation === run.label)) run.from = year;
    else if (generation) runs.push({ label: generation, from: year, to: year });
  }
  return runs;
}
