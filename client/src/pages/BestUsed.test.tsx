import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import BestUsed from './BestUsed';
import * as api from '../services/recordsApi';
import { HttpError } from '../services/http';
import type { BestUsedList } from '@carinfo/types/best-used.types';

vi.mock('../services/recordsApi', () => ({ getBestUsed: vi.fn(), getBestUsedIndex: vi.fn() }));

const LIST: BestUsedList = {
  body: 'suvs',
  budget: 15000,
  total: 84,
  models: [
    {
      make: 'Mitsubishi',
      name: 'Outlander',
      modelPath: '/models/mitsubishi/outlander',
      avoidPage: '/years-to-avoid/mitsubishi/outlander',
      years: [
        {
          year: 2017,
          path: '/models/mitsubishi/outlander/2017',
          from: 14500,
          standing: 'best',
          complaints: 40,
        },
        {
          year: 2014,
          path: '/models/mitsubishi/outlander/2014',
          from: 11500,
          standing: 'fewer',
          complaints: 60,
        },
      ],
      lead: {
        year: 2017,
        path: '/models/mitsubishi/outlander/2017',
        from: 14500,
        standing: 'best',
        complaints: 40,
        bodyStyle: 'suv',
        stars: 5,
        lPer100km: 8.7,
        recalls: 5,
      },
    },
  ],
  asOf: '2026-12-01',
};

const open = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/best-used" element={<BestUsed />} />
        <Route path="/best-used/:slug" element={<BestUsed />} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  vi.mocked(api.getBestUsed).mockReset();
  vi.mocked(api.getBestUsedIndex).mockReset();
});

describe('Best used cars by budget', () => {
  it('lists each model’s newest better year that fits, with what a buyer compares', async () => {
    vi.mocked(api.getBestUsed).mockResolvedValue(LIST);
    open('/best-used/suvs-under-15000');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Best used SUVs under $15,000' }),
    ).toBeInTheDocument();
    expect(api.getBestUsed).toHaveBeenCalledWith('suvs-under-15000', expect.anything());
    const lead = await screen.findByRole('link', { name: '2017 Mitsubishi Outlander' });
    expect(lead).toHaveAttribute('href', '/models/mitsubishi/outlander/2017');
    expect(
      screen.getByText(
        'one of its best years · 5-star crash rating · 8.7 L/100 km · 5 recalls in Canada',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('from $14,500')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '2014' })).toHaveAttribute(
      'href',
      '/models/mitsubishi/outlander/2014',
    );
    expect(screen.getByRole('link', { name: 'Years to avoid' })).toHaveAttribute(
      'href',
      '/years-to-avoid/mitsubishi/outlander',
    );
    expect(screen.getByText('The 1 newest of 84 models.')).toBeInTheDocument();
  });

  it('switches body and budget from the chips, the one in use marked', async () => {
    vi.mocked(api.getBestUsed).mockResolvedValue(LIST);
    open('/best-used/suvs-under-15000');
    const bodies = await screen.findByRole('list', { name: 'Body' });
    expect(within(bodies).getByRole('link', { name: 'SUVs' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(bodies).getByRole('link', { name: 'Pickups' })).toHaveAttribute(
      'href',
      '/best-used/pickups-under-15000',
    );
    const budgets = screen.getByRole('list', { name: 'Budget' });
    expect(within(budgets).getByRole('link', { name: 'under $20,000' })).toHaveAttribute(
      'href',
      '/best-used/suvs-under-20000',
    );
  });

  it('points an empty list to the next budget up', async () => {
    vi.mocked(api.getBestUsed).mockResolvedValue({
      ...LIST,
      body: 'pickups',
      budget: 5000,
      models: [],
      total: 0,
    });
    open('/best-used/pickups-under-5000');
    expect(await screen.findByText('None on file at this budget.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Try $10,000' })).toHaveAttribute(
      'href',
      '/best-used/pickups-under-10000',
    );
  });

  it('shows every list by body and budget, linking only those that hold models', async () => {
    vi.mocked(api.getBestUsedIndex).mockResolvedValue({
      bodies: ['cars', 'pickups'],
      budgets: [5000, 15000],
      counts: {
        'cars-under-5000': 23,
        'cars-under-15000': 260,
        'pickups-under-5000': 0,
        'pickups-under-15000': 16,
      },
    });
    open('/best-used');
    const table = await screen.findByRole('table', { name: 'Every list, by body and budget' });
    expect(within(table).getByRole('link', { name: '260 models' })).toHaveAttribute(
      'href',
      '/best-used/cars-under-15000',
    );
    const pickups = within(table).getByRole('row', { name: /Pickups/ });
    expect(within(pickups).getByText('none')).toBeInTheDocument();
    expect(within(pickups).getAllByRole('link')).toHaveLength(1);
  });

  it('says a list is not on file', async () => {
    vi.mocked(api.getBestUsed).mockRejectedValue(new HttpError('No such list', 404));
    open('/best-used/boats-under-15000');
    expect(await screen.findByText('No such list on CarInfo.')).toBeInTheDocument();
  });
});
