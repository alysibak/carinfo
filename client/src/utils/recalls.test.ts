import { describe, expect, it } from 'vitest';
import { applyLocale } from '../i18n';
import fr from '../i18n/fr';
import {
  complaintPart,
  recallDate,
  recallHeadline,
  recallIssueRest,
  recallNotice,
} from './recalls';

describe('recallNotice', () => {
  it('reads a notice in its three parts', () => {
    expect(
      recallNotice(
        'Issue: \nOn certain vehicles, the brake vacuum pump may fail. \n\nSafety Risk: \nThis could increase the risk of a crash. \n\nCorrective Actions: \nToyota will notify owners by mail.',
      ),
    ).toEqual({
      issue: 'On certain vehicles, the brake vacuum pump may fail.',
      risk: 'This could increase the risk of a crash.',
      remedy: 'Toyota will notify owners by mail.',
    });
  });

  it('reads an older one-paragraph notice, and one with no headings', () => {
    expect(
      recallNotice(
        'On certain vehicles, the lift gate stay may corrode. Correction: Dealers will replace both stays.',
      ),
    ).toEqual({
      issue: 'On certain vehicles, the lift gate stay may corrode.',
      remedy: 'Dealers will replace both stays.',
    });
    expect(recallNotice('Certain labels are wrong.')).toEqual({
      issue: 'Certain labels are wrong.',
    });
  });
});

describe('recall wording', () => {
  it('writes dates and NHTSA’s part names for reading', () => {
    expect(recallDate('2021-11-17')).toMatch(/Nov\.? 17, 2021/);
    expect(complaintPart('ELECTRICAL SYSTEM')).toBe('Electrical system');
  });

  it('names the parts in French, the part and not the car’s seating', () => {
    applyLocale('fr', fr);
    try {
      expect(complaintPart('POWER TRAIN')).toBe('Transmission et rouage d’entraînement');
      expect(complaintPart('Seats And Restraints')).toBe('Sièges et dispositifs de retenue');
      expect(complaintPart('SEATS')).toBe('Sièges');
      // A name without a French entry stays in plain English.
      expect(complaintPart('WIDGETS')).toBe('Widgets');
    } finally {
      applyLocale('en');
    }
  });
});

describe('recallHeadline', () => {
  it('is the fault in a line, without "On certain vehicles"', () => {
    expect(
      recallHeadline(
        'Issue: On certain vehicles, the high-pressure fuel pump may not have been manufactured properly. As a result, the fuel pump could crack. Safety Risk: A fuel leak can create the risk of a fire.',
      ),
    ).toBe('The high-pressure fuel pump may not have been manufactured properly.');
    // Older notices, one paragraph, some with a full stop after "vehicles".
    expect(
      recallHeadline('On certain vehicles. the fuel tank may contain a defect. Correction: ...'),
    ).toBe('The fuel tank may contain a defect.');
    // And some with nothing there.
    expect(
      recallHeadline('On certain vehicles the repairs done during recall 18S32 may be wrong.'),
    ).toBe('The repairs done during recall 18S32 may be wrong.');
  });

  it('drops the opening that names other vehicles, seats or tires, but not what it narrows', () => {
    expect(
      recallHeadline('On certain motorcycles, the starter relay switch may have had sealant.'),
    ).toBe('The starter relay switch may have had sealant.');
    expect(recallHeadline('On certain vans, the backup camera image may not show.')).toBe(
      'The backup camera image may not show.',
    );
    expect(recallHeadline('On certain travel trailers, the axle bearings may fail.')).toBe(
      'The axle bearings may fail.',
    );
    expect(recallHeadline('On certain infant car seats, cracks could form.')).toBe(
      'Cracks could form.',
    );
    expect(
      recallHeadline(
        'On certain personal transportation and light-utility vehicles, the rod could bend.',
      ),
    ).toBe('The rod could bend.');
    expect(
      recallHeadline('On certain vehicles equipped with a 2.0L engine, the pump may fail.'),
    ).toBe('On certain vehicles equipped with a 2.0L engine, the pump may fail.');
  });

  it('shortens a long sentence at a word', () => {
    const line = recallHeadline(`On certain vehicles, ${'the part '.repeat(30)}could fail.`, 60);
    expect(line!.length).toBeLessThanOrEqual(61);
    expect(line).toMatch(/ (?:the|part)…$/);
  });

  it('gives none for a notice in capitals', () => {
    expect(recallHeadline('ON CERTAIN VEHICLES, THE ABS MODULE COULD FAIL.')).toBeNull();
  });
});

describe('recallIssueRest', () => {
  it('goes on after the first sentence, which the headline gives', () => {
    expect(
      recallIssueRest('On certain vehicles, the pump may fail. As a result, it could leak.'),
    ).toBe('As a result, it could leak.');
    expect(recallIssueRest('On certain vehicles, the pump may fail.')).toBe('');
  });
});
