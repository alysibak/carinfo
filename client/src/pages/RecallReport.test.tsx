import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import RecallReport from './RecallReport';
import * as api from '../services/recordsApi';
import { HttpError } from '../services/http';
import type { RecallReport as Report } from '@carinfo/types/records.types';

vi.mock('../services/recordsApi', () => ({ getRecallReport: vi.fn() }));

const REPORT: Report = {
  year: 2025,
  partial: false,
  recalls: 328,
  units: 3184190,
  before: { recalls: 316, units: 2400000, opened: 29 },
  byMonth: Array.from({ length: 12 }, (_, i) => ({
    month: `2025-${String(i + 1).padStart(2, '0')}`,
    count: i === 2 ? 40 : 20,
  })),
  makes: [
    { label: 'Ford', path: '/makes/ford', recalls: 97 },
    { label: 'Lincoln', path: '/makes/lincoln', recalls: 43 },
    { label: 'BMW', path: '/makes/bmw', recalls: 11 },
    { label: 'Hyundai', path: '/makes/hyundai', recalls: 11 },
  ],
  models: [
    { label: 'Ford F-150', path: '/models/ford/f-150', recalls: 24 },
    { label: 'Freightliner Sprinter', recalls: 3 },
  ],
  systems: [{ label: 'Seats And Restraints', recalls: 30 }],
  biggest: [
    {
      number: '2025636',
      date: '2025-11-20',
      system: 'Visual System',
      kind: 'safety',
      units: 332486,
      summary:
        'Issue: On certain vehicles, the rearview camera image may not display. Safety risk: Less visibility.',
      models: [{ make: 'Hyundai', name: 'Elantra', years: [[2021, 2025]], path: '/x' }],
      moreModels: 3,
    },
  ],
  investigations: {
    opened: 31,
    closed: 28,
    closedWithRecall: 13,
    latest: [
      {
        id: 'PE25010',
        kind: 'PE',
        opened: '2025-12-02',
        component: 'AIR BAGS',
        subject: 'AIR BAG INFLATOR RUPTURE',
        models: [{ make: 'Kia', name: 'Soul', years: [[2020, 2022]] }],
        moreModels: 0,
      },
      {
        id: 'RQ25003',
        kind: 'RQ',
        opened: '2025-06-01',
        closed: '2025-10-01',
        recall: '25V123000',
        component: 'ENGINE',
        subject: 'Engine stall',
        models: [],
        moreModels: 0,
      },
    ],
  },
  years: [2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018, 2017],
  asOf: '2026-12-01',
};

function Where() {
  const { pathname } = useLocation();
  return <output data-testid="where">{pathname}</output>;
}

const open = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/recall-report" element={<RecallReport />} />
        <Route path="/recall-report/:year" element={<RecallReport />} />
        <Route path="*" element={null} />
      </Routes>
      <Where />
    </MemoryRouter>,
  );

describe('the recall report', () => {
  beforeEach(() => {
    vi.mocked(api.getRecallReport).mockReset();
  });

  it('asks for the year in the address, or the latest', async () => {
    vi.mocked(api.getRecallReport).mockResolvedValue(REPORT);
    open('/recall-report/2025');
    await screen.findByRole('heading', { level: 1, name: 'Recall report 2025' });
    expect(api.getRecallReport).toHaveBeenCalledWith('2025', expect.anything());

    vi.mocked(api.getRecallReport).mockClear();
    open('/recall-report');
    await screen.findAllByRole('heading', { level: 1, name: 'Recall report 2025' });
    expect(api.getRecallReport).toHaveBeenCalledWith(undefined, expect.anything());
  });

  it('leads with the year’s counts against the year before', async () => {
    vi.mocked(api.getRecallReport).mockResolvedValue(REPORT);
    open('/recall-report/2025');
    await screen.findByRole('heading', { level: 1, name: 'Recall report 2025' });
    const recalls = screen.getByText('recalls in Canada').parentElement!;
    expect(recalls).toHaveTextContent('328');
    expect(recalls).toHaveTextContent('316 in 2024');
    // Millions shortened, read out in full.
    const vehicles = screen.getByText('vehicles covered').parentElement!;
    expect(vehicles).toHaveTextContent('3.2M');
    expect(vehicles).toHaveTextContent('3,184,190');
    expect(vehicles).toHaveTextContent('2.4M in 2024');
    expect(screen.getByText('investigations opened by NHTSA').parentElement).toHaveTextContent(
      '29 in 2024',
    );
  });

  it('says so far of a year still going, against the year before to the day', async () => {
    vi.mocked(api.getRecallReport).mockResolvedValue({
      ...REPORT,
      year: 2026,
      partial: true,
      before: { recalls: 290, units: 2100000, opened: 27, to: '2025-11-14' },
      byMonth: REPORT.byMonth.slice(0, 11).map((m) => ({ ...m, month: `2026${m.month.slice(4)}` })),
    });
    open('/recall-report');
    await screen.findByRole('heading', { level: 1, name: 'Recall report 2026' });
    expect(screen.getByText('recalls in Canada so far').parentElement).toHaveTextContent(
      '290 to November 14, 2025',
    );
    // December to come: no bar, so no link.
    const months = screen.getByRole('region', { name: 'Recalls by month' });
    expect(within(months).getAllByRole('link')).toHaveLength(11);
  });

  it('opens a month’s recalls from its bar', async () => {
    vi.mocked(api.getRecallReport).mockResolvedValue(REPORT);
    open('/recall-report/2025');
    const months = await screen.findByRole('region', { name: 'Recalls by month' });
    const march = within(months).getByRole('link', { name: 'March 2025: 40 recalls' });
    expect(march).toHaveAttribute('href', '/recalls/2025-03');
  });

  it('ranks makes, models and systems, equal counts sharing a place', async () => {
    vi.mocked(api.getRecallReport).mockResolvedValue(REPORT);
    open('/recall-report/2025');
    const makes = await screen.findByRole('region', { name: 'Most recalled makes' });
    const rows = within(makes).getAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual([
      '1Ford97',
      '2Lincoln43',
      '3BMW11',
      '3Hyundai11',
    ]);
    expect(within(makes).getByRole('link', { name: 'Ford' })).toHaveAttribute(
      'href',
      '/makes/ford',
    );
    // A model the site has no page for is named, not linked.
    const models = screen.getByRole('region', { name: 'Most recalled models' });
    expect(within(models).getByText('Freightliner Sprinter').closest('a')).toBeNull();
    // Systems in plain words.
    const systems = screen.getByRole('region', { name: 'What was recalled' });
    expect(systems).toHaveTextContent('Seats and restraints');
  });

  it('lists the biggest recalls, each to its notice in the month’s list', async () => {
    vi.mocked(api.getRecallReport).mockResolvedValue(REPORT);
    open('/recall-report/2025');
    const biggest = await screen.findByRole('region', { name: 'The biggest recalls' });
    expect(biggest).toHaveTextContent('Visibility');
    expect(biggest).toHaveTextContent('The rearview camera image may not display.');
    expect(biggest).toHaveTextContent('332,486');
    expect(within(biggest).getByRole('link', { name: 'Recall 2025636' })).toHaveAttribute(
      'href',
      '/recalls/2025-11#recall-2025636',
    );
    expect(biggest).toHaveTextContent('and 3 more models');
  });

  it('counts NHTSA’s investigations and lists the latest opened, open or not', async () => {
    vi.mocked(api.getRecallReport).mockResolvedValue(REPORT);
    open('/recall-report/2025');
    const section = await screen.findByRole('region', { name: 'NHTSA’s investigations' });
    expect(section).toHaveTextContent('NHTSA closed 28 investigations in 2025, 13 with a recall.');
    const [first, second] = within(section)
      .getAllByRole('heading', { level: 3 })
      .map((heading) => heading.closest('li')!);
    expect(first).toHaveTextContent('Air bag inflator rupture');
    expect(first).toHaveTextContent('still open');
    expect(second).toHaveTextContent('led to recall 25V123000');
  });

  it('chooses a year from its chip or, for earlier years, the list', async () => {
    vi.mocked(api.getRecallReport).mockResolvedValue(REPORT);
    open('/recall-report/2025');
    const years = await screen.findByRole('navigation', { name: 'Years' });
    expect(within(years).getByRole('link', { name: '2025' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(years).getAllByRole('link')).toHaveLength(8);
    fireEvent.change(within(years).getByRole('combobox'), { target: { value: '2017' } });
    expect(screen.getByTestId('where')).toHaveTextContent('/recall-report/2017');
  });

  it('keeps the year chips’ room while the report comes, then puts the chips there', async () => {
    let answer: (report: Report) => void = () => {};
    vi.mocked(api.getRecallReport).mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const { container } = open('/recall-report/2025');
    const pending = container.querySelector('[aria-hidden] ul');
    // As many chips as the report shows, unseen.
    expect(pending?.querySelectorAll('li')).toHaveLength(8);
    expect(screen.queryByRole('navigation', { name: 'Years' })).toBeNull();

    answer(REPORT);
    const years = await screen.findByRole('navigation', { name: 'Years' });
    expect(within(years).getAllByRole('link')).toHaveLength(8);
    expect(container.querySelector('[aria-hidden] ul')).toBeNull();
  });

  it('holds no room for the years where the report cannot be loaded', async () => {
    vi.mocked(api.getRecallReport).mockRejectedValue(new Error('offline'));
    const { container } = open('/recall-report/2025');
    expect(await screen.findByText('Could not load the records. Try again.')).toBeVisible();
    expect(container.querySelector('[aria-hidden] ul')).toBeNull();
  });

  it('says so of a year without a report, and of a failure', async () => {
    vi.mocked(api.getRecallReport).mockRejectedValue(new HttpError('Not found', 404));
    open('/recall-report/1890');
    expect(await screen.findByText(/No report for that year/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'The latest report' })).toHaveAttribute(
      'href',
      '/recall-report',
    );

    vi.mocked(api.getRecallReport).mockRejectedValue(new Error('offline'));
    open('/recall-report/2024');
    expect(await screen.findByText('Could not load the records. Try again.')).toBeInTheDocument();
  });
});
