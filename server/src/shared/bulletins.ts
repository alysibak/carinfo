/**
 * The makers' technical service bulletins, as NHTSA files them: their repair
 * instructions to dealers for problems they know about. A bulletin is not a
 * recall; some extend a part's warranty or announce a free repair program.
 */

export type BulletinKind = 'warranty' | 'program';

/** Coverage made longer than the car's own warranty: "WARRANTY EXTENSION", "SPECIAL COVERAGE". */
const WARRANTY =
  /\b(?:WARRANTY\s+(?:EXTENSION|ENHANCEMENT|ADJUSTMENT)|EXTENDED\s+(?:LIMITED\s+)?(?:WARRANTY|COVERAGE)|SPECIAL\s+COVERAGE|EXTEND(?:S|ED|ING)?\s+(?:THE\s+)?(?:[A-Z]+\s+){0,2}(?:WARRANTY|COVERAGE)|(?:WARRANTY|COVERAGE)\s+(?:[A-Z]+\s+){0,6}(?:HAS\s+BEEN|IS\s+BEING|WILL\s+BE)\s+EXTENDED)\b/i;
/** A repair the maker does for free, outside any recall: "CUSTOMER SATISFACTION PROGRAM". */
const PROGRAM =
  /\bCUSTOMER\s+SATISFACTION\s*:|\b(?:CUSTOMER\s+SATISFACTION\s+(?:PROGRAM|CAMPAIGN)|PRODUCT\s+IMPROVEMENT\s+(?:CAMPAIGN|PROGRAM)|(?:LIMITED|VOLUNTARY)\s+SERVICE\s+CAMPAIGN|SERVICE\s+CAMPAIGN|SERVICE\s+ACTION)\b/i;
/** "This bulletin is not a warranty extension": said, not done. */
const DENIED =
  /\b(?:NOT|NO)\s+(?:AN?\s+)?(?:[A-Z]+\s+){0,2}(?:WARRANTY\s+EXTENSION|EXTENDED\s+WARRANTY|SPECIAL\s+COVERAGE|CAMPAIGN)\b/i;
/**
 * A program announced in the body rather than the title: "A LIMITED SERVICE
 * CAMPAIGN HAS BEEN ISSUED", "Hyundai is conducting a Service Campaign".
 * A bare mention ("after the campaign was performed") is not one.
 */
const ANNOUNCED =
  /\b(?:IS\s+(?:CONDUCTING|LAUNCHING|OFFERING|EXTENDING|PROVIDING)|(?:HAS|HAVE)\s+(?:BEEN\s+)?(?:ISSUED|ESTABLISHED|ANNOUNCED|LAUNCHED|EXTENDED))\b/i;

/** A warranty extension or free repair program, from the bulletin's own words; none for the rest. */
export function bulletinKind(summary: string): BulletinKind | undefined {
  if (DENIED.test(summary)) return undefined;
  const { headline } = bulletinSplit(bulletinClean(summary));
  if (WARRANTY.test(headline)) return 'warranty';
  if (PROGRAM.test(headline)) return 'program';
  if (!ANNOUNCED.test(summary)) return undefined;
  if (WARRANTY.test(summary)) return 'warranty';
  if (PROGRAM.test(summary)) return 'program';
  return undefined;
}

/** A label that only says what kind of document it is: "Technical Service Bulletin: ". */
const DOCUMENT_LABEL =
  /^(?:(?:technical\s+service\s+bulletin|service\s*bulletin|tsb|technical\s+instructions|service\s*news\s+article|tech\s*line\s+summary\s+article|dealer\s+message|tech(?:nical)?\s+tip|engineering\s+information|preliminary\s+information)\s*[:\-–]?\s+|(?:tt|ti)\s*:\s*)/i;
/** A question to the technician before the point: "Got a vehicle in your shop for any of these issues?" */
const OPENER =
  /^(?:(?:got|do you have|have you (?:seen|got))\s+an?\s+(?:vehicle|customer)[^?]{0,80}\?\s*-?\s*|here'?s the (?:lowdown|deal):?\s*|this preliminary information communicates the following to the (?:dealer|technician)\.?\s*|this (?:bulletin|tsb) supersedes [^.]*\.\s*)/i;

/** Characters some summaries hold as web page codes: "&rdquo;". */
const CODES: Record<string, string> = {
  quot: '"',
  ldquo: '"',
  rdquo: '"',
  lsquo: "'",
  rsquo: "'",
  amp: '&',
  lt: '<',
  gt: '>',
  deg: '°',
  ndash: '–',
  mdash: '—',
};

/** "&#39;REFILL COOLANT&#39;&#13;" as it reads; a line break or a symbol font's bullet is a space. */
function decoded(text: string): string {
  return text
    .replace(/&#(\d{2,5});?/g, (_, digits) => {
      const code = Number(digits);
      return code < 32 || code >= 0xd800 ? ' ' : String.fromCharCode(code);
    })
    .replace(/&([a-z]{2,5});/g, (whole, name) => CODES[name] ?? whole);
}

/**
 * A summary as NHTSA's file has it, cleaned for reading: its typists'
 * initials and update notes ("*PE  UPDATED 02/27/15*LJ"), the maker's name
 * before the text ("TOYOTA:  "), pointers to buttons on NHTSA's site, a label
 * that only names the kind of document, stray quotes, and what NHTSA's
 * export turned into "?": dashes ("2018 ? 2020"), apostrophes ("won?t"),
 * degree signs ("-10?C"), hyphens ("Lithium?ion").
 */
export function bulletinClean(text: string): string {
  let clean = decoded(text)
    .replace(/\s+\*[A-Z]{1,3}\b.*$/s, '')
    .replace(/\bSEE DOCUMENT SEARCH BUTTON FOR (?:THE\s+)?(?:OWNER\s+)?LETTER\.?/gi, '')
    // Nissan's "This bulletin has been amended." after the title.
    .replace(/\s*This bulletin has been (?:amended|revised)\b[^.]*\.?/gi, ' ')
    .replace(/\s*See AMENDMENT HISTORY on the last page\.?/gi, ' ')
    .replace(/\s*Please discard (?:all )?previous versions? of this bulletin\.?/gi, ' ')
    // "Update 4/9/2019: Note added on p. 5." before the bulletin's own words.
    .replace(/^\s*update \d{1,2}\/\d{1,2}\/\d{2,4}:[^.]*\.(?:\s*\d+\.)?\s*/i, '')
    .replace(/(\d{4})\s?\?\s?(\d{4})/g, '$1–$2')
    .replace(/(\d)\?(?=\d)/g, '$1–')
    .replace(/(\d)\?(?=[CF]\b)/g, '$1°')
    .replace(/([a-z])\?(?=(?:s|t|re|ve|ll|d)\b)/gi, "$1'")
    // Not a web address's question: "watch?v=".
    .replace(/(\w)\?(?=\w)(?!\w+=)/g, '$1-')
    // Bullets the export turned into "?" (" ? The screen won't dim").
    .replace(/ \?(?= )/g, '')
    .replace(/^["\s]+|["\s]+$/g, '')
    .replace(/\s+([.,;:])/g, '$1')
    // Two spaces read as one; three or more mark where a title ends.
    .replace(/(?<! ) {2}(?! )/g, ' ');
  // The maker's name and two spaces, as NHTSA's typists wrote it; a heading
  // that says what the document is ("SPECIAL COVERAGE:") stays.
  const maker = /^([A-Z][A-Z0-9\-/\\&. ()]{1,40}):\s{2,}/.exec(clean);
  if (maker && !WARRANTY.test(maker[1]) && !PROGRAM.test(maker[1])) {
    clean = clean.slice(maker[0].length);
  }
  for (let i = 0; i < 3 && (DOCUMENT_LABEL.test(clean) || OPENER.test(clean)); i++) {
    const rest = clean.replace(DOCUMENT_LABEL, '').replace(OPENER, '');
    // "Technical instructions for limited service campaign H0T" keeps its words.
    if (rest.length < 12 || /^for\b/i.test(rest)) break;
    clean = rest;
  }
  return clean.replace(/[:\s]+$/, '').trim();
}

/** Words whose full stop ends no sentence: "American Honda Motor Co., Inc. notified". */
const ABBREVIATED =
  /\b(?:co|inc|corp|ltd|llc|mr|mrs|ms|dr|no|nos|approx|vs|etc|e\.g|i\.e|u\.s|st)\.$/i;

/** Where the first sentence ends (after its stop), or -1. */
function sentenceEnd(text: string): number {
  for (const match of text.matchAll(/[.!?](?=\s+\S)/g)) {
    const end = match.index + 1;
    if (!ABBREVIATED.test(text.slice(Math.max(0, end - 6), end))) return end;
  }
  return -1;
}

/**
 * A summary's title and the rest. Newer summaries run a title into the text
 * after a wide gap ("Front Lower Ball Joint Inspection    Some customers
 * may…") or " - "; older ones are sentences, the first taken as the title.
 */
export function bulletinSplit(text: string): { headline: string; rest: string } {
  const gap = /\s{3,}/.exec(text);
  if (gap && gap.index >= 10 && gap.index <= 200) {
    return { headline: text.slice(0, gap.index).trim(), rest: text.slice(gap.index).trim() };
  }
  // GM's: "Rear Brake Squeak Type Noise Condition Some customers may comment…".
  const marker =
    /\s(?:Condition|Involved Region or Country|Some customers may|(?:The customer|Customers) may (?:describe|experience|notice|comment)|This bulletin involves)\b/.exec(
      text,
    );
  if (marker && marker.index >= 10 && marker.index <= 200) {
    return { headline: text.slice(0, marker.index).trim(), rest: text.slice(marker.index).trim() };
  }
  // Nissan's and others': a title in capitals, then the text in sentence case
  // ("REMOTE ENGINE START NOT WORKING Because of a software…").
  const capsTitle =
    /^((?:[A-Z0-9][A-Z0-9&/()'.,:-]*\s+){2,}[A-Z0-9][A-Z0-9&/()'.,:-]*)\s+(?=[A-Z][a-z])/.exec(
      text,
    );
  if (capsTitle && capsTitle[1].length >= 12 && capsTitle[1].length <= 200) {
    return { headline: capsTitle[1].trim(), rest: text.slice(capsTitle[0].length).trim() };
  }
  const dash = text.indexOf(' - ');
  if (dash >= 10 && dash <= 200) {
    return { headline: text.slice(0, dash).trim(), rest: text.slice(dash + 3).trim() };
  }
  const end = sentenceEnd(text);
  if (end >= 12 && end <= 160) {
    return { headline: text.slice(0, end).trim(), rest: text.slice(end).trim() };
  }
  if (text.length <= 160) return { headline: text, rest: '' };
  const cut = text.slice(0, 150);
  return { headline: `${cut.slice(0, cut.lastIndexOf(' '))}…`, rest: text };
}

/** A sentence's terms: "to 10 years", "7 years/84,000 miles", "no mileage limit". */
const TERMS =
  /\b\d+\s*-?\s*(?:years?|yrs?)\b|\b\d{1,3}(?:,\d{3})+\s*(?:miles|km)\b|\bunlimited\s+(?:miles|mileage)\b|\bno\s+mileage\s+limit/i;
/** A clause that only leads in: "Because of this, Acura is extending…", "Regarding software…". */
const LEAD_IN =
  /^(?:(?:because of this|as a result|therefore|consequently|in addition|additionally|to increase (?:client|customer|owner) confidence)\s*,\s*|(?:regarding|concerning)\s+)/i;
/** Words of a program's name and number: "Special service campaign 20E, supplement #1". */
const LABEL_WORD =
  /^(?:special|supplement(?:al)?|revised|revision|updated?|notice|memo|letter|no|number|re|subject|regarding|campaign|program|action|service|limited|voluntary|customer|satisfaction|product|improvement|warranty|extension|extended|coverage|enhancement|adjustment|the|a|an|of|for|and|on)$/i;

/** The text's sentences, a wide gap ending one too. */
function sentences(text: string): string[] {
  const out: string[] = [];
  for (const part of text.split(/\s{3,}/)) {
    let rest = part.trim();
    while (rest) {
      const end = sentenceEnd(rest);
      if (end < 0) {
        out.push(rest);
        break;
      }
      out.push(rest.slice(0, end).trim());
      rest = rest.slice(end).trim();
    }
  }
  return out;
}

const lead = (text: string) => text.replace(LEAD_IN, '').replace(/^[a-z]/, (c) => c.toUpperCase());

/** Lines that are no subject: a document's headings, notes on the program's progress. */
const NOT_A_SUBJECT =
  /^(?:frequently asked questions|faqs?|questions and answers|information only|added population|phased launch complete|reprogramming resumed|[^.]{0,40}\bis conducting an? (?:[a-z]+\s+){0,2}(?:campaign|program)\.?$)/i;

/**
 * A warranty extension's or free repair's title and the rest, the title
 * saying what it covers. The page says which kind it is where the title does
 * not, so another sentence leads only where it tells more: one with the
 * terms ("American Honda is extending the warranty on the A/C compressor
 * shaft seal … to 10 years"), or one naming the part where the title names
 * none; and where the title is only the program's name and number ("Special
 * service campaign 20E"), its subject ("Rear brake tube"). The maker's own
 * words each way, only their order changed.
 */
export function programSplit(
  clean: string,
  kind: BulletinKind,
): { headline: string; rest: string } {
  const split = bulletinSplit(clean);
  const named = (text: string) => WARRANTY.test(text) || PROGRAM.test(text);
  const parts = (text: string) => bulletinPartsNamed(text).length > 0;
  const all = sentences(clean);
  const stating = all.filter(
    (s) =>
      !DENIED.test(s) &&
      !split.headline.includes(s) &&
      (kind === 'warranty' ? WARRANTY : PROGRAM).test(s),
  );
  const promote = (title: string | undefined) =>
    title && title.length <= 200 && !NOT_A_SUBJECT.test(title)
      ? { headline: lead(title), rest: all.filter((s) => s !== title).join(' ') }
      : undefined;
  const withTerms = stating.find((s) => TERMS.test(s));
  if (!named(split.headline)) {
    return promote(withTerms ?? (parts(split.headline) ? undefined : stating.find(parts))) ?? split;
  }
  // "…is announcing a warranty extension … due to drivability concerns" names
  // no part: the sentence after it names the camshafts and the new terms.
  if (!parts(split.headline) && !TERMS.test(split.headline)) {
    const better = promote(stating.find((s) => TERMS.test(s) && parts(s)));
    if (better) return better;
  }
  const leftOver = split.headline
    .replace(new RegExp(WARRANTY.source, 'gi'), ' ')
    .replace(new RegExp(PROGRAM.source, 'gi'), ' ')
    .split(/[^A-Za-z0-9#]+/)
    .filter((w) => w && !/\d|#/.test(w) && !LABEL_WORD.test(w));
  if (leftOver.length || !split.rest) return split;
  const [subject, ...others] = sentences(split.rest);
  if (!subject || subject.length < 10 || subject.length > 200 || NOT_A_SUBJECT.test(subject)) {
    return split;
  }
  return {
    headline: lead(subject),
    rest: [`${split.headline.replace(/[\s:;,.–-]+$/, '')}.`, ...others].join(' '),
  };
}

/** Titles that name only the kind of document, and notices that a bulletin is gone. */
const SAYS_NOTHING =
  /^(?:service\s*bulletin|dealer\s+message|service\s*news\s+article|(?:honda\s+)?job\s+aid|tech(?:nical)?\s+tip|technical\s+information|service\s+information|bulletin|information|tsb)\.?$/i;
const GONE =
  /\bobsolete\b|\bsuperseded\b|\bexpired\b|no longer active|has been (?:cancelled|canceled|withdrawn|replaced)|\bis replaced by\b/i;
/**
 * The paperwork around a program, filed beside the bulletin that says what it
 * is (owner letters, reimbursement forms, questions and answers, Toyota's
 * dealer, owner and remedy letters, "DL:", "OL:", "RL:"); a summary yet to
 * come; a revision notice; anything about a recall, which the recall section
 * covers, or a U.S. class action settlement.
 */
const PAPERWORK =
  /\b(?:owner\s+\(?re\)?\s*notification|owner\s+notification|reimbursement\s+(?:request\s+)?form|owner\s+letter|dealer\s+(?:letter|notification|notice)|interim\s+notice|q\s*&\s*a|recalls?|settlement|revision\s+notice|dealer\s+packet|region\s+letter|data\s+collection|dealer\s+e-?mail|settled|class\s+action|reason\s+for\s+update|dealer\s+inventory|(?:is|are)\s+(?:searching\s+for|looking\s+for|investigating))\b|summary to be provided|^(?:dl|ol|rl|re|dd)\s*:/i;

/** Whether a summary says what the problem or fix is: not "Service Bulletin", nor an obsolete notice. */
export function bulletinSaysSomething(text: string): boolean {
  const clean = bulletinClean(text);
  if (GONE.test(clean)) return false;
  const { headline } = bulletinSplit(clean);
  // Its opening says what it is about: "…notified NHTSA of a stop sale and safety recall".
  if (PAPERWORK.test(clean.slice(0, 200))) return false;
  if (SAYS_NOTHING.test(headline)) return false;
  // "This bulletin supersedes TSB 25-2301." and nothing else.
  if (clean.length < 80 && /\bsupersedes?\b/i.test(clean)) return false;
  // A short title says enough only where it names a program: "CVT Warranty
  // Extension", not "018-2024 F-150/F-Super Duty".
  const words = headline.split(/\s+/).length;
  return words >= 4 || (words >= 2 && (WARRANTY.test(headline) || PROGRAM.test(headline)));
}

/**
 * The words shops use for the parts NHTSA's complaints are filed under, to
 * tell which parts a bulletin is about: NHTSA's bulletin file names no
 * component. Words that also mean something else ("lock" in "anti-lock",
 * "rack" for a roof rack) are left out or narrowed.
 */
const PART_WORDS: Array<[string[], RegExp]> = [
  [
    ['HEATER, AIR CONDITIONER, ANTIFREEZE'],
    /\b(?:a\/c|air condition(?:er|ing)|hvac|heater core|blower motor|condenser|refrigerant|evaporator)\b/i,
  ],
  [
    ['ELECTRICAL SYSTEM'],
    /\b(?:battery|batteries|electrical|wiring|harness|fuses?|alternator|starter motor|radio|audio|infotainment|touch ?screen|display|bluetooth|navigation|usb|key ?fob|instrument (?:panel|cluster)|ipc|bcm|body control module|12[- ]?v(?:olt)?)\b/i,
  ],
  [
    ['POWER TRAIN'],
    // Not a steering gearbox, nor the A/C compressor's clutch.
    /\b(?:transmissions?|transaxle|cvt|tcm|(?<!(?:steering|\(?eps\)?)\s+)gearbox|power transfer unit|ptu|rear drive module|shift(?:s|ing|er)?|(?<!compressor\s+)clutch|torque converter|drive ?shaft|propeller shaft|axles?|differential|transfer case|cv joint|driveline)\b/i,
  ],
  [
    ['ENGINE', 'ENGINE AND ENGINE COOLING'],
    /\b(?:engines?|ecm|pcm|engine control module|oil consumption|oil leak|misfires?|timing (?:chain|belt)|turbo(?:charger)?s?|pistons?|cylinders?|camshafts?|crankshafts?|rocker arms?|valve cover|head gasket|coolant|radiator|water pump|thermostat|overheat(?:s|ing)?)\b/i,
  ],
  [['AIR BAGS'], /\b(?:air ?bags?|srs|occupant (?:classification|detection)|inflators?)\b/i],
  [['STEERING'], /\b(?:steering|tie rods?)\b/i],
  [
    ['STRUCTURE'],
    /\b(?:frame|doors?|hood|tailgate|liftgate|trunk lid|sunroof|moonroof|bumpers?|fenders?|rust|corrosion|paint|water leaks?|wind noise)\b/i,
  ],
  [
    ['SERVICE BRAKES', 'SERVICE BRAKES, HYDRAULIC', 'SERVICE BRAKES, ELECTRIC'],
    /\b(?:brakes?(?! ?(?:lights?|lamps?))|braking|abs|rotors?|calipers?|brake pads?|master cylinder|brake booster)\b/i,
  ],
  [['PARKING BRAKE'], /\b(?:parking brake|electric park(?:ing)? brake|epb)\b/i],
  [
    ['SUSPENSION'],
    /\b(?:suspension|struts?|shock absorbers?|control arms?|ball joints?|sway bar|stabilizer|springs?|knuckles?|wheel bearings?|hub bearings?|alignment)\b/i,
  ],
  [
    ['VEHICLE SPEED CONTROL'],
    /\b(?:cruise control|accelerat(?:or|ion)|throttle|accelerator pedal)\b/i,
  ],
  [
    [
      'FUEL/PROPULSION SYSTEM',
      'FUEL SYSTEM, GASOLINE',
      'FUEL SYSTEM, DIESEL',
      'FUEL SYSTEM, OTHER',
    ],
    /\b(?:fuel|injectors?|evap|gas cap|def|diesel exhaust fluid|dpf)\b/i,
  ],
  [
    ['FUEL/PROPULSION SYSTEM', 'HYBRID PROPULSION SYSTEM'],
    /\b(?:high[- ]voltage|traction battery|hybrid (?:battery|system)|on-?board charger|charging (?:port|system)|inverter|drive motor)\b/i,
  ],
  [
    ['EXTERIOR LIGHTING'],
    /\b(?:head ?(?:lamps?|lights?)|tail ?(?:lamps?|lights?)|brake (?:lamps?|lights?)|stop (?:lamps?|lights?)|turn signals?|fog (?:lamps?|lights?)|daytime running)\b/i,
  ],
  [
    ['VISIBILITY', 'VISIBILITY/WIPER'],
    /\b(?:wipers?|windshield|washer|defrost(?:er)?|mirrors?)\b/i,
  ],
  [
    ['FORWARD COLLISION AVOIDANCE'],
    /\b(?:forward collision|collision (?:mitigation|warning|avoidance)|automatic emergency braking|aeb|pre-?collision|front radar|radar sensor)\b/i,
  ],
  [['LANE DEPARTURE'], /\b(?:lane (?:departure|keep(?:ing)?|assist|centering)|lka|ldw)\b/i],
  [['TIRES'], /\b(?:tires?|tpms|tire pressure)\b/i],
  [['WHEELS'], /\b(?:lug nuts?|wheel (?:nuts?|covers?|rims?))\b/i],
  [['SEATS'], /\b(?:seats?(?! ?belt)|headrests?|head restraints?)\b/i],
  [['SEAT BELTS'], /\b(?:seat ?belts?|pretensioners?)\b/i],
  [
    ['ELECTRONIC STABILITY CONTROL (ESC)', 'ELECTRONIC STABILITY CONTROL'],
    /\b(?:stability control|esc|vsc|vsa|traction control)\b/i,
  ],
  [
    ['LATCHES/LOCKS/LINKAGES'],
    /\b(?:latch(?:es)?|door locks?|lock actuators?|door handles?|child locks?)\b/i,
  ],
  [
    ['BACK OVER PREVENTION'],
    // The camera, and the sensors and sonar that warn while backing up.
    /\b(?:rear ?view camera|back-?up camera|rear camera|reversing camera|reverse camera|park(?:ing)? (?:assist|aid|sensors?|sonar)|(?:back-?up|reversing|rear) sensors?|clearance sonar|rear cross[- ]traffic)\b/i,
  ],
];

/**
 * The one system behind NHTSA's names for it over the years: "ENGINE AND
 * ENGINE COOLING" became "ENGINE", "VISIBILITY" is also "VISIBILITY/WIPER".
 * A bulletin is filed under each, so a page counts the family once.
 */
export function bulletinPartFamily(part: string): string {
  return PART_WORDS.find(([systems]) => systems.includes(part))?.[0][0] ?? part;
}

/** NHTSA's complaint systems a bulletin's words name ("ENGINE", "POWER TRAIN"), in the map's order. */
export function bulletinPartsNamed(text: string): string[] {
  const parts: string[] = [];
  for (const [systems, words] of PART_WORDS) {
    if (!words.test(text)) continue;
    for (const system of systems) if (!parts.includes(system)) parts.push(system);
  }
  return parts;
}

/** The system a bulletin's component belongs to: "POWER TRAIN" of "POWER TRAIN:AUTOMATIC TRANSMISSION". */
export function bulletinSystem(component: string): string {
  return component.split(':')[0].trim() || 'UNKNOWN OR OTHER';
}

/**
 * The shop's abbreviations, kept in capitals when a summary is put in
 * sentence case. Words that are also plain English ("can", "map", "am") are
 * left out: lowercase reads right for those far more often.
 */
const ABBREVIATIONS = new Set([
  '2WD',
  '4WD',
  'A/C',
  'AC',
  'ABS',
  'ACC',
  'ADAS',
  'AEB',
  'AM/FM',
  'AWD',
  'BCM',
  'BMS',
  'CD',
  'CVT',
  'DC',
  'DEF',
  'DPF',
  'DTC',
  'DTCS',
  'DVD',
  'ECM',
  'ECU',
  'EGR',
  'EPS',
  'ESC',
  'EV',
  'EVAP',
  'FCW',
  'FWD',
  'GPS',
  'HEV',
  'HID',
  'HUD',
  'HV',
  'HVAC',
  'IPC',
  'LCD',
  'LED',
  'MIL',
  'NHTSA',
  'OBD',
  'OEM',
  'PCM',
  'PCV',
  'PHEV',
  'RPM',
  'RWD',
  'SCR',
  'SRS',
  'SUV',
  'TCM',
  'TIPM',
  'TPMS',
  'TSB',
  'U.S.',
  'USA',
  'USB',
  'VIN',
  'VSA',
  'VSC',
]);

/**
 * A bulletin's summary in sentence case where NHTSA has it in capitals:
 * "SOME 2016 CIVIC VEHICLES MAY HAVE A CVT JUDDER. REPROGRAM THE PCM." reads
 * "Some 2016 Civic vehicles may have a CVT judder. Reprogram the PCM." Codes
 * and numbers ("P0420", "19-001", "2.0L") and the shop's abbreviations stay
 * as written; `names` (the make and model) keep their own spelling.
 */
export function bulletinText(text: string, names: string[] = []): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (/[a-z]/.test(clean)) return clean;
  const spelled = new Map(
    names
      .flatMap((name) => name.split(/\s+/))
      .filter(Boolean)
      .map((word) => [word.toUpperCase(), word]),
  );
  const words = clean.replace(/[A-Z0-9][A-Z0-9/'.&+-]*/g, (word) => {
    const bare = word.replace(/[.,;:]+$/, '');
    const tail = word.slice(bare.length);
    const name = spelled.get(bare);
    if (name) return name + tail;
    if (/\d/.test(bare) || ABBREVIATIONS.has(bare)) return word;
    // "CVT/TCM": each piece the shop's abbreviation.
    if (bare.includes('/') && bare.split('/').every((piece) => ABBREVIATIONS.has(piece))) {
      return word;
    }
    return word.toLowerCase();
  });
  return words
    .replace(/\bi\b/g, 'I')
    .replace(
      /(^|[.!?]\s+)([a-z])/g,
      (_, lead: string, letter: string) => lead + letter.toUpperCase(),
    );
}
