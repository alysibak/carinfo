import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Problems from './Problems';
import * as api from '../services/recordsApi';
import type { ProblemRanking } from '@carinfo/types/problems.types';

vi.mock('../services/recordsApi', () => ({
  getProblemAreas: vi.fn(),
  getProblemRanking: vi.fn(),
}));

const ranking: ProblemRanking = {
  area: { slug: 'transmission', label: 'Transmission and drivetrain' },
  matched: 2,
  rows: [
    {
      make: 'Jeep',
      name: 'Cherokee',
      year: 2014,
      path: '/models/jeep/cherokee/2014',
      modelPath: '/models/jeep/cherokee',
      count: 1472,
      total: 2652,
      bodyStyles: ['suv'],
    },
    {
      make: 'Nissan',
      name: 'Rogue',
      year: 2015,
      path: '/car/nissan-rogue-2015',
      modelPath: '/models/nissan/rogue',
      count: 736,
      total: 1840,
      bodyStyles: ['suv'],
    },
  ],
};

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/problems" element={<Problems />} />
        <Route path="/problems/:area" element={<Problems />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('Problems', () => {
  beforeEach(() => {
    vi.mocked(api.getProblemAreas).mockResolvedValue([
      { slug: 'transmission', label: 'Transmission and drivetrain', complaints: 41234, years: 900 },
      { slug: 'engine', label: 'Engine', complaints: 38001, years: 950 },
    ]);
    vi.mocked(api.getProblemRanking).mockResolvedValue(ranking);
  });

  it('offers every problem, with how many complaints each has', async () => {
    renderAt('/problems');
    expect(screen.getByRole('heading', { level: 1, name: 'Search by problem' })).toBeVisible();
    const nav = screen.getByRole('navigation', { name: 'Problems' });
    expect(
      await within(nav).findByRole('link', { name: /^Transmission and drivetrain, 41,234$/ }),
    ).toHaveAttribute('href', '/problems/transmission');
    expect(within(nav).getByRole('link', { name: /^Engine/ })).toHaveAttribute(
      'href',
      '/problems/engine',
    );
    expect(api.getProblemRanking).not.toHaveBeenCalled();
  });

  it('ranks the model years by the problem, worst first, each opening its page', async () => {
    renderAt('/problems/transmission?body=suv');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Transmission and drivetrain' }),
    ).toBeVisible();
    expect(api.getProblemRanking).toHaveBeenCalledWith(
      'transmission',
      { body: 'suv', from: undefined, model: undefined },
      expect.anything(),
    );
    const first = await screen.findByRole('link', { name: '2014 Jeep Cherokee' });
    expect(first).toHaveAttribute('href', '/models/jeep/cherokee/2014');
    expect(screen.getByRole('link', { name: '2015 Nissan Rogue' })).toHaveAttribute(
      'href',
      '/car/nissan-rogue-2015',
    );
    expect(screen.getByText('56% of the year’s 2,652 complaints')).toBeVisible();
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
      'Most complaints about the transmission and drivetrain: SUV',
    );
    expect(screen.getByRole('link', { name: /Transmission and drivetrain/ })).toHaveAttribute(
      'aria-current',
      'page',
    );

    // Narrowing it asks again.
    fireEvent.change(screen.getByRole('combobox', { name: 'Model years' }), {
      target: { value: '2015' },
    });
    expect(api.getProblemRanking).toHaveBeenLastCalledWith(
      'transmission',
      { body: 'suv', from: 2015, model: undefined },
      expect.anything(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Every body style' }));
    expect(api.getProblemRanking).toHaveBeenLastCalledWith(
      'transmission',
      { body: undefined, from: 2015, model: undefined },
      expect.anything(),
    );
  });

  it('ranks one model’s years where a search for its problems led here', async () => {
    vi.mocked(api.getProblemRanking).mockResolvedValue({
      ...ranking,
      rows: [{ ...ranking.rows[0] }],
      matched: 1,
    });
    renderAt('/problems/transmission?model=jeep/cherokee');
    expect(api.getProblemRanking).toHaveBeenCalledWith(
      'transmission',
      { body: undefined, from: undefined, model: 'jeep/cherokee' },
      expect.anything(),
    );
    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: 'Which Jeep Cherokee years owners complained of most about the transmission and drivetrain',
      }),
    ).toBeVisible();
    expect(screen.getByText('Only the Jeep Cherokee')).toBeVisible();
    // Every model again, a tap away.
    fireEvent.click(screen.getByRole('button', { name: 'Every model' }));
    expect(api.getProblemRanking).toHaveBeenLastCalledWith(
      'transmission',
      { body: undefined, from: undefined, model: undefined },
      expect.anything(),
    );
  });

  it('says so when the ranking cannot be loaded', async () => {
    vi.mocked(api.getProblemRanking).mockRejectedValue(new Error('down'));
    renderAt('/problems/engine');
    expect(await screen.findByText('Could not load the ranking. Try again.')).toBeVisible();
  });

  // The counts arrive after the chips: they widened them, the row wrapped a
  // line further and the page below dropped by a chip.
  it('keeps each count’s room while the counts load, and fills it', async () => {
    let answer: (areas: Awaited<ReturnType<typeof api.getProblemAreas>>) => void = () => {};
    vi.mocked(api.getProblemAreas).mockReturnValue(new Promise((resolve) => (answer = resolve)));
    renderAt('/problems');
    const nav = screen.getByRole('navigation', { name: 'Problems' });
    const slot = (name: RegExp) => within(nav).getByRole('link', { name }).querySelector('span');
    expect(slot(/^Engine/)).toHaveClass('min-w-[7ch]');
    expect(slot(/^Engine/)).toHaveTextContent(/^$/);

    answer([{ slug: 'engine', label: 'Engine', complaints: 214719, years: 4917 }]);
    expect(await within(nav).findByRole('link', { name: /^Engine, 214,719$/ })).toBeVisible();
    expect(slot(/^Engine/)).toHaveClass('min-w-[7ch]');
  });

  it('drops the counts’ room where the counts cannot be loaded', async () => {
    vi.mocked(api.getProblemAreas).mockRejectedValue(new Error('down'));
    renderAt('/problems');
    const nav = screen.getByRole('navigation', { name: 'Problems' });
    await vi.waitFor(() =>
      expect(within(nav).getByRole('link', { name: 'Engine' }).querySelector('span')).toBeNull(),
    );
  });

  it('holds the ranking’s line while the first ranking comes', async () => {
    vi.mocked(api.getProblemRanking).mockReturnValue(new Promise(() => {}));
    renderAt('/problems/engine');
    const section = screen.getByRole('region', { name: 'Most complaints about the engine' });
    const line = section.querySelector('h2 + p');
    // A no-break space: a line's height before its words.
    expect(line?.textContent).toBe('\u00a0');
  });
});
