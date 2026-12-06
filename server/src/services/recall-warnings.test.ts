import { describe, expect, it } from 'vitest';
import { recallWarning } from '../shared/recall-warning.js';
import { allCanadianRecalls } from './safety-records.service.js';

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
});
