import type { FuelType } from '../types/car.types.js';
import { lastItem } from './last.js';
import type { Wording } from './wording.js';

/**
 * Which powertrains a recall is for, from the scope Transport Canada's notice
 * opens with: "On certain RAV4 Prime models, …", "Certain Focus Electric
 * vehicles …", "On certain hybrid and plug-in hybrid vehicles, …". Recalls are
 * filed by model and year, so the gasoline 2021 RAV4's page listed three that
 * were for the RAV4 Prime alone.
 *
 * Read from the opening only, and every powertrain it names: "On certain
 * vehicles equipped with electric power steering" names none, so it is for
 * all; "a diesel or V-10 engine" names two.
 */
export type RecallPowertrain =
  'gasoline' | 'diesel' | 'hybrid' | 'plug-in hybrid' | 'electric' | 'natural gas';

const PLUG_IN =
  /\bplug-in(?: hybrid)?(?: electric)?\b|\bPHEVs?\b|\b(?:RAV4|Prius) Prime\b|\b4xe\b/gi;
const HYBRID = /\bhybrid\b|\bHEVs?\b/i;
const ELECTRIC =
  /\b(?:battery[- ])?electric (?:vehicles?|models?|versions?|trucks?|SUVs?|cars?)\b|\belectric (?=(?:and|or) )|\(electric\)|\b[A-Z][\w-]* Electric\b|\bEVs?\b|\bBEVs?\b/;
const DIESEL = /\bdiesel\b/i;
const NATURAL_GAS = /\bnatural gas\b|\bCNG\b|\bpropane\b|\bbi-fuel\b/i;
const GASOLINE = /\bgas(?:oline)?\b|\bV-?(?:6|8|10|12)\b|\bpetrol\b/i;

/** The notice's opening: up to its first comma or full stop, after any "Issue:" heading. */
function opening(summary: string): string {
  const text = summary.replace(/^\s*issue\s*:\s*/i, '').trim();
  return text.split(/[.,;]/)[0] ?? '';
}

/**
 * A note that narrows the recall, wherever it stands: "Note: This recall only
 * affects plug-in hybrid (PHEV) models." The 2026 RAV4's notice opens "Under
 * certain conditions", so every 2026 RAV4 listed a recall for the plug-in
 * alone. A note can narrow one model of several, or some years: "For the
 * Santa Fe model, this recall only affects the hybrid model. For the Palisade
 * model, both gas and hybrid models are affected."
 */
const NARROWING =
  /\b(?:only\s+(?:affects?|applies\s+to|involves?|concerns?)|applies\s+only\s+to|affects\s+only)\s+(.+)/i;

interface Narrowing {
  powertrains: RecallPowertrain[];
  /** The models and years its sentence opens with ("For the 2026 model year Santa Fe, …"); none for all. */
  models: string[];
  years: number[];
}

/** The notes narrowing a recall to some powertrains, each with the models and years it is for. */
function narrowings(summary: string): Narrowing[] {
  const found: Narrowing[] = [];
  for (const sentence of summary.split(/(?<=[.!?])\s+|\n/)) {
    const hit = NARROWING.exec(sentence);
    // "only affects vehicles not equipped with the hybrid" names the hybrid to leave it out.
    const powertrains =
      hit && !/\b(?:without|except|excluding|not|non(?=-)|other than)\b/i.test(hit[1])
        ? powertrainsIn(hit[1])
        : [];
    if (!hit || !powertrains.length) continue;
    const forWhom = /\bfor\s+(?:the\s+)?([^,]+),/i.exec(sentence.slice(0, hit.index))?.[1] ?? '';
    const years: number[] = [];
    for (const [, from, to = from] of forWhom.matchAll(/\b(\d{4})(?:\s*-\s*(\d{4}))?\b/g)) {
      for (let year = Number(from); year <= Number(to); year++) years.push(year);
    }
    const models = forWhom
      .replace(
        /\b\d{4}(?:\s*-\s*\d{4})?\b|\b(?:model\s+years?|models?|versions?|vehicles?|listed|the)\b/gi,
        ' ',
      )
      .split(/,|\band\b/i)
      .map((name) => name.trim())
      .filter(Boolean);
    found.push({ powertrains, models, years });
  }
  return found;
}

/** A name to match on: "F-150" is EPA's "F150", and "Caravan/Grand Caravan" holds "Grand Caravan". */
function plainName(text: string): string {
  return ` ${text
    .toLowerCase()
    .replace(/-/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()} `;
}

/** A word that, after a model's name, names another model: the Ioniq 5, the Range Rover Sport. */
const ANOTHER_MODEL = /^(?:\d+|sport|velar|evoque|cross|mach)$/;

/**
 * Whether a note is for this car: its year among the note's, its name holding
 * one of the note's models. Where unsure, it is not, and the recall stays.
 */
function covers(note: Narrowing, car: Partial<RecallCar>): boolean {
  if (note.years.length && !(car.year != null && note.years.includes(car.year))) return false;
  if (!note.models.length) return true;
  if (!car.model) return false;
  const name = plainName(`${car.make ?? ''} ${car.model}`);
  return note.models.some((model) => {
    const words = plainName(model);
    const at = name.indexOf(words);
    return at >= 0 && !ANOTHER_MODEL.test(name.slice(at + words.length).split(' ')[0]);
  });
}

/**
 * The powertrains a recall is for: those a note narrowing it names, where the
 * note is for this car, else those its opening names. None means it is for
 * every one.
 */
export function recallPowertrains(
  summary: string,
  car: Partial<RecallCar> = {},
): RecallPowertrain[] {
  const note = narrowings(summary).find((narrowing) => covers(narrowing, car));
  if (note) return note.powertrains;
  const scope = opening(summary);
  return /\b(?:certain|some|all)\b/i.test(scope) ? powertrainsIn(scope) : [];
}

/** The powertrains a scope names: "certain hybrid and plug-in hybrid vehicles". */
function powertrainsIn(scope: string): RecallPowertrain[] {
  const found: RecallPowertrain[] = [];
  if (PLUG_IN.test(scope)) found.push('plug-in hybrid');
  PLUG_IN.lastIndex = 0;
  // What is left once the plug-in hybrids are named: "hybrid and plug-in hybrid".
  const rest = scope.replace(PLUG_IN, ' ');
  if (HYBRID.test(rest)) found.push('hybrid');
  // "hybrid electric vehicles (HEV)" are hybrids, not electric cars.
  const notHybrid = rest.replace(/\bhybrid electric\b/gi, ' ');
  if (ELECTRIC.test(notHybrid)) found.push('electric');
  if (DIESEL.test(scope)) found.push('diesel');
  if (NATURAL_GAS.test(scope)) found.push('natural gas');
  if (GASOLINE.test(scope.replace(NATURAL_GAS, ' '))) found.push('gasoline');
  return found;
}

/** A car as a recall's scope is read against it: its powertrain, and its name and year for a note naming them. */
export interface RecallCar {
  fuelType: FuelType;
  mildHybrid?: boolean;
  make?: string;
  model?: string;
  year?: number;
}

export function recallCar(car: {
  make: string;
  model: string;
  year: number;
  engine: { fuelType: FuelType; mildHybrid?: boolean };
}): RecallCar {
  return {
    fuelType: car.engine.fuelType,
    mildHybrid: car.engine.mildHybrid,
    make: car.make,
    model: car.model,
    year: car.year,
  };
}

/**
 * Whether a recall for those powertrains can cover a car with this one. Only a
 * scope that plainly leaves the car out says no: a plug-in hybrid can be among
 * "hybrid" or "electric vehicles", a mild hybrid among "hybrid" ones, a hybrid
 * has a gasoline engine (a V6 Highlander Hybrid's "V6 engine"), and hydrogen
 * and natural-gas cars are never ruled out.
 */
export function recallCanApply(
  powertrains: RecallPowertrain[],
  car: { fuelType: FuelType; mildHybrid?: boolean },
): boolean {
  if (!powertrains.length) return true;
  const has = (p: RecallPowertrain) => powertrains.includes(p);
  switch (car.fuelType) {
    case 'gasoline':
      return has('gasoline') || (!!car.mildHybrid && has('hybrid'));
    case 'diesel':
      return has('diesel');
    case 'hybrid':
      return has('hybrid') || has('gasoline');
    case 'plug-in hybrid':
      return has('plug-in hybrid') || has('hybrid') || has('electric') || has('gasoline');
    case 'electric':
      return has('electric');
    default:
      return true;
  }
}

function powertrainName(powertrain: RecallPowertrain, { t }: Wording): string {
  switch (powertrain) {
    case 'gasoline':
      return t('gasoline engines');
    case 'diesel':
      return t('diesel engines');
    case 'hybrid':
      return t('the hybrid');
    case 'plug-in hybrid':
      return t('the plug-in hybrid');
    case 'electric':
      return t('the electric version');
    case 'natural gas':
      return t('natural-gas versions');
  }
}

/** "the plug-in hybrid", "the hybrid and the plug-in hybrid": who a recall for other versions is for. */
export function powertrainNames(powertrains: RecallPowertrain[], w: Wording): string {
  const names = powertrains.map((p) => powertrainName(p, w));
  return names.length <= 1
    ? (names[0] ?? '')
    : w.t('{head} and {tail}', { head: names.slice(0, -1).join(', '), tail: lastItem(names)! });
}

/**
 * A model year's recalls split by whether they can cover this car: those for
 * another powertrain alone (the RAV4 Prime's, on a gasoline RAV4) apart.
 */
export function splitRecalls<T extends { summary: string }>(
  recalls: T[],
  car: RecallCar,
): { applies: T[]; other: Array<{ recall: T; powertrains: RecallPowertrain[] }> } {
  const applies: T[] = [];
  const other: Array<{ recall: T; powertrains: RecallPowertrain[] }> = [];
  for (const recall of recalls) {
    const powertrains = recallPowertrains(recall.summary, car);
    if (recallCanApply(powertrains, car)) applies.push(recall);
    else other.push({ recall, powertrains });
  }
  return { applies, other };
}

/**
 * Which powertrains an NHTSA investigation is for, from its component and
 * subject: "FUEL SYSTEM, DIESEL" (the 2014 Grand Cherokee's EcoDiesel fuel
 * pump, filed under every Grand Cherokee), "HYBRID PROPULSION SYSTEM",
 * "Electric Vehicle Battery Fires", and pedestrian alert sounds, which only
 * hybrids and electric cars make. None for the rest: they can be any.
 */
export function investigationPowertrains(inv: {
  component: string;
  subject: string;
}): RecallPowertrain[] {
  const component = inv.component.toUpperCase();
  if (/\bDIESEL\b/.test(component) || /\b(?:eco)?diesel\b/i.test(inv.subject)) return ['diesel'];
  if (/\bHYBRID PROPULSION\b/.test(component)) return ['hybrid', 'plug-in hybrid'];
  if (/\bpedestrian alert\b|\bquiet vehicle/i.test(inv.subject)) {
    return ['hybrid', 'plug-in hybrid', 'electric'];
  }
  if (/\belectric vehicle\b|\bEV battery\b|\bBEV\b/i.test(inv.subject)) {
    return ['electric', 'plug-in hybrid'];
  }
  return [];
}

/** A model year's investigations split by whether they can cover this car. */
export function splitInvestigations<T extends { component: string; subject: string }>(
  investigations: T[],
  car: { fuelType: FuelType; mildHybrid?: boolean },
): { applies: T[]; other: T[] } {
  const applies: T[] = [];
  const other: T[] = [];
  for (const inv of investigations) {
    (recallCanApply(investigationPowertrains(inv), car) ? applies : other).push(inv);
  }
  return { applies, other };
}
