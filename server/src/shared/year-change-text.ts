import type { EngineSpec, FuelType, GearboxSpec, YearChange } from '../types/car.types.js';

/**
 * How a model year's changes (services/year-changes.ts) are said: in the
 * app's language through its t(), and in English on the pages the server
 * renders, from the same words. Their French is in the client's dictionary,
 * whose coverage test reads this file.
 */
export interface Wording {
  t(text: string, vars?: Record<string, string | number>): string;
  /** A size in litres as the reader writes it: "1.5", or "1,5". */
  litres(value: number): string;
}

/** English, for the pages the server renders. */
export const ENGLISH: Wording = {
  t: (text, vars) =>
    text.replace(/\{(\w+)\}/g, (match, key: string) =>
      vars && key in vars ? String(vars[key]) : match,
    ),
  litres: (value) => value.toFixed(1),
};

export function fuelName(fuel: FuelType, { t }: Wording): string {
  switch (fuel) {
    case 'gasoline':
      return t('Gasoline');
    case 'diesel':
      return t('Diesel');
    case 'electric':
      return t('Electric');
    case 'hybrid':
      return t('Hybrid');
    case 'plug-in hybrid':
      return t('Plug-In Hybrid');
    case 'hydrogen':
      return t('Hydrogen Fuel Cell');
    case 'natural gas':
      return t('Natural Gas (CNG)');
  }
}

/** "1.5L turbo 4-cylinder". */
export function engineName(engine: EngineSpec, { t, litres }: Wording): string {
  const vars = { litres: litres(engine.litres), cylinders: engine.cylinders };
  switch (engine.aspiration) {
    case 'turbocharged':
      return t('{litres}L turbo {cylinders}-cylinder', vars);
    case 'supercharged':
      return t('{litres}L supercharged {cylinders}-cylinder', vars);
    case 'turbocharged and supercharged':
      return t('{litres}L turbo and supercharged {cylinders}-cylinder', vars);
    default:
      return t('{litres}L {cylinders}-cylinder', vars);
  }
}

/** "CVT", "8-speed automatic". */
export function gearboxName(gearbox: GearboxSpec, { t }: Wording): string {
  const vars = { speeds: gearbox.speeds ?? '' };
  switch (gearbox.type) {
    case 'cvt':
      return 'CVT';
    case 'manual':
      return t('{speeds}-speed manual', vars);
    case 'automated-manual':
      return t('{speeds}-speed automated manual', vars);
    default:
      return t('{speeds}-speed automatic', vars);
  }
}

type Offered = Exclude<YearChange, { kind: 'generation' } | { kind: 'standard' }>;

function nameOf(change: Offered, side: 'now' | 'was', w: Wording): string {
  switch (change.kind) {
    case 'fuel':
      return fuelName(change[side]!, w);
    case 'engine':
      return engineName(change[side]!, w);
    case 'gearbox':
      return gearboxName(change[side]!, w);
    case 'drive':
      // As the site writes drive everywhere, in either language.
      return change[side]!;
  }
}

const fuelOf = (change: Offered) =>
  change.kind === 'engine' || change.kind === 'gearbox' ? change.fuel : undefined;
const sideOf = (change: Offered) =>
  change.now !== undefined && change.was !== undefined
    ? 'both'
    : change.now !== undefined
      ? 'now'
      : 'was';

const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * A model year's changes as a reader sees them, in order, things of one kind
 * added or dropped together: "1.5L turbo 4-cylinder, 2.0L 4-cylinder added".
 * `fuels` are the year's: an engine or gearbox of a fuel besides gasoline is
 * said with its fuel where the year has several ("Hybrid: CVT added"), and
 * one change to several fuels once ("Hybrid, Plug-In Hybrid: …").
 */
export function yearChangeFacts(changes: YearChange[], fuels: FuelType[], w: Wording): string[] {
  const facts: Array<{ text: string; fuels: string[] }> = [];
  const say = (text: string, fuel?: FuelType) => {
    const named = fuel && fuel !== 'gasoline' && fuels.length > 1 ? fuelName(fuel, w) : null;
    const last = facts[facts.length - 1];
    if (named && last?.text === text && last.fuels.length) last.fuels.push(named);
    else facts.push({ text, fuels: named ? [named] : [] });
  };
  const standard = changes.filter((change) => change.kind === 'standard');
  for (let i = 0; i < changes.length;) {
    const change = changes[i];
    if (change.kind === 'generation') {
      say(w.t('New generation'));
      i++;
      continue;
    }
    if (change.kind === 'standard') {
      if (change === standard[0]) {
        say(
          standard.length > 1
            ? w.t('Forward collision and lane departure warnings made standard')
            : change.feature === 'fcw'
              ? w.t('Forward collision warning made standard')
              : w.t('Lane departure warning made standard'),
        );
      }
      i++;
      continue;
    }
    const side = sideOf(change);
    if (side === 'both') {
      say(
        w.t('{now} (was {was})', { now: nameOf(change, 'now', w), was: nameOf(change, 'was', w) }),
        fuelOf(change),
      );
      i++;
      continue;
    }
    const names: string[] = [];
    for (; i < changes.length; i++) {
      const next = changes[i];
      if (next.kind !== change.kind || fuelOf(next) !== fuelOf(change) || sideOf(next) !== side) {
        break;
      }
      names.push(nameOf(next, side, w));
    }
    const list = names.join(', ');
    say(
      side === 'now' ? w.t('{list} added', { list }) : w.t('{list} dropped', { list }),
      fuelOf(change),
    );
  }
  return facts.map(({ text, fuels: named }) =>
    capitalized(
      named.length ? w.t('{fuel}: {fact}', { fuel: named.join(', '), fact: text }) : text,
    ),
  );
}

/** The engines, or gearboxes, a model year's changes name as new to the model. */
export function newPartNames(
  changes: YearChange[] | undefined,
  part: 'engine' | 'gearbox',
  w: Wording,
): string[] {
  return (changes ?? []).flatMap((change) => {
    if (part === 'engine' && change.kind === 'engine' && change.now) {
      return [engineName(change.now, w)];
    }
    if (part === 'gearbox' && change.kind === 'gearbox' && change.now) {
      return [gearboxName(change.now, w)];
    }
    return [];
  });
}
