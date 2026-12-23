import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Recalls from './Recalls';
import * as api from '../services/recordsApi';
import { HttpError } from '../services/http';
import type { RecallFeed, RecallFeedItem } from '@carinfo/types/records.types';

vi.mock('../services/recordsApi', () => ({ getRecallFeed: vi.fn() }));

const recall = (
  number: string,
  date: string,
  extra: Partial<RecallFeedItem> = {},
): RecallFeedItem => ({
  number,
  date,
  system: 'Seats And Restraints',
  kind: 'safety',
  units: 8646,
  summary:
    'Issue: \nOn certain vehicles, the seat belt could unlatch. This is rare. \n\nSafety Risk: \nInjury. \n\nCorrective Actions: \nDealers will replace it.',
  models: [
    { make: 'Toyota', name: 'Corolla', years: [[2003, 2008]], path: '/models/toyota/corolla' },
    { make: 'Lexus', name: 'SC', years: [[2005, 2005]] },
  ],
  moreModels: 3,
  ...extra,
});

// Fourteen months on file: twelve as chips, two in the list.
const months = Array.from({ length: 14 }, (_, i) => {
  const d = new Date(Date.UTC(2026, 10 - i, 1));
  return { month: d.toISOString().slice(0, 7), count: 10 + i };
});

const latest: RecallFeed = {
  recalls: [
    recall('2026556', '2026-11-12'),
    recall('2026531', '2026-10-29', { kind: 'compliance' }),
  ],
  months,
  asOf: '2026-12-02',
};

function Where() {
  return <span data-testid="where">{useLocation().pathname}</span>;
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/recalls" element={<Recalls />} />
        <Route path="/recalls/:month" element={<Recalls />} />
      </Routes>
      <Where />
    </MemoryRouter>,
  );
}

describe('Recalls', () => {
  beforeEach(() => {
    vi.mocked(api.getRecallFeed).mockResolvedValue(latest);
  });

  it('lists the latest recalls by month, each with its models’ pages and the notice a tap away', async () => {
    renderAt('/recalls');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Latest recalls in Canada' }),
    ).toBeVisible();
    expect(await screen.findByRole('heading', { name: 'November 2026' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'October 2026' })).toBeVisible();
    expect(api.getRecallFeed).toHaveBeenCalledWith(undefined, expect.anything());

    const [first, second] = screen
      .getAllByRole('listitem')
      .filter((li) => li.querySelector('time'));
    expect(within(first).getByRole('heading', { level: 3 })).toHaveTextContent(
      'Seats and restraints',
    );
    expect(first).toHaveTextContent('The seat belt could unlatch.');
    expect(within(first).getByRole('link', { name: '2003–2008 Toyota Corolla' })).toHaveAttribute(
      'href',
      '/models/toyota/corolla',
    );
    // No page on the site: named, not linked.
    expect(within(first).queryByRole('link', { name: /Lexus SC/ })).toBeNull();
    expect(first).toHaveTextContent('2005 Lexus SC');
    expect(first).toHaveTextContent('and 3 more models');
    expect(first).toHaveTextContent('8,646 in Canada · Recall 2026556');
    expect(within(first).getByText('Dealers will replace it.')).not.toBeVisible();
    expect(second.querySelector('h3')).toHaveTextContent('Seats and restraints · compliance');
    // Each recall can be linked to, as the feed does.
    expect(first).toHaveAttribute('id', 'recall-2026556');
    expect(screen.getByRole('link', { name: 'Check a VIN' })).toHaveAttribute('href', '/vin');
    expect(screen.getByRole('link', { name: 'Follow new recalls (RSS)' })).toHaveAttribute(
      'href',
      '/recalls.xml',
    );

    // The months: the latest lit, the newest twelve as links, the rest in a list.
    const nav = screen.getByRole('navigation', { name: 'Months' });
    expect(within(nav).getByRole('link', { name: 'Latest' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(nav).getByRole('link', { name: /^Nov 2026, 10$/ })).toHaveAttribute(
      'href',
      '/recalls/2026-11',
    );
    fireEvent.change(within(nav).getByRole('combobox', { name: 'Earlier months' }), {
      target: { value: months[13].month },
    });
    expect(screen.getByTestId('where')).toHaveTextContent(`/recalls/${months[13].month}`);
  });

  it('shows a month’s recalls, with the months either side', async () => {
    vi.mocked(api.getRecallFeed).mockResolvedValue({
      month: '2026-10',
      recalls: [recall('2026531', '2026-10-29')],
      months,
    });
    renderAt('/recalls/2026-10');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Recalls in Canada, October 2026' }),
    ).toBeVisible();
    expect(api.getRecallFeed).toHaveBeenCalledWith('2026-10', expect.anything());
    expect(await screen.findByText('1 recall')).toBeVisible();
    const around = screen.getByRole('navigation', { name: 'Other months' });
    expect(within(around).getByRole('link', { name: '← September 2026' })).toHaveAttribute(
      'href',
      '/recalls/2026-09',
    );
    expect(within(around).getByRole('link', { name: 'November 2026 →' })).toHaveAttribute(
      'href',
      '/recalls/2026-11',
    );
  });

  it('says so for a month without recalls', async () => {
    vi.mocked(api.getRecallFeed).mockRejectedValue(new HttpError('Not found', 404));
    renderAt('/recalls/1980-01');
    expect(await screen.findByText('No recalls on file for that month.')).toBeVisible();
    expect(screen.getByRole('link', { name: 'See the latest' })).toHaveAttribute(
      'href',
      '/recalls',
    );
  });

  // The chips came with the feed and pushed the list down a row or two.
  it('keeps the month chips’ room while the feed comes, then puts the chips there', async () => {
    let answer: (feed: RecallFeed) => void = () => {};
    vi.mocked(api.getRecallFeed).mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const { container } = renderAt('/recalls');
    const pending = container.querySelector('[aria-hidden] ul');
    // "Latest" and the twelve months before this one, unseen.
    expect(pending?.querySelectorAll('li')).toHaveLength(13);
    expect(screen.queryByRole('navigation', { name: 'Months' })).toBeNull();

    answer(latest);
    const nav = await screen.findByRole('navigation', { name: 'Months' });
    expect(within(nav).getAllByRole('listitem')).toHaveLength(13);
    expect(container.querySelector('[aria-hidden] ul')).toBeNull();
  });

  it('holds no room where the feed cannot be loaded', async () => {
    vi.mocked(api.getRecallFeed).mockRejectedValue(new Error('down'));
    const { container } = renderAt('/recalls');
    expect(await screen.findByText('Could not load the recalls.')).toBeVisible();
    expect(container.querySelector('[aria-hidden] ul')).toBeNull();
  });

  // The app put on a phone's home screen has no reload button: this is the way.
  it('asks for the feed again on Try again', async () => {
    vi.mocked(api.getRecallFeed).mockClear();
    vi.mocked(api.getRecallFeed).mockRejectedValueOnce(new Error('down')).mockResolvedValue(latest);
    renderAt('/recalls');
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('navigation', { name: 'Months' })).toBeInTheDocument();
    expect(screen.queryByText('Could not load the recalls.')).toBeNull();
    expect(api.getRecallFeed).toHaveBeenCalledTimes(2);
  });
});
