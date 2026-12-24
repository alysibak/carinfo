import { describe, expect, it } from 'vitest';
import { recallWarning } from './recall-warning.js';

describe('what a recall tells owners to do until the repair', () => {
  it('reads an advisory not to drive, as makers word it', () => {
    for (const summary of [
      'Corrective Actions: To reduce the safety risk, Ford advises you not to drive your vehicle until the recall repairs are complete.',
      'Issue: 2023 Update - BMW has updated this recall and issued a do not drive advisory for all vehicles that that not yet been repaired.',
      'Corrective Actions: Mercedes-Benz advises you to stop driving your vehicle immediately.',
      'Note: In the interim, owners are advised to stop operating their vehicle until the defect has been repaired.',
      'Corrective Actions: Ford will contact owners and instruct you not to drive your truck.',
    ]) {
      expect(recallWarning(summary)).toMatchObject({ kind: 'stop', conditional: false });
    }
  });

  it('reads an advisory to park outside, for a fire risk', () => {
    const warning = recallWarning(
      'Issue: The ABS module could short circuit. Safety risk: This could cause a fire, even when the vehicle is off. Corrective Actions: To reduce the safety risk, Kia advises that you should park your vehicle outdoors and away from other vehicles or structures until the recall repairs are complete.',
    );
    expect(warning).toEqual({
      kind: 'park',
      conditional: false,
      sentence:
        'To reduce the safety risk, Kia advises that you should park your vehicle outdoors and away from other vehicles or structures until the recall repairs are complete.',
    });
    expect(
      recallWarning(
        'Jaguar recommends parking your vehicle outside and away from other buildings.',
      ),
    ).toMatchObject({ kind: 'park' });
  });

  it('quotes the French notice where it is given one', () => {
    const summary = 'Issue: A fire. Kia advises that you should park your vehicle outdoors.';
    const french =
      "Problème : Un incendie. Risques pour la sécurité : Un incendie. Mesures correctives : Kia recommande de stationner le véhicule à l'extérieur et loin des autres véhicules. Le concessionnaire remplacera la pièce.";
    expect(recallWarning(summary, french)).toEqual({
      kind: 'park',
      conditional: false,
      sentence:
        "Kia recommande de stationner le véhicule à l'extérieur et loin des autres véhicules.",
    });
    expect(
      recallWarning(
        'Ford advises you not to drive your vehicle.',
        'Ford recommande aux propriétaires de ne pas utiliser leur véhicule. Appelez-nous.',
      )?.sentence,
    ).toBe('Ford recommande aux propriétaires de ne pas utiliser leur véhicule.');
    // Its English, where the French says it some other way.
    expect(recallWarning(summary, 'Voir un concessionnaire.')?.sentence).toBe(
      'Kia advises that you should park your vehicle outdoors.',
    );
  });

  it('tells a case to watch for from an order', () => {
    expect(
      recallWarning(
        'If the steering wheel feels loose, you should stop using the vehicle immediately and contact a Nissan dealer.',
      ),
    ).toMatchObject({ kind: 'stop', conditional: true });
    // An order to park outside outranks a case in which to stop.
    expect(
      recallWarning(
        'If you notice smoke, you should stop driving. Hyundai advises that you should park your vehicle outdoors.',
      ),
    ).toMatchObject({ kind: 'park', conditional: false });
  });

  it('leaves out what is no order to stop', () => {
    for (const summary of [
      'Porsche recommends that the vehicles not be driven on race tracks until the recall remedy has been completed.',
      'FCA recommends that you should not drive the vehicle in manual mode or sport mode.',
      'Owners are advised not to use equipment that exceeds a 40 amp draw on the auxiliary battery.',
      'Dealers will replace the fuel pump. Owners will be notified by mail.',
      'The driver may not be able to park the vehicle in reverse.',
    ]) {
      expect(recallWarning(summary)).toBeNull();
    }
  });
});
