/**
 * What a recall notice tells owners to do until the repair, where it says more
 * than "see a dealer": not to drive the car ("Ford advises you not to drive
 * your vehicle until the recall repairs are complete"), or to park it outside,
 * away from buildings, for a fire risk ("Kia advises that you should park your
 * vehicle outdoors and away from other vehicles or structures"). Conditional
 * where the notice says when ("If the steering wheel feels loose, you should
 * stop using the vehicle"): then it is something to watch for, not an order.
 *
 * Read from the notice in English, where makers word these advisories the same
 * few ways; a notice that says neither gets none. The sentence is the French
 * notice's where that is given, for a page in French to quote.
 */
export interface RecallWarning {
  kind: 'stop' | 'park';
  /** Only in a case the notice names: "If you notice…". */
  conditional: boolean;
  /** The notice's sentence that says it. */
  sentence: string;
}

const VEHICLE = String.raw`(?:the|their|this|these|your|affected) (?:vehicles?|cars?|trucks?|motorcycles?)`;

const STOP = new RegExp(
  [
    String.raw`\bdo[- ]not[- ]drive\b`,
    String.raw`\b(?:stop|cease) driving\b`,
    String.raw`\b(?:stop|cease) (?:using|operating) ${VEHICLE}\b`,
    // Not "not drive the vehicle in sport mode": a part of how it is driven.
    String.raw`\bnot (?:to )?(?:drive|operate) ${VEHICLE}\b(?!\s+(?:in|on|with|while|at|above|over)\b)`,
    // Not "not be driven on race tracks".
    String.raw`\b(?:should|must) not be (?:driven|operated)\b(?!\s+on\b)`,
  ].join('|'),
  'i',
);

const PLACE = String.raw`(?:the |their |your |affected )?(?:vehicles? |cars? |trucks? )?`;

const PARK = new RegExp(
  [
    String.raw`\bpark(?:ed|ing)? ${PLACE}(?:outside|outdoors)\b`,
    String.raw`\bpark(?:ed|ing)? ${PLACE}away from (?:other vehicles|structures|buildings|homes|houses|garages)\b`,
    String.raw`\bnot (?:be )?park(?:ed)? ${PLACE}(?:inside|indoors|in (?:a |the )?garages?)\b`,
  ].join('|'),
  'i',
);

const VEHICULE = String.raw`(?:le|les|leurs?|votre|vos|son|ce|ces) (?:véhicule|voiture|camion|motocyclette)s?`;

/** The same orders as Transport Canada words them in French. */
const IN_FRENCH: Record<RecallWarning['kind'], RegExp> = {
  stop: new RegExp(
    [
      String.raw`\binterdiction de conduire\b`,
      String.raw`\b(?:pas|plus|cesser(?: immédiatement)? de|arrêter de) conduire ${VEHICULE}`,
      String.raw`\b(?:pas|plus|cesser(?: immédiatement)? d[’']|arrêter d[’']) ?utiliser ${VEHICULE}`,
    ].join('|'),
    'i',
  ),
  park: new RegExp(
    [
      String.raw`\b(?:stationn|gar)(?:er|ez|ent)(?: ${VEHICULE})? (?:à l[’']extérieur|dehors|loin d|à l[’']écart d)`,
      String.raw`\bne pas (?:stationn|gar)er(?: ${VEHICULE})? (?:dans|à l[’']intérieur)`,
    ].join('|'),
    'i',
  ),
};

/** A notice's sentences, its "Issue:"-style headings left out. */
function sentences(summary: string): string[] {
  return summary
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+(?=[A-ZÀ-Ý0-9"“«(])/)
    .map((sentence) =>
      sentence
        .replace(
          /^(?:issue|safety risk|corrective actions?|correction|note|remedy|problème|risques? pour la sécurité|mesures? correctives?|remarque|nota)\s*:\s*/i,
          '',
        )
        .trim(),
    )
    .filter(Boolean);
}

/** The strongest thing a recall notice tells owners to do meanwhile, if it says one. */
export function recallWarning(summary: string, french?: string): RecallWarning | null {
  const warning = warningIn(summary);
  if (!warning || !french) return warning;
  const said = sentences(french).find((sentence) => IN_FRENCH[warning.kind].test(sentence));
  return said ? { ...warning, sentence: said } : warning;
}

function warningIn(summary: string): RecallWarning | null {
  const all = sentences(summary);
  // An order beats a case to watch for; not driving beats parking outside.
  let found: RecallWarning | null = null;
  for (const [kind, pattern] of [
    ['stop', STOP],
    ['park', PARK],
  ] as const) {
    for (const sentence of all) {
      if (!pattern.test(sentence)) continue;
      const warning = { kind, conditional: /\bif\b/i.test(sentence), sentence };
      if (!warning.conditional) return warning;
      found ??= warning;
    }
  }
  return found;
}
