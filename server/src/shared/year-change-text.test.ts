import { describe, expect, it } from 'vitest';
import { newPartNames, yearChangeFacts } from './year-change-text.js';
import { ENGLISH, type Wording } from './wording.js';
import type { YearChange } from '../types/car.types.js';

describe('a model year’s changes in words', () => {
  it('says one in place of another, and things of a kind added or dropped together', () => {
    const changes: YearChange[] = [
      { kind: 'generation' },
      { kind: 'fuel', was: 'hybrid' },
      { kind: 'fuel', was: 'natural gas' },
      {
        kind: 'engine',
        fuel: 'gasoline',
        now: { litres: 1.5, cylinders: 4, aspiration: 'turbocharged' },
      },
      { kind: 'engine', fuel: 'gasoline', now: { litres: 2, cylinders: 4 } },
      { kind: 'engine', fuel: 'gasoline', was: { litres: 1.8, cylinders: 4 } },
      {
        kind: 'gearbox',
        fuel: 'gasoline',
        now: { type: 'cvt' },
        was: { type: 'automatic', speeds: 5 },
      },
      { kind: 'drive', now: 'AWD' },
    ];
    expect(yearChangeFacts(changes, ['gasoline'], ENGLISH)).toEqual([
      'New generation',
      'Hybrid, Natural Gas (CNG) dropped',
      '1.5L turbo 4-cylinder, 2.0L 4-cylinder added',
      '1.8L 4-cylinder dropped',
      'CVT (was 5-speed automatic)',
      'AWD added',
    ]);
  });

  it('names the fuel of a change besides gasoline, once for several', () => {
    const engine = { now: { litres: 2, cylinders: 4 }, was: { litres: 1.8, cylinders: 4 } };
    const changes: YearChange[] = [
      { kind: 'engine', fuel: 'hybrid', ...engine },
      { kind: 'engine', fuel: 'plug-in hybrid', ...engine },
      { kind: 'gearbox', fuel: 'gasoline', now: { type: 'automated-manual', speeds: 6 } },
    ];
    expect(yearChangeFacts(changes, ['gasoline', 'hybrid', 'plug-in hybrid'], ENGLISH)).toEqual([
      'Hybrid, Plug-In Hybrid: 2.0L 4-cylinder (was 1.8L 4-cylinder)',
      '6-speed automated manual added',
    ]);
    // A model of one fuel: no need to name it.
    expect(yearChangeFacts(changes.slice(0, 1), ['hybrid'], ENGLISH)).toEqual([
      '2.0L 4-cylinder (was 1.8L 4-cylinder)',
    ]);
  });

  it('says both warnings made standard in one', () => {
    const both: YearChange[] = [
      { kind: 'standard', feature: 'fcw' },
      { kind: 'standard', feature: 'ldw' },
    ];
    expect(yearChangeFacts(both, ['gasoline'], ENGLISH)).toEqual([
      'Forward collision and lane departure warnings made standard',
    ]);
    expect(yearChangeFacts(both.slice(1), ['gasoline'], ENGLISH)).toEqual([
      'Lane departure warning made standard',
    ]);
  });

  it('starts each in a capital in a language whose words start in lower case', () => {
    const french: Wording = {
      t: (text, vars) =>
        ({
          '{speeds}-speed manual': `boîte manuelle ${vars?.speeds} rapports`,
          '{list} dropped': `${vars?.list} en moins`,
          '{fuel}: {fact}': `${vars?.fuel} : ${vars?.fact}`,
          Hybrid: 'Hybride',
        })[text] ?? text,
      number: (value, decimals = 0) => value.toFixed(decimals).replace('.', ','),
    };
    const changes: YearChange[] = [
      { kind: 'gearbox', fuel: 'gasoline', was: { type: 'manual', speeds: 6 } },
      { kind: 'gearbox', fuel: 'hybrid', was: { type: 'manual', speeds: 5 } },
    ];
    expect(yearChangeFacts(changes, ['gasoline', 'hybrid'], french)).toEqual([
      'Boîte manuelle 6 rapports en moins',
      'Hybride : boîte manuelle 5 rapports en moins',
    ]);
  });

  it('names the engines or gearboxes new that year', () => {
    const changes: YearChange[] = [
      {
        kind: 'engine',
        fuel: 'gasoline',
        now: { litres: 1.5, cylinders: 4, aspiration: 'turbocharged' },
      },
      { kind: 'engine', fuel: 'gasoline', was: { litres: 2.4, cylinders: 4 } },
      {
        kind: 'gearbox',
        fuel: 'gasoline',
        now: { type: 'cvt' },
        was: { type: 'automatic', speeds: 5 },
      },
    ];
    expect(newPartNames(changes, 'engine', ENGLISH)).toEqual(['1.5L turbo 4-cylinder']);
    expect(newPartNames(changes, 'gearbox', ENGLISH)).toEqual(['CVT']);
    expect(newPartNames(undefined, 'engine', ENGLISH)).toEqual([]);
  });
});
