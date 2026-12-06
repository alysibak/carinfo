import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import YearsToAvoid from './YearsToAvoid';
import * as api from '../services/recordsApi';
import type { YearsToAvoidIndex } from '@carinfo/types/years-to-avoid.types';

vi.mock('../services/recordsApi', () => ({ getYearsToAvoid: vi.fn() }));

const INDEX: YearsToAvoidIndex = {
  models: [
    { make: 'Acura', name: 'NSX', page: '/years-to-avoid/acura/nsx', avoid: [], best: [2022] },
    {
      make: 'Mercedes-Benz',
      name: 'C-Class',
      page: '/years-to-avoid/mercedes-benz/c-class',
      avoid: [{ year: 2015, times: 2.4 }],
      best: [],
    },
    {
      make: 'Toyota',
      name: 'RAV4',
      page: '/years-to-avoid/toyota/rav4',
      avoid: [
        { year: 2007, times: 3.2 },
        { year: 2019, times: 2.9 },
      ],
      best: [2022],
    },
  ],
  worst: [
    {
      make: 'Toyota',
      name: 'Sequoia',
      page: '/years-to-avoid/toyota/sequoia',
      year: 2003,
      complaints: 672,
      times: 39.5,
    },
  ],
  asOf: '2026-12-01',
};

beforeEach(() => {
  vi.mocked(api.getYearsToAvoid).mockResolvedValue(INDEX);
});

const open = () =>
  render(
    <MemoryRouter>
      <YearsToAvoid />
    </MemoryRouter>,
  );

describe('Years to avoid, every model', () => {
  it('leads with the worst years on record, each against its own model', async () => {
    open();
    const worst = await screen.findByRole('region', { name: 'The worst years on record' });
    const link = within(worst).getByRole('link', { name: /2003 Toyota Sequoia/ });
    expect(link).toHaveAttribute('href', '/years-to-avoid/toyota/sequoia');
    expect(link).toHaveTextContent('39.5×');
    expect(link).toHaveTextContent('672 complaints');
  });

  it('lists every model by make with its years to avoid and best years', async () => {
    open();
    const every = await screen.findByRole('region', { name: 'Every model' });
    expect(within(every).getByRole('heading', { name: 'Toyota' })).toBeInTheDocument();
    expect(within(every).getByRole('link', { name: 'RAV4' })).toHaveAttribute(
      'href',
      '/years-to-avoid/toyota/rav4',
    );
    expect(within(every).getByText('2007, 2019')).toBeInTheDocument();
    expect(within(every).getByText('No year to avoid')).toBeInTheDocument();
    expect(within(every).getByText('3 models')).toBeInTheDocument();
  });

  it('finds a model by name, whatever its spelling of dashes and spaces', async () => {
    open();
    const box = await screen.findByRole('searchbox', { name: 'Find a model' });
    fireEvent.change(box, { target: { value: 'mercedes benz c class' } });
    const every = screen.getByRole('region', { name: 'Every model' });
    expect(within(every).getByRole('link', { name: 'C-Class' })).toBeInTheDocument();
    expect(within(every).queryByRole('link', { name: 'RAV4' })).toBeNull();
    expect(within(every).getByText('1 model')).toBeInTheDocument();
  });
});
