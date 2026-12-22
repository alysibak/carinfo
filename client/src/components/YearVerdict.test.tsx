import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import YearVerdict from './YearVerdict';
import { sparseDashboard } from '../test/fixtures';
import type { ModelOverview, ModelYearSummary } from '../types/car.types';

const year = (
  y: number,
  complaints: number | undefined,
  extra: Partial<ModelYearSummary> = {},
): ModelYearSummary => ({
  year: y,
  carId: `rav4-${y}`,
  configurations: 1,
  complaints,
  fuelTypes: ['gasoline'],
  bodyStyles: ['suv'],
  ...extra,
});

const overview = (years: ModelYearSummary[], starts: number[] = []): ModelOverview => ({
  make: 'Toyota',
  name: 'RAV4',
  path: '/models/toyota/rav4',
  first: years[years.length - 1].year,
  last: years[0].year,
  onSale: true,
  lead: sparseDashboard.car,
  years,
  generations: starts.map((from, i) => ({ label: `Generation ${i}`, from, to: from + 5 })),
  rivals: [],
});

const renderVerdict = (model: ModelOverview) =>
  render(
    <MemoryRouter>
      <YearVerdict overview={model} />
    </MemoryRouter>,
  );

describe('YearVerdict', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-06-01T12:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('names the best bets, the years to watch out for and why, and the years too new to judge', () => {
    renderVerdict(
      overview(
        [
          year(2026, 5),
          year(2025, 30),
          year(2024, 60),
          year(2023, 20, { configurations: 4 }),
          year(2022, 25),
          year(2021, 100),
          year(2020, 500, { complaintPart: 'POWER TRAIN' }),
          year(2019, 110),
          year(2018, 90),
          year(2017, 105),
        ],
        [2020],
      ),
    );
    const section = screen.getByRole('region', { name: 'Which year to buy' });
    const column = (name: string) =>
      within(section).getByRole('heading', { name }).parentElement as HTMLElement;

    // A year with several versions opens its year page; one with one, its car.
    const best = within(column('Best bets')).getAllByRole('link');
    expect(best.map((link) => link.textContent)).toEqual(['2023', '2022']);
    expect(best[0]).toHaveAttribute('href', '/models/toyota/rav4/2023');
    expect(best[1]).toHaveAttribute('href', '/car/rav4-2022');
    expect(column('Best bets')).toHaveTextContent('20 complaints');

    const watch = column('Watch out for');
    expect(within(watch).getByRole('link', { name: '2020' })).toBeVisible();
    expect(watch).toHaveTextContent(
      '500 complaints · mostly the transmission and drivetrain · first year of a generation',
    );
    // The part, to the model's years ranked by it.
    expect(
      within(watch).getByRole('link', { name: 'mostly the transmission and drivetrain' }),
    ).toHaveAttribute('href', '/problems/transmission?model=toyota/rav4');

    const tooNew = within(column('Too new to judge')).getAllByRole('link');
    expect(tooNew.map((link) => link.textContent)).toEqual(['2026', '2025', '2024']);
    expect(section).toHaveTextContent('against the model’s 6 other years.');
    // How it is worked out, a link away.
    expect(within(section).getByRole('link', { name: 'How this is worked out' })).toHaveAttribute(
      'href',
      '/methodology#reading-the-records',
    );
  });

  it('names a watch-out year’s new engine beside complaints about it, where most versions had it', () => {
    const turbo = {
      kind: 'engine' as const,
      fuel: 'gasoline' as const,
      now: { litres: 1.5, cylinders: 4, aspiration: 'turbocharged' as const },
    };
    renderVerdict(
      overview([
        year(2022, 30),
        year(2021, 20),
        year(2020, 500, { complaintPart: 'AIR BAGS', changes: [turbo], newParts: ['engine'] }),
        year(2019, 25),
        year(2018, 30),
        year(2017, 600, { complaintPart: 'ENGINE', changes: [turbo], newParts: ['engine'] }),
        year(2016, 25),
        year(2015, 20),
        // New on too few of its versions to speak for the complaints.
        year(2014, 550, { complaintPart: 'ENGINE', changes: [turbo] }),
        year(2013, 30),
      ]),
    );
    const watch = within(screen.getByRole('region', { name: 'Which year to buy' })).getByRole(
      'heading',
      { name: 'Watch out for' },
    ).parentElement as HTMLElement;
    const note = (y: string) =>
      within(watch).getByRole('link', { name: y }).nextElementSibling as HTMLElement;
    expect(note('2017')).toHaveTextContent(
      '600 complaints · mostly the engine · new 1.5L turbo 4-cylinder',
    );
    expect(note('2020')).toHaveTextContent('500 complaints · mostly the airbags');
    expect(note('2020')).not.toHaveTextContent('new');
    expect(note('2014')).toHaveTextContent('550 complaints · mostly the engine');
    expect(note('2014')).not.toHaveTextContent('new');
  });

  it('says so when no year stands out', () => {
    renderVerdict(overview([year(2022, 50), year(2021, 52), year(2020, 49), year(2019, 51)]));
    expect(screen.getByText(/No year stands out/)).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Best bets' })).toBeNull();
  });

  it('stays out of the way with too few years on file', () => {
    const { container } = renderVerdict(
      overview([year(2026, 3), year(2025, 10), year(2022, 40), year(2021, undefined)]),
    );
    expect(container).toBeEmptyDOMElement();
  });
});
