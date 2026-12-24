import { describe, expect, it } from 'vitest';
import { recallWarning } from '../shared/recall-warning.js';
import { allCanadianRecalls, noticesIn } from './safety-records.service.js';

describe('the warnings in the recall records', () => {
  it('finds a few dozen of each in the records, most of them orders', () => {
    const warnings = allCanadianRecalls()
      .map((recall) => recallWarning(recall.summary))
      .filter((warning) => warning !== null);
    const stops = warnings.filter((warning) => warning.kind === 'stop');
    const parks = warnings.filter((warning) => warning.kind === 'park');
    expect(stops.length).toBeGreaterThan(15);
    expect(parks.length).toBeGreaterThan(40);
    expect(warnings.filter((warning) => !warning.conditional).length).toBeGreaterThan(
      warnings.length / 2,
    );
  });

  it('finds the French sentence of nearly every order, to quote on a page in French', () => {
    const orders = noticesIn('fr', allCanadianRecalls()).flatMap((recall) => {
      const english = recallWarning(recall.summary);
      return english && !english.conditional
        ? [{ english, french: recallWarning(recall.summary, recall.french)! }]
        : [];
    });
    const quoted = orders.filter(({ english, french }) => french.sentence !== english.sentence);
    expect(quoted.length).toBeGreaterThan(orders.length * 0.9);
  });
});
