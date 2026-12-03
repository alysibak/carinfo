import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import LatestRecalls from './LatestRecalls';
import * as api from '../services/recordsApi';

vi.mock('../services/recordsApi', () => ({ getLatestRecalls: vi.fn() }));

describe('LatestRecalls', () => {
  it('lists the newest recalls, a line each, with the models’ pages and a way to the rest', async () => {
    vi.mocked(api.getLatestRecalls).mockResolvedValue([
      {
        number: '2026556',
        date: '2026-11-12',
        system: 'Airbag',
        kind: 'safety',
        units: 8646,
        summary:
          'Issue: \nOn certain vehicles, the airbag inflator could rupture. \n\nSafety Risk: \nInjury.',
        models: [
          {
            make: 'Toyota',
            name: 'Corolla',
            years: [[2003, 2008]],
            path: '/models/toyota/corolla',
          },
        ],
        moreModels: 4,
      },
    ]);
    render(
      <MemoryRouter>
        <LatestRecalls />
      </MemoryRouter>,
    );
    const section = screen.getByRole('region', { name: 'Latest recalls in Canada' });
    expect(within(section).getByRole('link', { name: 'All recalls' })).toHaveAttribute(
      'href',
      '/recalls',
    );
    expect(await within(section).findByRole('heading', { name: 'Airbags' })).toBeVisible();
    expect(section).toHaveTextContent('The airbag inflator could rupture.');
    expect(within(section).getByRole('link', { name: '2003–2008 Toyota Corolla' })).toHaveAttribute(
      'href',
      '/models/toyota/corolla',
    );
    expect(section).toHaveTextContent('and 4 more models');
    expect(api.getLatestRecalls).toHaveBeenCalledWith(5, expect.anything());
  });

  it('stays out of the way when the recalls cannot be loaded', async () => {
    vi.mocked(api.getLatestRecalls).mockRejectedValue(new Error('down'));
    const { container } = render(
      <MemoryRouter>
        <LatestRecalls />
      </MemoryRouter>,
    );
    await vi.waitFor(() => expect(container).toBeEmptyDOMElement());
  });
});
