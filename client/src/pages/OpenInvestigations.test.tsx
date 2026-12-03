import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import OpenInvestigations from './OpenInvestigations';
import * as api from '../services/recordsApi';
import type { InvestigationFeed } from '@carinfo/types/records.types';

vi.mock('../services/recordsApi', () => ({ getInvestigationFeed: vi.fn() }));

const feed: InvestigationFeed = {
  open: [
    {
      id: 'EA26007',
      kind: 'EA',
      opened: '2026-11-13',
      component: 'ELECTRICAL SYSTEM',
      subject: 'No Restart After Auto Start/Stop Engages',
      summary: 'The agency received reports of engines not restarting.',
      models: [{ make: 'Acura', name: 'MDX', years: [[2024, 2026]], path: '/models/acura/mdx' }],
      moreModels: 0,
    },
    {
      id: 'PE26008',
      kind: 'PE',
      opened: '2026-11-06',
      component: 'AIR BAGS',
      subject: 'BURN INJURIES FROM SIDE AIRBAG DEPLOYMENT',
      models: [
        { make: 'Ford', name: 'Explorer', years: [[2021, 2026]], path: '/models/ford/explorer' },
      ],
      moreModels: 0,
    },
  ],
  closed: [
    {
      id: 'PE25001',
      kind: 'PE',
      opened: '2025-01-10',
      closed: '2026-03-02',
      recall: '26V101000',
      component: 'SERVICE BRAKES',
      subject: 'Brake hose rupture',
      models: [{ make: 'Ford', name: 'F-150', years: [[2021, 2023]], path: '/models/ford/f-150' }],
      moreModels: 0,
    },
  ],
  asOf: '2026-12-02',
};

describe('OpenInvestigations', () => {
  it('lists the open investigations and the recalls the closed ones led to, by make', async () => {
    vi.mocked(api.getInvestigationFeed).mockResolvedValue(feed);
    render(
      <MemoryRouter>
        <OpenInvestigations />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Open investigations' })).toBeVisible();
    const open = (await screen.findByRole('heading', { name: 'Open' })).closest('section')!;
    expect(
      within(open)
        .getAllByRole('heading', { level: 3 })
        .map((h) => h.textContent),
    ).toEqual([
      'No Restart After Auto Start/Stop Engages',
      'Burn injuries from side airbag deployment',
    ]);
    expect(open).toHaveTextContent('Electrical system · Engineering analysis EA26007');
    expect(within(open).getByRole('link', { name: '2024–2026 Acura MDX' })).toHaveAttribute(
      'href',
      '/models/acura/mdx',
    );
    const closed = screen
      .getByRole('heading', { name: 'Closed in the last year' })
      .closest('section')!;
    expect(closed).toHaveTextContent('led to recall 26V101000');

    // One make at a time.
    fireEvent.change(screen.getByRole('combobox', { name: 'Make' }), {
      target: { value: 'Acura' },
    });
    expect(within(open).getAllByRole('heading', { level: 3 })).toHaveLength(1);
    expect(screen.queryByRole('heading', { name: 'Closed in the last year' })).toBeNull();
  });

  it('says so when they cannot be loaded', async () => {
    vi.mocked(api.getInvestigationFeed).mockRejectedValue(new Error('down'));
    render(
      <MemoryRouter>
        <OpenInvestigations />
      </MemoryRouter>,
    );
    expect(await screen.findByText('Could not load the investigations. Try again.')).toBeVisible();
  });
});
