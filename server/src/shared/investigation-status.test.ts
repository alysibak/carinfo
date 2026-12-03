import { describe, expect, it } from 'vitest';
import { stillOpen } from './investigation-status.js';

describe('stillOpen', () => {
  const now = new Date('2026-12-03T12:00:00Z');

  it('counts an investigation open until NHTSA closes it', () => {
    expect(stillOpen({ opened: '2026-11-13' }, now)).toBe(true);
    expect(stillOpen({ opened: '2026-01-10', closed: '2026-06-01' }, now)).toBe(false);
  });

  it('keeps the Takata inflator investigations open, not a query left open since 1999', () => {
    expect(stillOpen({ opened: '2015-02-24' }, now)).toBe(true);
    expect(stillOpen({ opened: '2021-09-17' }, now)).toBe(true);
    expect(stillOpen({ opened: '1999-07-29' }, now)).toBe(false);
    expect(stillOpen({ opened: '2006-03-09' }, now)).toBe(false);
  });
});
