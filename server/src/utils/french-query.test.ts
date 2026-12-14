import { describe, expect, it } from 'vitest';
import { readFrench } from './french-query.js';

const read = (query: string) => readFrench(query).text;

describe('readFrench', () => {
  it('reads French car words in the English the query reader knows', () => {
    // "VUS hybride" was respelt as "vue hybrid" and listed Saturn Vues.
    expect(read('VUS hybride')).toBe('suv hybrid');
    expect(read('berline hybride')).toBe('sedan hybrid');
    expect(read('camionnette')).toBe('pickup');
    expect(read('minifourgonnette usagée')).toBe('minivan used');
    expect(read('voiture électrique pas chère')).toBe('car electric cheap');
    expect(read('hybride rechargeable')).toBe('plug-in hybrid');
    expect(read('camion 4 roues motrices')).toBe('truck awd');
    expect(read('voiture à essence')).toBe('car gas');
    expect(read('VUS de luxe')).toBe('luxury suv');
    expect(read('voiture familiale')).toBe('family car');
    expect(read('familiale')).toBe('wagon');
    expect(read('première voiture')).toBe('first car');
  });

  it('reads the articles and prepositions as nothing', () => {
    expect(read('le VUS le plus fiable')).toBe('suv most reliable');
    expect(read('la voiture la moins chère')).toBe('car cheapest');
    expect(read("VUS pour l'hiver")).toBe('suv winter');
    expect(read('voiture d’occasion')).toBe('car used');
    expect(read('VUS comme le RAV4')).toBe('suv like RAV4');
    expect(read('civic contre corolla')).toBe('civic vs corolla');
  });

  it('reads amounts and counts', () => {
    expect(read('berline moins de 20 000 $')).toBe('sedan under 20 000 $');
    // Pasted with the no-break spaces French typesetting puts in amounts.
    expect(read('berline moins de 20\u00a0000\u00a0$')).toBe('sedan under 20 000 $');
    expect(read('VUS entre 20 000 $ et 30 000 $')).toBe('suv between 20 000 $ and 30 000 $');
    expect(read('VUS sept places')).toBe('suv 7 seats');
    expect(read('VUS 3 rangées de sièges')).toBe('suv 3 row');
    expect(read('voiture 300 ch')).toBe('car 300 hp');
    expect(read('voiture 7,5 L/100 km')).toBe('car 7.5 L/100 km');
  });

  it('puts the size before the kind, as the reader’s classes take it', () => {
    expect(read('VUS compact')).toBe('compact suv');
    expect(read('VUS intermédiaire')).toBe('midsize suv');
    expect(read('camion pleine grandeur')).toBe('full-size truck');
  });

  it('reads with or without the accents', () => {
    expect(read('voiture electrique pas chere')).toBe('car electric cheap');
    expect(read('VUS SÉCURITAIRE')).toBe('suv safe');
  });

  it('keeps what was typed for each word it read', () => {
    const { typed } = readFrench('le VUS le plus fiable');
    expect(typed.get('suv')).toBe('VUS');
    expect(typed.get('reliable')).toBe('plus fiable');
  });

  it('leaves a query with no French word as typed', () => {
    // "LE" is a trim, "auto" an automatic, "premier" a trim, "places" English.
    for (const query of [
      'camry le',
      'civic auto',
      'equinox premier',
      'aston martin rapide',
      'porsche 911 cabriolet',
      'cheap suv under 20k',
    ]) {
      expect(readFrench(query)).toEqual({ text: query, typed: new Map() });
    }
  });
});
