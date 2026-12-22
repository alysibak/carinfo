import { describe, expect, it } from 'vitest';
import { FEW_VEHICLES, recallVerdict } from './recallVerdict';
import type { CanadianRecall } from '../types/car.types';

const recall = (number: string, summary: string, units?: number): CanadianRecall => ({
  number,
  date: '2025-05-01',
  system: 'Electrical',
  kind: 'safety',
  summary,
  ...(units != null ? { units } : {}),
});

const PLAIN = recall('2025100', 'Issue: On certain vehicles, a seat bolt may be loose.', 9000);
const PARK = recall(
  '2025200',
  'Issue: The ABS module could short circuit. Corrective Actions: Kia advises that you should park your vehicle outdoors and away from other vehicles or structures.',
  40000,
);
const STOP = recall(
  '2025300',
  'Corrective Actions: Ford advises you not to drive your vehicle until the recall repairs are complete.',
  12000,
);
const GAS = { fuelType: 'gasoline' as const };

describe('a VIN check’s verdict on its recalls', () => {
  it('is green with no recalls on file', () => {
    expect(recallVerdict([], GAS)).toEqual({ tone: 'clear', recalls: [] });
  });

  it('is amber with recalls on file and none to stop for', () => {
    const verdict = recallVerdict([PLAIN], GAS);
    expect(verdict.tone).toBe('recalls');
    expect(verdict.recalls).toEqual([{ recall: PLAIN, warning: null }]);
  });

  it('leads with a recall that says not to drive, before one that says to park outside', () => {
    const verdict = recallVerdict([PLAIN, PARK, STOP], GAS);
    expect(verdict.tone).toBe('stop');
    if (verdict.tone !== 'stop') return;
    expect(verdict.lead.recall).toBe(STOP);
    expect(verdict.lead.warning?.kind).toBe('stop');
    // The rest beneath it, the park-outside one among them.
    expect(verdict.recalls.map((entry) => entry.recall.number)).toEqual(['2025100', '2025200']);

    expect(recallVerdict([PLAIN, PARK], GAS).tone).toBe('park');
  });

  it('lists a warning that covers only a few vehicles, or only in some case, without leading with it', () => {
    const few = { ...STOP, units: FEW_VEHICLES - 1 };
    expect(recallVerdict([few], GAS).tone).toBe('recalls');
    const conditional = recall(
      '2025400',
      'If the steering wheel feels loose, you should stop using the vehicle immediately.',
      30000,
    );
    const verdict = recallVerdict([conditional], GAS);
    expect(verdict.tone).toBe('recalls');
    expect(verdict.recalls[0].warning).toMatchObject({ kind: 'stop', conditional: true });
  });

  it('leaves out a recall for another powertrain alone', () => {
    const prime = recall(
      '2025500',
      'Issue: On certain RAV4 Prime models, the hybrid system could shut down. Corrective Actions: Toyota advises you not to drive your vehicle.',
      5000,
    );
    expect(recallVerdict([prime], GAS).tone).toBe('clear');
    expect(recallVerdict([prime], { fuelType: 'plug-in hybrid' }).tone).toBe('stop');
  });
});
