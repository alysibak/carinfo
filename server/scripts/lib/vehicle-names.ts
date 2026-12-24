/**
 * Transport Canada's recall database writes names in capitals, the same
 * make several ways ("INDIAN MOTORCYCLE", "INDIAN"), a model with or without
 * its maker's code ("STREET GLIDE (FLHX)", "STREET GLIDE") and a tire with its
 * size ("CHAMPIRO TOURING A/S 205/65R16"). These turn them into the names and
 * keys the site's other-vehicle pages use (scripts/build-vehicles.ts).
 */

/** Letters and digits only, in capitals: what two spellings of a name share. */
export function compactKey(text: string): string {
  return text.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/** Words a make is written with or without: "INDIAN MOTORCYCLE", "THOR MOTOR COACH". */
const MAKE_SUFFIX =
  /\s+(?:MOTORCYCLES?(?:\s+(?:CO|COMPANY))?|MOTOR\s+(?:COMPANY|CO|COACH)|MOTORSPORTS?|INDUSTRIES|MANUFACTURING|MFG|INC|LTD|LIMITED|CORP(?:ORATION)?|CO|COMPANY|USA|CANADA|NORTH\s+AMERICA|OF\s+AMERICA|BUS(?:ES)?|RV|TRAILERS?|CAMPERS?)\.?$/;

/** A company's legal form, which a make's name on a page goes without: "PRIME TIME MFG". */
const COMPANY_FORM =
  /[\s,]+(?:MFG|MANUFACTURING|INC|LTD|LIMITED|CORP(?:ORATION)?|CO|COMPANY|LLC)\.?$/;

/** A make as a page writes it: "PRIME TIME MFG" → "Prime Time", "KZ RV" → "KZ RV". */
export function prettyMake(make: string): string {
  let name = make.toUpperCase().replace(/\s+/g, ' ').trim();
  for (let stripped = name.replace(COMPANY_FORM, ''); stripped !== name && stripped;) {
    name = stripped;
    stripped = name.replace(COMPANY_FORM, '');
  }
  return prettyName(/[a-z]/.test(make) ? make : name);
}

/** A make's key: "INDIAN MOTORCYCLE" and "INDIAN" are one, "E-Z GO" and "EZGO" too. */
export function makeKey(make: string): string {
  let name = make
    .toUpperCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  for (let stripped = name.replace(MAKE_SUFFIX, ''); stripped !== name && stripped;) {
    name = stripped;
    stripped = name.replace(MAKE_SUFFIX, '');
  }
  return compactKey(name);
}

/** A model's name apart from what it adds in brackets: "STREET GLIDE (FLHX)" → "STREET GLIDE", ["FLHX"]. */
export function modelParts(model: string): { base: string; codes: string[] } {
  const codes = [...model.matchAll(/\(([^)]*)\)/g)].map((match) => match[1].trim()).filter(Boolean);
  const base = model
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return { base: base || model.replace(/[()]/g, ' ').trim(), codes };
}

/** The makes of pickups and vans past what EPA rates. */
const HEAVY_DUTY_MAKES = new Set([
  'FORD',
  'RAM',
  'DODGE',
  'CHEVROLET',
  'GMC',
  'MERCEDESBENZ',
  'FREIGHTLINER',
  'NISSAN',
  'HUMMER',
  'AMGENERAL',
]);

/**
 * A pickup or van past what EPA rates, named for its family, or null:
 * "F-250 SUPER DUTY CHASSIS CAB" → "F-250", "SILVERADO 2500HD" → "SILVERADO HD",
 * Ram's "3500" → "3500", Dodge's "RAM 2500 PICKUP" → "RAM 2500",
 * "SPRINTER 3500" → "SPRINTER". An F-150, a Ram 1500 or a Transit Connect is
 * not one (EPA rates them; the car pages have them).
 */
export function heavyDutyFamily(make: string, model: string): string | null {
  const maker = makeKey(make);
  if (!HEAVY_DUTY_MAKES.has(maker)) return null;
  const name = model.toUpperCase().replace(/\s+/g, ' ').trim();
  let match: RegExpExecArray | null;
  if (maker === 'FORD') {
    if ((match = /^(?:SUPER DUTY )?F-?([2-5])50\b/.exec(name))) return `F-${match[1]}50`;
    if ((match = /^(?:ECONOLINE )?E-?([1-5])50\b/.exec(name))) return `E-${match[1]}50`;
    if (/^ECONOLINE\b/.test(name)) return 'ECONOLINE';
    if (/^EXCURSION\b/.test(name)) return 'EXCURSION';
    if (/^(?:F )?SUPER DUTY\b/.test(name)) return 'SUPER DUTY';
    if (/^TRANSIT\b(?! CONNECT)/.test(name)) return 'TRANSIT';
    return null;
  }
  if (maker === 'RAM' || maker === 'DODGE') {
    if ((match = /^(?:RAM )?([2-5]500)\b/.exec(name)))
      return maker === 'RAM' ? match[1] : `RAM ${match[1]}`;
    if (/^PROMASTER\b(?! CITY)/.test(name)) return 'PROMASTER';
    if (/^SPRINTER\b/.test(name)) return 'SPRINTER';
    return null;
  }
  if (maker === 'CHEVROLET' || maker === 'GMC') {
    if (/^SILVERADO\b.*(?:\bHD|[2-6]500)/.test(name)) return 'SILVERADO HD';
    if (/^SIERRA\b.*(?:\bHD|[2-6]500)/.test(name)) return 'SIERRA HD';
    if (/^EXPRESS\b/.test(name)) return 'EXPRESS';
    if (/^SAVANA\b/.test(name)) return 'SAVANA';
    return null;
  }
  if (maker === 'MERCEDESBENZ' || maker === 'FREIGHTLINER') {
    return /^SPRINTER\b/.test(name) ? 'SPRINTER' : null;
  }
  if (maker === 'NISSAN') return /^NV(?: ?[1-3]500)?$/.test(name) ? 'NV' : null;
  return /^(?:HUMMER )?H[12]\b/.test(name) ? name.replace(/^HUMMER /, '').slice(0, 2) : null;
}

/**
 * A tire size at the end of a name: "205/65R16", "P225/70R15", "LT285/75R16",
 * "ST235/80R16", "120/70ZR17", "100/90-18", "3.50-18", "11R24.5", "7.50X16",
 * "LT31X11.50R15", "GR78-15", "205/65R15C".
 */
const TIRE_SIZE =
  /^(?:(?:P|LT|ST|T)?\d{1,4}(?:\.\d{1,2})?(?:[/X]\d{1,3}(?:\.\d{1,2})?)?(?:Z?R|D|B|-|X)\d{0,2}(?:\.\d)?[A-Z]?|[A-Z]{1,2}R?\d{2}-\d{2})$/;

/** A tire's line and size: "CHAMPIRO TOURING A/S 205/65R16" → "CHAMPIRO TOURING A/S", "205/65R16". */
export function splitTireSize(model: string): { line: string; size?: string } {
  const words = model.trim().split(/\s+/);
  if (words.length < 2) return { line: model.trim() };
  const last = words[words.length - 1];
  if (!/\d/.test(last) || !TIRE_SIZE.test(last)) return { line: model.trim() };
  return { line: words.slice(0, -1).join(' '), size: last };
}

/** Short words that read as words, not letters: "FAT BOY", "OUTLANDER MAX", "JAY FLIGHT". */
const SHORT_WORDS = new Set(
  (
    'ACE AIR ALL AND ARC BAY BIG BOB BOY BUS CAB CAN CAR CAT CUB DAY DEL DOG DOO ELK END ERA ' +
    'EVO FAT FOR FOX FUN GAS GEM GUY HOT ICE ION JAY JET KID KIT LOW MAX MUD NEW NON OAK OFF ' +
    'ARM BAG BOX KEY OLD ONE OUT PAG PEG POD PRO TOW RAM RED REV REX ROD RUN SAF SEA SKY SNO SUN TEN TEX THE TOP TOY ' +
    'TRI TWO VAN WAY BY IN OF ON TO UP GO MY HI LO NO'
  ).split(' '),
);
/** Words that stay small inside a name: "Road King Classic", "Sea of Cortez". */
const SMALL_WORDS = new Set(['AND', 'OF', 'THE', 'FOR', 'BY', 'IN', 'ON', 'TO', 'DE', 'DU', 'LA']);
/** Makers written in capitals: "BMW", "KTM", "MCI", "GEM". */
const UPPER_WORDS = new Set([
  'BMW',
  'KTM',
  'MCI',
  'GEM',
  'BRP',
  'CFMOTO',
  'MV',
  'IC',
  'KZ',
  'RV',
  'ATV',
  'UTV',
  'SXS',
  'EV',
  'LSV',
  'GMC',
  'DAF',
  'MAN',
]);

function prettyWord(word: string, first: boolean): string {
  const plain = word.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!/[A-Z]/.test(plain)) return word;
  // "1ST", as in "Safety 1st"; "385TH", a floor plan, stays.
  if (/^[1-9](?:ST|ND|RD|TH)$/.test(plain)) return word.toLowerCase();
  if (/\d/.test(plain)) return word;
  if (UPPER_WORDS.has(plain)) return word;
  if (SMALL_WORDS.has(plain) && !first) return word.toLowerCase();
  const vowels = (plain.match(/[AEIOUY]/g) ?? []).length;
  const run = Math.max(0, ...(plain.match(/[B-DF-HJ-NP-TV-XZ]+/g) ?? []).map((r) => r.length));
  // "FLHX", "VRSCA", "FLHTCUI", "CVO", "SE", "GT": a code, not a word. A long
  // word runs consonants together where two meet ("AIRSTREAM", "DUTCHMEN").
  const code =
    vowels === 0 ||
    /^[B-DF-HJ-NP-TV-XZ]{4,}/.test(plain) ||
    (plain.length <= 6 && run >= 4) ||
    (plain.length <= 3 && !SHORT_WORDS.has(plain));
  if (code) return word;
  // "MCCLAIN" → "McClain"
  if (/^MC[A-Z]{3,}$/.test(plain)) return `Mc${word[2]}${word.slice(3).toLowerCase()}`;
  return word[0] + word.slice(1).toLowerCase();
}

/**
 * A name in capitals as a page writes it: "HARLEY-DAVIDSON" → "Harley-Davidson",
 * "STREET GLIDE (FLHX)" → "Street Glide (FLHX)", "GL1800" → "GL1800",
 * "SOFTAIL FAT BOY" → "Softail Fat Boy". A name already in mixed case is left.
 */
export function prettyName(name: string): string {
  const text = name.replace(/\s+/g, ' ').trim();
  if (/[a-z]/.test(text)) return text;
  let first = true;
  return text.replace(/[\p{Lu}\p{Nd}][\p{Lu}\p{Nd}']*/gu, (word) => {
    const pretty = prettyWord(word, first);
    first = false;
    return pretty;
  });
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: '’',
  nbsp: ' ',
  rsquo: '’',
  lsquo: '‘',
  rdquo: '”',
  ldquo: '“',
  ndash: '–',
  mdash: '—',
  eacute: 'é',
  egrave: 'è',
};

/** "www.hyundaiengineinfo.ca" and "http://www.hyundaiengineinfo.ca/": one address. */
const bareAddress = (address: string) => address.replace(/^https?:\/\//i, '').replace(/\/$/, '');

/**
 * A notice as plain text, in English or French: a link becomes its address
 * ("visit https://…"), any other tag goes, and entities are read. Transport
 * Canada writes its links with quotes round the address, without, and with
 * two; and in French "<<" and ">>" for « and ».
 */
export function plainNotice(text: string): string {
  return text
    .replace(/\r/g, '')
    .replace(/<<\s*([^<>]+?)\s*>>/g, '« $1 »')
    .replace(
      /<a\b[^>]*?\bhref\s*=[\s"']*(?:mailto:\s*)?([^\s"'>]+)[^>]*>([\s\S]*?)<\/a>/gi,
      (_match, href: string, label: string) => {
        const words = label.replace(/<[^>]*>/g, '').trim();
        if (!words || /click here|more information|here|cliqu/i.test(words)) return href;
        return bareAddress(words) === bareAddress(href) ? href : `${words} (${href})`;
      },
    )
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (match, code: string) => {
      if (code[0] === '#') {
        const n =
          code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
        return Number.isFinite(n) ? String.fromCodePoint(n) : match;
      }
      return ENTITIES[code.toLowerCase()] ?? match;
    })
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
