import { describe, expect, it } from 'vitest';
import { lastItem } from './last.js';

describe('lastItem', () => {
  it('gives the last item, or undefined for none', () => {
    expect(lastItem(['Civic', 'Accord', 'CR-V'])).toBe('CR-V');
    expect(lastItem([2026])).toBe(2026);
    expect(lastItem([])).toBeUndefined();
  });
});
