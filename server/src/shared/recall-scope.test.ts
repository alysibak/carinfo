import { describe, expect, it } from 'vitest';
import {
  investigationPowertrains,
  powertrainNames,
  recallCanApply,
  recallPowertrains,
  splitInvestigations,
  splitRecalls,
} from './recall-scope.js';
import { ENGLISH } from './wording.js';

describe('recall scope', () => {
  it('reads the powertrains a notice opens with, and none where it names none', () => {
    expect(recallPowertrains('Issue: On certain RAV4 Prime models, the headlight caps …')).toEqual([
      'plug-in hybrid',
    ]);
    expect(recallPowertrains('Certain Focus Electric vehicles may lose power.')).toEqual([
      'electric',
    ]);
    expect(recallPowertrains('On certain hybrid electric vehicles (HEV), the bracket …')).toEqual([
      'hybrid',
    ]);
    expect(
      recallPowertrains('On certain Hybrid and Plug-In Hybrid (PHEV) vehicles, the relay …'),
    ).toEqual(['plug-in hybrid', 'hybrid']);
    expect(
      recallPowertrains('On certain pickup trucks equipped with a diesel or V-10 engine, …'),
    ).toEqual(['diesel', 'gasoline']);
    expect(recallPowertrains('On some natural gas powered vehicles, a fitting …')).toEqual([
      'natural gas',
    ]);
    // Electric power steering is not an electric car; no scope, every powertrain.
    expect(
      recallPowertrains('On certain vehicles equipped with electric power steering, the …'),
    ).toEqual([]);
    expect(recallPowertrains('The airbag may not deploy. Certain hybrid models …')).toEqual([]);
  });

  it('rules a car out only where the scope plainly leaves it out', () => {
    const gas = { fuelType: 'gasoline' as const };
    expect(recallCanApply(['plug-in hybrid'], gas)).toBe(false);
    expect(recallCanApply(['hybrid'], gas)).toBe(false);
    expect(recallCanApply(['hybrid'], { ...gas, mildHybrid: true })).toBe(true);
    expect(recallCanApply(['diesel', 'gasoline'], gas)).toBe(true);
    expect(recallCanApply([], gas)).toBe(true);
    // A V6 Highlander Hybrid has a V6.
    expect(recallCanApply(['gasoline'], { fuelType: 'hybrid' })).toBe(true);
    expect(recallCanApply(['electric'], { fuelType: 'plug-in hybrid' })).toBe(true);
    expect(recallCanApply(['plug-in hybrid'], { fuelType: 'electric' })).toBe(false);
    expect(recallCanApply(['diesel'], { fuelType: 'hydrogen' })).toBe(true);
  });

  it('splits a model year’s recalls and names who the others are for', () => {
    const recalls = [
      { summary: 'Issue: On certain vehicles, the airbag sensor …' },
      { summary: 'Issue: On certain RAV4 Prime models, the headlight caps …' },
      { summary: 'On certain plug-in hybrid vehicles, the DC-DC converter …' },
    ];
    const { applies, other } = splitRecalls(recalls, { fuelType: 'gasoline' });
    expect(applies).toHaveLength(1);
    expect(other.map((o) => powertrainNames(o.powertrains, ENGLISH))).toEqual([
      'the plug-in hybrid',
      'the plug-in hybrid',
    ]);
    expect(powertrainNames(['hybrid', 'plug-in hybrid'], ENGLISH)).toBe(
      'the hybrid and the plug-in hybrid',
    );
  });

  it('reads a note that narrows the recall, for the models and years it names', () => {
    // The 2026 RAV4's notice opens "Under certain conditions"; its note is what limits it.
    const rav4 =
      'Issue: Under certain conditions, a software problem could cause the plug-in hybrid system to shut down while driving. Note: This recall only affects plug-in hybrid (PHEV) models.';
    const hybrid = {
      fuelType: 'hybrid' as const,
      make: 'Toyota',
      model: 'RAV4 AWD XLE',
      year: 2026,
    };
    expect(recallPowertrains(rav4)).toEqual(['plug-in hybrid']);
    expect(splitRecalls([{ summary: rav4 }], hybrid).applies).toEqual([]);
    expect(
      recallPowertrains(
        'Note: This recall only affects electric and plug-in hybrid electric (PHEV) models.',
      ),
    ).toEqual(['plug-in hybrid', 'electric']);
    expect(
      recallPowertrains(
        'Note: This recall only affects trucks with the Platinum or Lariat trim package.',
      ),
    ).toEqual([]);
    // Named to be left out, not in.
    expect(
      recallPowertrains(
        'Note: This recall only affects vehicles not equipped with a hybrid powertrain.',
      ),
    ).toEqual([]);

    // One model of several: the gas Santa Fe is out, the Palisade and the Ioniq 5 keep it.
    const cluster =
      'Issue: On certain vehicles, the instrument panel cluster could reboot. Note: For the Santa Fe model, this recall only affects the hybrid model. For the Palisade model, both gas and hybrid models are affected.';
    const gas = { fuelType: 'gasoline' as const, year: 2025 };
    expect(recallPowertrains(cluster, { ...gas, make: 'Hyundai', model: 'Santa Fe AWD' })).toEqual([
      'hybrid',
    ]);
    expect(recallPowertrains(cluster, { ...gas, make: 'Hyundai', model: 'Palisade AWD' })).toEqual(
      [],
    );
    const ioniq =
      'Issue: On certain cars, the lug nuts were not tightened. Note: For the Ioniq model, this recall only involves the Ioniq PHEV (Plug-In Hybrid Electric Vehicle) version.';
    expect(
      recallPowertrains(ioniq, {
        fuelType: 'hybrid',
        make: 'Hyundai',
        model: 'Ioniq Blue',
        year: 2019,
      }),
    ).toEqual(['plug-in hybrid']);
    expect(
      recallPowertrains(ioniq, {
        fuelType: 'electric',
        make: 'Hyundai',
        model: 'Ioniq 5 AWD',
        year: 2019,
      }),
    ).toEqual([]);
    // "For the F-150 model" is EPA's F150.
    const lightning =
      'Note: For the F-150 model, this recall only affects Lightning (electric) models.';
    expect(
      recallPowertrains(lightning, { ...gas, make: 'Ford', model: 'F150 Pickup 4WD' }),
    ).toEqual(['electric']);

    // Some years: the 2022-23 Tundra's gas engines, every 2024's.
    const tundra =
      'Issue: On certain vehicles, … Note: For 2022-2023 model years, this recall only affects certain trucks equipped with a gasoline-only engine.';
    const tundraCar = { fuelType: 'hybrid' as const, make: 'Toyota', model: 'Tundra 4WD' };
    expect(recallPowertrains(tundra, { ...tundraCar, year: 2023 })).toEqual(['gasoline']);
    expect(recallPowertrains(tundra, { ...tundraCar, year: 2024 })).toEqual([]);
  });

  it('reads an investigation’s powertrain from its component and subject', () => {
    const gas = { fuelType: 'gasoline' as const };
    const diesel = { component: 'FUEL SYSTEM, DIESEL', subject: 'High pressure fuel pump failure' };
    const alert = { component: 'ELECTRICAL SYSTEM', subject: 'Pedestrian alert sounds' };
    const brakes = { component: 'FORWARD COLLISION AVOIDANCE', subject: 'Inadvertent braking' };
    expect(investigationPowertrains(diesel)).toEqual(['diesel']);
    const { applies, other } = splitInvestigations([diesel, alert, brakes], gas);
    expect(applies).toEqual([brakes]);
    expect(other).toEqual([diesel, alert]);
    expect(splitInvestigations([alert], { fuelType: 'hybrid' }).applies).toEqual([alert]);
  });
});
