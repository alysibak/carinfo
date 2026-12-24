import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { applyLocale } from '../i18n';
import fr from '../i18n/fr';
import * as recalls from './recalls';
import { complaintPart, recallDate, recallIssueRest } from './recalls';

/** A notice as the API sends it to a page in English. */
const recallNotice = (summary: string) => recalls.recallNotice({ summary });
const recallHeadline = (summary: string, max?: number) => recalls.recallHeadline({ summary }, max);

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

  it('finds the remedy where the sentence before it was left open', () => {
    expect(
      recallNotice('This could result in damage to property Correction: Dealers will replace it.'),
    ).toEqual({
      issue: 'This could result in damage to property',
      remedy: 'Dealers will replace it.',
    });
    // The word in a sentence is no heading.
    expect(recallNotice('Dealers will make the correction\nat no cost.')).toEqual({
      issue: 'Dealers will make the correction at no cost.',
    });
  });
});

describe('a notice on a page in French', () => {
  beforeEach(() => applyLocale('fr', fr));
  afterEach(() => applyLocale('en'));
  const summary = 'Issue: On certain vehicles, the pump may fail.';

  it('is Transport Canada’s own French, in its three parts', () => {
    expect(
      recalls.recallNotice({
        summary,
        french:
          'Problème :\nSur certains véhicules, la pompe pourrait tomber en panne.\n\nRisques pour la sécurité :\nUne panne pourrait augmenter les risques d’accident.\n\nMesures correctives :\nToyota doit aviser les propriétaires par la poste.',
      }),
    ).toEqual({
      issue: 'Sur certains véhicules, la pompe pourrait tomber en panne.',
      risk: 'Une panne pourrait augmenter les risques d’accident.',
      remedy: 'Toyota doit aviser les propriétaires par la poste.',
    });
  });

  it('is read as it is written: headings with no colon, or none before them', () => {
    expect(
      recalls.recallNotice({
        summary,
        french:
          'Problème\nLa pompe pourrait tomber en panne.\n\nRisques pour la sécurité\nUn accident.\n\nMesures correctives\nRemplacer la pompe.',
      }),
    ).toEqual({
      issue: 'La pompe pourrait tomber en panne.',
      risk: 'Un accident.',
      remedy: 'Remplacer la pompe.',
    });
    expect(
      recalls.recallNotice({
        summary,
        french:
          'La bande pourrait se détacher en marche.Correction : Les pneus devront être remplacés.',
      }),
    ).toEqual({
      issue: 'La bande pourrait se détacher en marche.',
      remedy: 'Les pneus devront être remplacés.',
    });
  });

  it('is in English where there is no French', () => {
    expect(recalls.recallNotice({ summary }).issue).toBe('On certain vehicles, the pump may fail.');
  });

  it('gives a line without its opening, with room for the longer French', () => {
    const line = (french: string, max?: number) => recalls.recallHeadline({ summary, french }, max);
    expect(line('Problème : Sur certains véhicules, le mauvais logiciel a été installé.')).toBe(
      'Le mauvais logiciel a été installé.',
    );
    expect(line('Sur certains véhicules un court-circuit pourrait survenir. Correction : …')).toBe(
      'Un court-circuit pourrait survenir.',
    );
    expect(line('Sur certains sièges d’auto pour bébés, la poignée pourrait se desserrer.')).toBe(
      'La poignée pourrait se desserrer.',
    );
    // What narrows the recall stays.
    expect(line('Sur certains véhicules munis d’un moteur V6, la pompe pourrait fuir.')).toBe(
      'Sur certains véhicules munis d’un moteur V6, la pompe pourrait fuir.',
    );
    const long = `Sur certains véhicules, ${'la pièce '.repeat(30)}pourrait céder.`;
    expect(line(long, 100)!.length).toBeGreaterThan(110);
    expect(line(long, 100)!.length).toBeLessThanOrEqual(131);
  });

  it('keeps French’s spaces before a colon from ending a line', () => {
    expect(recalls.noticeText({ summary, french: 'Remarque : rappel no 2019-325' })).toBe(
      'Remarque\u00a0: rappel no 2019-325',
    );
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
