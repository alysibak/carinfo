import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MATCHUPS } from '@carinfo/config/popular-models';
import * as api from '../services/api';
import { applyLocale } from '../i18n';
import fr from '../i18n/fr';
import Matchups from './Matchups';

vi.mock('../services/api', () => ({ getMatchups: vi.fn() }));

afterEach(() => applyLocale('en'));

describe('Matchups', () => {
  it('names each class in the reader’s language, loading and loaded', async () => {
    // French readers saw "More compact SUVs" over the French page's tiles.
    applyLocale('fr', fr);
    vi.mocked(api.getMatchups).mockResolvedValue(
      MATCHUPS.map(({ label }) => ({ label, year: 2026, cars: [] })),
    );
    const { container } = render(<Matchups onPick={() => {}} />);
    const loading = container.textContent!;
    await screen.findByRole('button', { name: /VUS à trois rangées/ });
    for (const text of [loading, container.textContent!]) {
      expect(text).toContain('Autres VUS compacts');
      expect(text).not.toMatch(/SUVs|cars|pickups/);
    }
  });
});
