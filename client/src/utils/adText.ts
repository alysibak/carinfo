import { vinCheckDigitValid } from './vin';

/**
 * What a car ad says, from the text read off a screenshot of it: the year,
 * the make, the words after the make (where the model is), the asking price,
 * the kilometres and a VIN. Marketplace writes "2018 Honda Civic LX",
 * "CA$16,900" and "Driven 82,000 km"; Kijiji "$16,900" and "Kilometres
 * 82,000"; AutoTrader "82,000 km". The reader misreads a character now and
 * then, so this is a first guess, for the person to confirm.
 */
export interface AdReading {
  year?: number;
  /** As the site names it: "Mercedes-Benz". */
  make?: string;
  /** The words after the make, where its model is: "Civic LX Sedan". */
  afterMake?: string;
  price?: number;
  km?: number;
  vin?: string;
}

/** Names people use for a make, as the site names it. */
const ALIASES: Record<string, string> = {
  chevy: 'Chevrolet',
  vw: 'Volkswagen',
  mercedes: 'Mercedes-Benz',
  'mercedes benz': 'Mercedes-Benz',
  benz: 'Mercedes-Benz',
  landrover: 'Land Rover',
  'range rover': 'Land Rover',
  alfa: 'Alfa Romeo',
};

/** Makes that are everyday words too: only as a name, capitalised, do they count. */
const WORDLIKE = new Set(['smart', 'mini', 'ram', 'genesis', 'eagle', 'scion', 'saturn', 'lucid']);

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** "82,0OO" → "82,000", "2O18" → "2018": a letter O read among digits is a zero. */
function digitsFixed(text: string): string {
  return text.replace(/(?<![A-Za-z])[\dOo][\dOo,.]*[\dOo](?![A-Za-z])/g, (run) =>
    (run.match(/\d/g)?.length ?? 0) >= 2 ? run.replace(/[Oo]/g, '0') : run,
  );
}

/** "16,900", "16 900", "16.900" → 16900. */
const number = (text: string) => Number(text.replace(/[,.\s]/g, ''));

const GROUPED = String.raw`\d{1,3}(?:[,.\s]\d{3})+|\d+`;

/** Not a payment: "$289 bi-weekly", "$410/mo". */
const NOT_PAYMENT = String.raw`(?!\d)(?!\s*\$?\s*(?:\/|per\s|a\s)?\s*(?:mo\b|month|wk\b|week|bi-?weekly|biweekly))`;

/** The asking price: the first sum in dollars, "$16,900" or "16 900 $", that is not a payment. */
function priceIn(text: string): number | undefined {
  const pattern = new RegExp(
    String.raw`(?:C\s?A?\s?\$|CAD\s?\$?|\$)\s?(${GROUPED})${NOT_PAYMENT}|(?<![\d,.])(${GROUPED})\s?\$${NOT_PAYMENT}`,
    'gi',
  );
  for (const match of text.matchAll(pattern)) {
    const value = number(match[1] ?? match[2]);
    if (value >= 500 && value <= 500_000) return value;
  }
  return undefined;
}

/** The kilometres: "82,000 km", "82K kms", "Kilometres 82,000", or miles, in kilometres. */
function kmIn(text: string): number | undefined {
  const after = new RegExp(
    String.raw`(${GROUPED}(?:\.\d)?)\s?(k)?\s?(km|kms|kilometres|kilometers|miles|mi)\b`,
    'gi',
  );
  const before = new RegExp(
    String.raw`\b(?:kilometres|kilometers|kilométrage|mileage|odometer)\s*:?\s*(${GROUPED})`,
    'gi',
  );
  const found: number[] = [];
  for (const match of text.matchAll(after)) {
    let value = match[2] ? Number(match[1].replace(',', '.')) * 1000 : number(match[1]);
    if (/^mi/i.test(match[3])) value = Math.round(value * 1.609344);
    found.push(value);
  }
  for (const match of text.matchAll(before)) found.push(number(match[1]));
  return found.find((value) => value > 0 && value < 1_000_000);
}

/** A VIN: 17 of its characters, one whose check digit adds up before any other. */
function vinIn(text: string): string | undefined {
  const all = [...text.toUpperCase().matchAll(/\b[A-HJ-NPR-Z0-9]{17}\b/g)]
    .map((match) => match[0])
    .filter((vin) => /\d/.test(vin) && /[A-Z]/.test(vin));
  return all.find((vin) => vinCheckDigitValid(vin)) ?? all[0];
}

/** "2018 " just before a make: the year a title gives it. */
function yearBefore(text: string, index: number, plausible: (year: number) => boolean) {
  const year = /(\d{4})\s*$/.exec(text.slice(Math.max(0, index - 6), index));
  return year && plausible(Number(year[1])) ? Number(year[1]) : undefined;
}

export function readAd(raw: string, makes: string[], now = new Date()): AdReading {
  const text = digitsFixed(raw.replace(/[‘’]/g, "'"));
  const reading: AdReading = {};
  const latest = now.getFullYear() + 1;
  const plausible = (year: number) => year >= 1981 && year <= latest;

  // The make: right after a year where one is ("2018 Honda"), else its first mention.
  const names = [...makes, ...Object.keys(ALIASES)].sort((a, b) => b.length - a.length);
  const anyMake = new RegExp(
    String.raw`(?<![\w-])(${names.map((name) => escape(name).replace(/[\s-]/g, '[\\s-]?')).join('|')})(?![\w-])`,
    'gi',
  );
  const site = (said: string) => {
    const key = said.toLowerCase().replace(/[\s-]+/g, ' ');
    return (
      ALIASES[key] ??
      ALIASES[key.replace(/ /g, '')] ??
      makes.find((make) => make.toLowerCase().replace(/[\s-]+/g, ' ') === key)
    );
  };
  const mentions = [...text.matchAll(anyMake)].filter(
    (match) => !WORDLIKE.has(match[1].toLowerCase()) || /^[A-Z]/.test(match[1]),
  );
  const mention =
    mentions.find((match) => yearBefore(text, match.index!, plausible)) ?? mentions[0];
  if (mention) {
    const make = site(mention[1]);
    if (make) reading.make = make;
    const words = text
      .slice(mention.index! + mention[0].length)
      .split('\n')[0]
      .trim()
      .replace(/\s+/g, ' ');
    if (words) reading.afterMake = words.slice(0, 60);
    const year = yearBefore(text, mention.index!, plausible);
    if (year) reading.year = year;
  }
  if (!reading.year) {
    const year = [...text.matchAll(/\b(19[89]\d|20\d\d)\b/g)]
      .map((match) => Number(match[1]))
      .find(plausible);
    if (year) reading.year = year;
  }

  const price = priceIn(text);
  if (price) reading.price = price;
  const km = kmIn(text);
  if (km != null) reading.km = km;
  const vin = vinIn(text);
  if (vin) reading.vin = vin;
  return reading;
}

/** A model line, as the site lists a make's models. */
export interface ModelLine {
  name: string;
  path: string;
  first: number;
  last: number;
}

const squash = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * The make's model the words after it name: the longest whose name they start
 * with ("Civic Si" is the Civic; "CRV" and "CR-V" are one), sold in that year
 * where the year is known.
 */
export function modelFrom(
  afterMake: string | undefined,
  lines: ModelLine[],
  year?: number,
): ModelLine | undefined {
  if (!afterMake) return undefined;
  const said = squash(afterMake);
  return lines
    .filter((line) => !year || (line.first <= year && line.last >= year))
    .filter((line) => squash(line.name) && said.startsWith(squash(line.name)))
    .sort((a, b) => squash(b.name).length - squash(a.name).length)[0];
}
