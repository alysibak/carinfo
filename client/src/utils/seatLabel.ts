/**
 * What the label on a child's car seat says, from the text read off a photo
 * of it: who made it, its model number and name, when it was made and when it
 * expires. Labels are bilingual in Canada ("Model No. / No de modèle:",
 * "Date of manufacture / Date de fabrication:") and write dates every way:
 * 2021/05/12, 05/12/2021, 2021 MAY 12, 12 MAI 2021. The reader misreads a
 * character now and then, so models are matched forgiving its usual
 * confusions, and the person confirms what was read.
 */
export interface SeatDate {
  year: number;
  month?: number;
  day?: number;
}

export interface SeatLabel {
  /** As the records name the maker: "Graco". */
  make?: string;
  /** Model numbers on the label, those it names as such first: "1963822", "8442LMELCA". */
  numbers: string[];
  made?: SeatDate;
  /** Its last day of use: printed ("Do not use after 2031/05/12"), or so many years from when it was made. */
  expires?: SeatDate;
}

const MONTHS: Record<string, number> = {
  jan: 1,
  janv: 1,
  january: 1,
  janvier: 1,
  feb: 2,
  fev: 2,
  févr: 2,
  fevr: 2,
  february: 2,
  février: 2,
  fevrier: 2,
  mar: 3,
  mars: 3,
  march: 3,
  apr: 4,
  avr: 4,
  april: 4,
  avril: 4,
  may: 5,
  mai: 5,
  jun: 6,
  june: 6,
  juin: 6,
  jul: 7,
  july: 7,
  juil: 7,
  juillet: 7,
  aug: 8,
  aout: 8,
  août: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  septembre: 9,
  oct: 10,
  october: 10,
  octobre: 10,
  nov: 11,
  november: 11,
  novembre: 11,
  dec: 12,
  déc: 12,
  december: 12,
  décembre: 12,
  decembre: 12,
};

const MONTH = String.raw`(${Object.keys(MONTHS)
  .sort((a, b) => b.length - a.length)
  .join('|')})\.?`;

const valid = (date: SeatDate, now: Date) =>
  date.year >= 1985 &&
  date.year <= now.getFullYear() + 15 &&
  (!date.month || (date.month >= 1 && date.month <= 12)) &&
  (!date.day || (date.day >= 1 && date.day <= 31));

/** The first date in a stretch of text, however it is written. */
export function dateIn(text: string, now = new Date()): SeatDate | undefined {
  const tries: Array<[RegExp, (m: RegExpExecArray) => SeatDate]> = [
    // 2021/05/12, 2021-05-12, 2021.05.12
    [
      /\b(\d{4})[/.\-\s](\d{1,2})[/.\-\s](\d{1,2})\b/,
      (m) => ({ year: +m[1], month: +m[2], day: +m[3] }),
    ],
    // 05/12/2021 (a first number past 12 is the day: 25/05/2021)
    [
      /\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\b/,
      (m) =>
        +m[1] > 12
          ? { year: +m[3], month: +m[2], day: +m[1] }
          : { year: +m[3], month: +m[1], day: +m[2] },
    ],
    // 2021 MAY 12, 12 MAY 2021, MAY 12 2021, MAY 2021
    [
      new RegExp(String.raw`\b(\d{4})\s+${MONTH}\s+(\d{1,2})\b`, 'i'),
      (m) => ({ year: +m[1], month: MONTHS[m[2].toLowerCase()], day: +m[3] }),
    ],
    [
      new RegExp(String.raw`\b(\d{1,2})\s+${MONTH}\s+(\d{4})\b`, 'i'),
      (m) => ({ year: +m[3], month: MONTHS[m[2].toLowerCase()], day: +m[1] }),
    ],
    [
      new RegExp(String.raw`\b${MONTH}\s+(\d{1,2}),?\s+(\d{4})\b`, 'i'),
      (m) => ({ year: +m[3], month: MONTHS[m[1].toLowerCase()], day: +m[2] }),
    ],
    [
      new RegExp(String.raw`\b${MONTH}\s+(\d{4})\b`, 'i'),
      (m) => ({ year: +m[2], month: MONTHS[m[1].toLowerCase()] }),
    ],
    // 2021/05, 05/2021
    [/\b(\d{4})[/.-](\d{1,2})\b/, (m) => ({ year: +m[1], month: +m[2] })],
    [/\b(\d{1,2})[/.-](\d{4})\b/, (m) => ({ year: +m[2], month: +m[1] })],
  ];
  // The earliest in the text wins, whichever way it is written.
  const found = tries
    .map(([pattern, read]) => {
      const match = pattern.exec(text);
      return match ? { at: match.index, date: read(match) } : null;
    })
    .filter((hit): hit is { at: number; date: SeatDate } => !!hit && valid(hit.date, now))
    .sort((a, b) => a.at - b.at);
  return found[0]?.date;
}

/**
 * The first date just after one of these words: "Date of manufacture:
 * 2021/05/12". The words come up in sentences too ("10 years from the date of
 * manufacture"), so each mention is tried until one is followed by a date.
 */
function dateAfter(text: string, words: RegExp, now: Date, span = 60): SeatDate | undefined {
  for (const match of text.matchAll(new RegExp(words.source, 'gi'))) {
    const from = match.index + match[0].length;
    const date = dateIn(text.slice(from, from + span), now);
    if (date) return date;
  }
  return undefined;
}

const MADE =
  /date\s+of\s+manufacture|date\s+de\s+fabrication|manufactured(?:\s+on)?|fabriqu[ée]\s+le|\bmfd\b|\bmfg\.?\s*date|\bd\.?o\.?m\.?\b/i;
const EXPIRES =
  /do\s+not\s+use\s+(?:this\s+(?:child\s+restraint|car\s+seat|seat)\s+)?after|ne\s+pas\s+utiliser\s+(?:ce\s+[\w\s]{0,30}?\s)?apr[èe]s|expir(?:y|ation|es)(?:\s+date)?|date\s+d['’]expiration|use\s+by/i;
const YEARS_AFTER =
  /(?:after|apr[èe]s)\s+(\d{1,2})\s+(?:years|ans)\s+(?:from|after|à\s+partir|de\s+la)/i;

/** "Model No. / No de modèle: 1963822". */
const KEYED =
  /(?:model|mod[eè]le|style)\s*(?:no\.?|number|num[eé]ro|#|n[°º]\.?)?\s*(?:\/\s*(?:no\.?|n[°º])\s*(?:de\s+)?mod[eè]le)?\s*[:.#]?\s*([A-Z0-9][A-Z0-9.-]{3,19})/gi;
/** Any other token that could be one: letters and digits, five or more. */
const LOOSE = /\b(?=[A-Z0-9.-]*\d)(?=[A-Z0-9.-]*[A-Z])[A-Z0-9][A-Z0-9.-]{4,18}\b|\b\d{6,14}\b/g;

/**
 * A model number or name as the reader may have read it: O as 0, I or L as 1,
 * S as 5, B as 8, Z as 2, and no spaces, dashes or dots. Two the same this
 * way are taken as one.
 */
export function canonical(text: string): string {
  return text
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1')
    .replace(/S/g, '5')
    .replace(/B/g, '8')
    .replace(/Z/g, '2');
}

export function readSeatLabel(raw: string, makes: string[], now = new Date()): SeatLabel {
  const text = raw.replace(/\s+/g, ' ');
  const label: SeatLabel = { numbers: [] };

  // The maker: the first of the makes on file the label names.
  const lower = text.toLowerCase();
  const named = makes
    .map((make) => ({
      make,
      at: lower.search(
        new RegExp(
          String.raw`(?<![a-z])${make
            .toLowerCase()
            .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
            .replace(/[\s-]+/g, '[\\s-]?')}(?![a-z])`,
        ),
      ),
    }))
    .filter((hit) => hit.at >= 0)
    .sort((a, b) => a.at - b.at || b.make.length - a.make.length);
  if (named[0]) label.make = named[0].make;

  const numbers = [
    ...[...text.matchAll(KEYED)].map((match) => match[1]),
    ...[...text.toUpperCase().matchAll(LOOSE)].map((match) => match[0]),
  ]
    .map((number) => number.replace(/[.-]+$/, '').toUpperCase())
    .filter((number) => /\d/.test(number) && number.length >= 4);
  label.numbers = [...new Set(numbers)];

  const made = dateAfter(text, MADE, now);
  if (made) label.made = made;
  const expires = dateAfter(text, EXPIRES, now);
  if (expires) label.expires = expires;
  else if (made) {
    const years = YEARS_AFTER.exec(text);
    if (years) label.expires = { ...made, year: made.year + Number(years[1]) };
  }
  return label;
}

/** Whether a seat has expired: past its last day of use (its month's end where no day is given). */
export function expired(expires: SeatDate, now = new Date()): boolean {
  const last = new Date(
    Date.UTC(expires.year, (expires.month ?? 12) - (expires.day ? 1 : 0), expires.day ?? 0),
  );
  return now.getTime() > last.getTime() + 24 * 60 * 60 * 1000;
}

/** A seat model as the records list a maker's. */
export interface SeatModel {
  name: string;
  path: string;
  recalls: number;
}

/**
 * The maker's model the label names: by model number first, read forgivingly
 * ("8442LMELCA" read as "8442LMELCA" or "B442LMELCA"), then by the longest
 * model name the label's words hold ("SnugRide Click Connect 35").
 */
export function seatModelFrom(
  label: SeatLabel,
  text: string,
  models: SeatModel[],
): SeatModel | undefined {
  const byNumber = new Map(models.map((model) => [canonical(model.name), model]));
  for (const number of label.numbers) {
    const hit = byNumber.get(canonical(number));
    if (hit) return hit;
  }
  const words = canonical(text);
  return models
    .filter((model) => /[A-Z]{3}/i.test(model.name) && canonical(model.name).length >= 5)
    .filter((model) => words.includes(canonical(model.name)))
    .sort((a, b) => canonical(b.name).length - canonical(a.name).length)[0];
}
