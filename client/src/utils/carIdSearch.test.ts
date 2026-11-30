import { describe, expect, it } from 'vitest';
import { searchFromCarId } from './carIdSearch';

describe('searchFromCarId', () => {
  it('reads the make, model and year at the head of a car address', () => {
    expect(searchFromCarId('honda-civic-4dr-2024-civic-automatic-variable-gear-ratios')).toBe(
      'honda civic 2024',
    );
    expect(searchFromCarId('nissan-rogue-fwd-2016-rogue-automatic')).toBe('nissan rogue 2016');
    expect(searchFromCarId('Toyota-Corolla-2020-xyz')).toBe('toyota corolla 2020');
  });

  it('takes the first words where there is no year', () => {
    expect(searchFromCarId('ford-f-150-raptor-supercrew')).toBe('ford f 150');
    expect(searchFromCarId('')).toBe('');
  });
});
