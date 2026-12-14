/**
 * French searches, read in the English the query reader knows. "VUS hybride"
 * was respelt as "vue hybrid" and listed Saturn Vues; "berline hybride",
 * "camionnette" and "voiture électrique pas chère" found nothing.
 *
 * Only a query with a word no English search uses is read as French ("vus",
 * "berline", "pour"), so "camry le" keeps its trim. No word translated names a
 * car on file: "rapide" is an Aston Martin, so only "plus rapide" is the
 * fastest, and "cabriolet" and "coupé" are left to the names that carry them.
 * A test checks each. Accents are optional: "electrique" reads as "électrique".
 */

/** The patterns' letters, with or without their accents. */
const ACCENTED: Record<string, string> = {
  a: '[aàâä]',
  c: '[cç]',
  e: '[eéèêë]',
  i: '[iîï]',
  o: '[oôö]',
  u: '[uùûü]',
};
const fold = (pattern: string) =>
  pattern.replace(/\\.|[aceiou]/g, (ch) => ACCENTED[ch] ?? ch).replace(/'/g, "['’]");
const word = (pattern: string, flags = 'giu') =>
  new RegExp(String.raw`(?<![\p{L}\d])(?:${fold(pattern)})(?![\p{L}\d])`, flags);

/** Words no English search uses. */
const FRENCH_MARKERS = word(
  [
    'vus',
    'berlines?',
    'hybrides?',
    'electriques?',
    'camionnettes?',
    'camions?',
    '(?:mini-?)?fourgonnettes?',
    'voitures?',
    'vehicules?',
    'multisegments?',
    'decapotables?',
    'familiales?',
    'hayon',
    'rechargeables?',
    'integrale?',
    'manuelles?',
    'automatiques?',
    'fiables?',
    'fiabilite',
    'securitaires?',
    'chere?s?',
    'abordables?',
    'moins',
    'sous',
    'entre',
    'pour',
    'avec',
    'une',
    'tres',
    'quel(?:le)?s?',
    'hivers?',
    'neige',
    'remorquage',
    'usagee?s?',
    'neuve?s?',
    'neufs?',
    'rappels?',
    'problemes?',
    'plaintes?',
    'annees',
    'eviter',
    'comme',
    'contre',
    'semblables?',
    'similaires?',
    'rivaux',
    'autonomie',
    'chevaux',
    'portes',
    'places',
    'rangees',
    'sieges',
    'grosse?s?',
    'meilleure?s?',
    'puissante?s?',
    'economiques?',
    'consommation',
    'volee?s?',
    'conducteurs?',
    'famille',
    'luxueu(?:x|se|ses)',
    'bagnoles?',
    'sportives?',
    'cherche',
  ].join('|'),
  'iu',
);

const NUMBERS: Record<string, string> = {
  deux: '2',
  trois: '3',
  quatre: '4',
  cinq: '5',
  six: '6',
  sept: '7',
  huit: '8',
};

/**
 * French, then the English it reads as, in order: a phrase before the words
 * in it ("moins cher" before "moins de", "sous-compacte" before "sous").
 */
const TABLE: ReadonlyArray<readonly [string, string]> = [
  // With a number.
  [String.raw`(\d+)\s*(?:ch|cv|chevaux)`, '$1 hp'],
  [String.raw`(\d+)\s*(?:places|passagers)`, '$1 seats'],
  [String.raw`(\d+)\s*portes`, '$1 door'],
  [String.raw`(\d+)\s*rangees(?:\s+de\s+sieges)?`, '$1 row'],
  [String.raw`(\d+)\s*cylindres`, '$1 cylinder'],
  [String.raw`entre\s+(\S.*?)\s+et`, 'between $1 and'],
  // The price.
  ['moins chere?s?', 'cheapest'],
  ['pas chere?s?|bon marche|abordables?|peu couteu(?:x|se|ses)', 'cheap'],
  ['sous-?compacte?s?', 'subcompact'],
  ["moins de|en bas de|en dessous de|au plus|jusqu'a|sous", 'under'],
  ['plus de|au-?dessus de|au moins', 'over'],
  // The kind of car.
  ['compactes?', 'compact'],
  ['intermediaires?', 'midsize'],
  ['pleine grandeur', 'full-size'],
  ['vehicules? utilitaires? sport|vus', 'suv'],
  ['multisegments?', 'crossover'],
  ['berlines?', 'sedan'],
  ['decapotables?', 'convertible'],
  ['(?:voitures?|autos?|vehicules?) familia(?:le|les|l|ux)', 'family car'],
  ['familiales?', 'wagon'],
  ['(?:a )?hayon|bicorps', 'hatchback'],
  ['mini-?fourgonnettes?|fourgonnettes?', 'minivan'],
  ['fourgons?', 'van'],
  ['camionnettes?', 'pickup'],
  ['camions?', 'truck'],
  ['voitures? (?:de )?sport|voitures? sportives?|sportives?', 'sports car'],
  ['(?:voitures? )?de luxe|haut de gamme|luxueu(?:x|se|ses)|luxe', 'luxury'],
  [
    'premiere (?:voiture|auto)|premier (?:vehicule|char)|(?:jeunes?|nouveaux?) conducteurs?',
    'first car',
  ],
  // Not "automobile": RUF Automobile is a make, and the reader takes it as filler.
  ['voitures?|vehicules?|bagnoles?|chars?', 'car'],
  // How it runs.
  ['hybrides? (?:rechargeables?|branchables?)', 'plug-in hybrid'],
  ['hybrides?', 'hybrid'],
  ['(?:100 ?%|tout) electriques?|electriques?', 'electric'],
  ['(?:a )?essence', 'gas'],
  ['traction integrale|rouage integral|transmission integrale|4 roues motrices|integrale?', 'awd'],
  ['traction avant', 'fwd'],
  ['traction arriere|propulsion', 'rwd'],
  ['(?:boite|transmission) manuelle|manuelles?|manuel', 'manual'],
  ['(?:boite|transmission) automatique|automatiques?', 'automatic'],
  ['(?:grande |longue )?autonomie', 'long range'],
  // What it is like.
  ['plus fiables?', 'most reliable'],
  ['fiables?', 'reliable'],
  ['fiabilite', 'reliability'],
  ['plus securitaires?|plus sure?s?', 'safest'],
  ['securitaires?', 'safe'],
  ['securite', 'safety'],
  ['plus rapides?', 'fastest'],
  ['plus puissante?s?', 'most powerful'],
  ['puissante?s?', 'powerful'],
  [
    'plus economiques?|econome?s? en (?:essence|carburant)|faible consommation|consomme peu',
    'most economical',
  ],
  ['economiques?', 'economical'],
  ['plus recente?s?', 'newest'],
  ['plus grande?s?|plus gros(?:se|ses)?|gros(?:se|ses)?', 'big'],
  ['plus petite?s?|petite?s?', 'small'],
  ['meilleure?s?', 'best'],
  ['bonne?s?|bons?', 'good'],
  ['moins volee?s?', 'least stolen'],
  ['plus volee?s?|volee?s?', 'most stolen'],
  ['vols?', 'theft'],
  // What it is for.
  ["(?:pour )?l'hiver|d'hiver|hivers?", 'winter'],
  ['neige', 'snow'],
  ['remorquage|remorquer|roulottes?', 'towing'],
  ['neuve?s?|neufs?', 'new'],
  ["usagee?s?|d'occasion|seconde main", 'used'],
  // Its records.
  ['sans rappels?', 'no recalls'],
  ['rappels?', 'recalls'],
  ['problemes?', 'problems'],
  ['plaintes?', 'complaints'],
  ['defauts?|defectuosites?', 'defects'],
  ['(?:annees|modeles) a (?:eviter|fuir)|pires annees|mauvaises annees', 'years to avoid'],
  // Against other cars.
  ['semblables? (?:a|au|aux)|similaires? (?:a|au|aux)|comparables? (?:a|au|aux)', 'similar to'],
  ['rivaux (?:de|du|des)|rivales? (?:de|du|des)|concurrente?s? (?:de|du|des)', 'rivals of'],
  ['alternatives? (?:a|au|aux)', 'alternatives to'],
  ['comme', 'like'],
  ['contre|face a', 'vs'],
];

export const FRENCH_PHRASES = TABLE.map(([french, english]) => [word(french), english] as const);

/**
 * French puts the size after the kind ("VUS compact"); the reader's classes
 * take it before ("compact suv"), and "suv compact" read as compact vehicles.
 */
const SIZE_AFTER_KIND =
  /\b(suv|sedan|pickup|truck|minivan|wagon|hatchback|crossover|convertible|van|car)\s+(subcompact|compact|midsize|full-size|small|big|luxury|family)\b/g;

/** "l'hiver", "d'occasion" once the phrases are read. */
const ELISION = new RegExp(String.raw`(?<![\p{L}\d])(?:[dljnmst]|q[uùûü])['’]`, 'giu');

/** Words that carry no search meaning in French; "le" goes too, though it is a trim. */
const FRENCH_STOP_WORDS = word(
  [
    'le',
    'la',
    'les',
    'un',
    'une',
    'des',
    'du',
    'de',
    'au',
    'aux',
    'a',
    'en',
    'et',
    'ou',
    'pour',
    'avec',
    'dans',
    'sur',
    'par',
    'chez',
    'qui',
    'que',
    'quoi',
    'quel(?:le)?s?',
    'mon',
    'ma',
    'mes',
    'notre',
    'nos',
    'votre',
    'vos',
    'son',
    'sa',
    'ses',
    'leur',
    'leurs',
    'est',
    'sont',
    'tres',
    'plus',
    'je',
    'cherche',
    'recherche',
    'veux',
    'voudrais',
    'besoin',
    'acheter',
    'trouver',
    'il',
    'elle',
    'on',
    'nous',
    'vous',
  ].join('|'),
);

export interface FrenchReading {
  /** The query in the English the reader knows, or as typed when it is not French. */
  text: string;
  /** Each English word read from French, with the French it was read from. */
  typed: Map<string, string>;
}

export function readFrench(query: string): FrenchReading {
  const typed = new Map<string, string>();
  if (!FRENCH_MARKERS.test(query)) return { text: query, typed };
  let text = query
    .replace(/[\u00a0\u202f]/g, ' ')
    // "7,5 L/100 km": a decimal comma.
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(word(Object.keys(NUMBERS).join('|')), (n) => NUMBERS[n.toLowerCase()] ?? n);
  for (const [re, english] of FRENCH_PHRASES) {
    text = text.replace(re, (match: string, ...groups: unknown[]) => {
      const read = english.replace(/\$(\d)/g, (_, n: string) => String(groups[Number(n) - 1]));
      for (const w of read.split(' ')) {
        if (!/^\d/.test(w) && !typed.has(w)) typed.set(w, match.trim());
      }
      return ` ${read} `;
    });
  }
  text = text
    .replace(ELISION, '')
    .replace(FRENCH_STOP_WORDS, ' ')
    .replace(/\s+/g, ' ')
    .replace(SIZE_AFTER_KIND, '$2 $1')
    .trim();
  return { text, typed };
}
