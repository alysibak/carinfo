import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as SimilarVehicles from '../utils/similar-vehicles.js';
import { findSimilarCars } from '../utils/similar-vehicles.js';
import { getBestSellers, getMatchups, getModelOverview, getVsPage } from './car.service.js';

vi.mock('../utils/similar-vehicles.js', async (original) => {
  const actual = await original<typeof SimilarVehicles>();
  return { ...actual, findSimilarCars: vi.fn(actual.findSimilarCars) };
});

describe('a model’s rivals', () => {
  beforeEach(() => {
    vi.mocked(findSimilarCars).mockClear();
  });

  it('are looked for only by the page that shows them', () => {
    // Each search compares a model with every car on file. The home page's
    // match-ups and best sellers ran one for each of some forty models, and
    // the first visit after a deploy waited two seconds on them.
    expect(getMatchups().length).toBeGreaterThan(5);
    expect(getBestSellers().models).toHaveLength(10);
    expect(getVsPage('toyota-rav4-vs-honda-cr-v')).not.toBeNull();
    expect(findSimilarCars).not.toHaveBeenCalled();
  });

  it('are found once for a model’s own page', () => {
    const page = getModelOverview('toyota', 'camry')!;
    expect(page.rivals.map((rival) => `${rival.make} ${rival.name}`)).toContain('Honda Accord');
    expect(getModelOverview('toyota', 'camry')).toEqual(page);
    expect(findSimilarCars).toHaveBeenCalledTimes(1);
  });
});
