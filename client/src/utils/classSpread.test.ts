import { describe, expect, it } from 'vitest';
import { inSentence, standing } from './classSpread';

describe('standing', () => {
  it('says the larger side: more than n, or less than n', () => {
    expect(standing(6.5, [4.5, 6.4, 6.7, 7, 7.1, 7.1, 7.6, 7.7, 7.8, 7.8])).toEqual({
      side: 'less',
      n: 8,
    });
    expect(standing(180, [147, 147, 147, 149, 152, 158, 169, 174, 191, 196])).toEqual({
      side: 'more',
      n: 8,
    });
  });

  it('calls it the middle when as many rivals sit either side', () => {
    expect(standing(5, [4, 5, 6])).toEqual({ side: 'middle', n: 0 });
  });
});

describe('inSentence', () => {
  it('puts a class name in lower case, keeping SUV and EV in capitals', () => {
    expect(inSentence('Compact SUV')).toBe('compact SUV');
    expect(inSentence('Electric SUV')).toBe('electric SUV');
    expect(inSentence('Compact car')).toBe('compact car');
  });
});
