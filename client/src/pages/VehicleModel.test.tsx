import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import VehicleModel from './VehicleModel';
import VehicleMake from './VehicleMake';
import * as api from '../services/api';
import { HttpError } from '../services/http';
import type { VehicleMakePage, VehicleModelPage } from '../types/vehicle.types';
import { useWatchedVehiclesStore } from '../stores/watchedVehiclesStore';
import WatchedVehicles from '../components/WatchedVehicles';

vi.mock('../services/api', () => ({ getVehicleModel: vi.fn(), getVehicleMake: vi.fn() }));

const recall = (number: string, date: string, years: number[], summary: string) => ({
  number,
  date,
  years,
  system: 'Brakes',
  kind: 'safety' as const,
  units: 4759,
  maker: '0160',
  summary,
});

const f250: VehicleModelPage = {
  kind: 'heavy-duty',
  make: { name: 'Ford', slug: 'ford', path: '/heavy-duty/ford' },
  name: 'F-250',
  slug: 'f-250',
  path: '/heavy-duty/ford/f-250',
  aka: ['W2B', 'X2B'],
  first: 2012,
  last: 2015,
  years: [
    { year: 2012, recalls: 1, complaints: 0 },
    { year: 2014, recalls: 2, complaints: 8 },
    { year: 2015, recalls: 1, complaints: 3 },
  ],
  recalls: [
    recall(
      '2015123',
      '2015-07-02',
      [2014, 2015],
      'Issue: On certain vehicles, the tailgate latch may not hold the tailgate shut. Safety Risk: The tailgate could open while driving. Corrective Actions: Dealers will replace the latch.',
    ),
    recall(
      '2014222',
      '2014-06-17',
      [2014],
      'On certain trucks, the front brake line may be pinched.',
    ),
    recall('2012001', '2012-01-05', [2012], 'On certain vehicles, the parking brake may not hold.'),
  ],
  complaints: {
    '2014': {
      complaints: 8,
      crashes: 1,
      fires: 0,
      injuries: 1,
      deaths: 0,
      parts: [['SERVICE BRAKES', 3]],
    },
    '2015': { complaints: 3, crashes: 0, fires: 0, injuries: 0, deaths: 0, parts: [['ENGINE', 2]] },
  },
  filedAs: ['F-250 SD'],
  siblings: [{ name: 'F-350', path: '/heavy-duty/ford/f-350', recalls: 18 }],
  newest: '2026-10-22',
};

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/heavy-duty/:make" element={<VehicleMake kind="heavy-duty" />} />
        <Route
          path="/heavy-duty/:make/:model/:year?"
          element={<VehicleModel kind="heavy-duty" />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe('VehicleModel', () => {
  // A block, not an expression: a function returned here would run again as a cleanup.
  beforeEach(() => {
    vi.mocked(api.getVehicleModel).mockResolvedValue(f250);
  });

  it('lists every recall, newest first, with the model years each takes in', async () => {
    renderAt('/heavy-duty/ford/f-250');
    expect(await screen.findByRole('heading', { name: 'Ford F-250' })).toBeVisible();
    expect(screen.getByText(/codes W2B, X2B/)).toBeVisible();
    // Each recall a row that opens to its notice.
    const items = screen.getAllByRole('listitem').filter((item) => item.querySelector('details'));
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent('The tailgate latch may not hold the tailgate shut.');
    expect(items[0]).toHaveTextContent('2014–2015 models');
    expect(items[0]).toHaveTextContent('Ford’s number 0160');
    // Complaints over every year, with a way to each year.
    expect(screen.getByRole('link', { name: /2014.*8/ })).toHaveAttribute(
      'href',
      '/heavy-duty/ford/f-250/2014',
    );
  });

  it('leads with what it is and its years, then its recalls, then owners’ complaints', async () => {
    renderAt('/heavy-duty/ford/f-250');
    expect(await screen.findByRole('heading', { level: 1, name: /Ford F-250/ })).toBeVisible();
    expect(screen.getByText(/model years 2012–2015/)).toBeVisible();
    // What people come for first: the recalls, then what owners report.
    const headings = screen.getAllByRole('heading').map((h) => h.textContent ?? '');
    const recalls = headings.findIndex((h) => /recall/i.test(h));
    const complaints = headings.findIndex((h) => /Owner complaints/.test(h));
    expect(recalls).toBeGreaterThan(-1);
    expect(complaints).toBeGreaterThan(recalls);
  });

  it('narrows to one year, and a year with nothing on file says so', async () => {
    renderAt('/heavy-duty/ford/f-250/2014');
    expect(await screen.findByRole('heading', { name: '2014 Ford F-250' })).toBeVisible();
    expect(screen.getByText('The front brake line may be pinched.')).toBeVisible();
    expect(screen.queryByText('The parking brake may not hold.')).toBeNull();
    expect(screen.getByText('1 crash · 1 injury')).toBeVisible();
    const strip = screen.getByRole('navigation', { name: 'Model year' });
    expect(within(strip).getByRole('link', { current: 'page' })).toHaveTextContent('2014');
    // 2013 has no record, but is a year in the model's span: plain years, no counts.
    expect(within(strip).getByRole('link', { name: '2013' })).toBeVisible();
    expect(within(strip).getByRole('link', { name: '2015' })).toBeVisible();
  });

  it('says so for a year with no recall', async () => {
    renderAt('/heavy-duty/ford/f-250/2013');
    expect(await screen.findByText('None on file for the 2013 Ford F-250.')).toBeVisible();
  });

  it('answers a year outside the model’s', async () => {
    renderAt('/heavy-duty/ford/f-250/1990');
    expect(await screen.findByRole('heading', { name: 'Year not on file' })).toBeVisible();
  });

  it('answers a model not on file', async () => {
    vi.mocked(api.getVehicleModel).mockImplementation(() =>
      Promise.reject(new HttpError('Not found', 404)),
    );
    renderAt('/heavy-duty/ford/no-such-model');
    expect(await screen.findByRole('heading', { name: 'Model not found' })).toBeVisible();
  });

  it('names a model filed under its make alone as one with no name', async () => {
    vi.mocked(api.getVehicleModel).mockResolvedValue({ ...f250, name: '(model not named)' });
    renderAt('/heavy-duty/ford/ford');
    expect(await screen.findByRole('heading', { name: 'Ford (model not named)' })).toBeVisible();
  });
});

const ford: VehicleMakePage = {
  kind: 'heavy-duty',
  name: 'Ford',
  slug: 'ford',
  path: '/heavy-duty/ford',
  recalls: 130,
  models: [
    {
      name: 'F-350',
      slug: 'f-350',
      path: '/heavy-duty/ford/f-350',
      recalls: 18,
      complaints: 1200,
      first: 1998,
      last: 2026,
      latest: '2026-04-30',
    },
    {
      name: 'F-250',
      slug: 'f-250',
      path: '/heavy-duty/ford/f-250',
      aka: ['X2B'],
      recalls: 12,
      complaints: 192,
      first: 2006,
      last: 2026,
      latest: '2025-01-02',
    },
    {
      name: 'E-350',
      slug: 'e-350',
      path: '/heavy-duty/ford/e-350',
      recalls: 20,
      complaints: 0,
      first: 1990,
      last: 2010,
      latest: '2009-03-01',
    },
    ...Array.from({ length: 8 }, (_, i) => ({
      name: `Model ${i}`,
      slug: `model-${i}`,
      path: `/heavy-duty/ford/model-${i}`,
      recalls: 1,
      complaints: 0,
      first: 2000,
      last: 2001,
    })),
  ],
};

describe('VehicleMake', () => {
  beforeEach(() => {
    vi.mocked(api.getVehicleMake).mockResolvedValue(ford);
  });

  it('lists the models A to Z, and by most recalls or newest on a tap', async () => {
    renderAt('/heavy-duty/ford');
    expect(
      await screen.findByRole('heading', { name: 'Ford heavy-duty pickups and vans' }),
    ).toBeVisible();
    const names = () =>
      screen
        .getAllByRole('link')
        .map((link) => /^[EF]-\d{3}/.exec(link.textContent ?? '')?.[0])
        .filter(Boolean);
    // A to Z first, as a reader looks a name up; then by most recalls on a tap.
    expect(names()).toEqual(['E-350', 'F-250', 'F-350']);
    fireEvent.click(screen.getByRole('button', { name: 'Most recalls' }));
    expect(names()).toEqual(['E-350', 'F-350', 'F-250']);
    expect(screen.getByRole('button', { name: 'Newest first' })).toBeVisible();
    expect(screen.getByText(/1,200 complaints/)).toBeVisible();
  });

  it('filters by name or a code it is filed under', async () => {
    renderAt('/heavy-duty/ford');
    fireEvent.change(await screen.findByLabelText('Filter models'), { target: { value: 'x2b' } });
    expect(screen.getByRole('link', { name: /F-250/ })).toBeVisible();
    expect(screen.queryByRole('link', { name: /F-350/ })).toBeNull();
  });
});

describe('watching for recalls', () => {
  beforeEach(() => {
    vi.mocked(api.getVehicleModel).mockResolvedValue(f250);
    useWatchedVehiclesStore.setState({ items: [] });
  });

  it('watches the year in view, noting its recalls on file as seen', async () => {
    renderAt('/heavy-duty/ford/f-250/2014');
    fireEvent.click(await screen.findByRole('button', { name: 'Watch for new recalls' }));
    // Waited for: on a busy machine the click can come before the page, just
    // shown, follows its store.
    expect(
      await screen.findByRole('button', { name: '✓ Watching for new recalls' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(useWatchedVehiclesStore.getState().items).toEqual([
      expect.objectContaining({
        path: '/heavy-duty/ford/f-250',
        year: 2014,
        seen: ['2015123', '2014222'],
      }),
    ]);
  });

  it('marks a recall added since the last look as new, once', async () => {
    useWatchedVehiclesStore.setState({
      items: [
        {
          path: '/heavy-duty/ford/f-250',
          year: 2014,
          kind: 'heavy-duty',
          make: 'Ford',
          name: 'F-250',
          seen: ['2014222'],
        },
      ],
    });
    renderAt('/heavy-duty/ford/f-250/2014');
    await screen.findByText('New');
    const rows = screen.getAllByRole('listitem');
    const fresh = rows.filter(
      (row) => row.querySelector('details') && /New/.test(row.textContent ?? ''),
    );
    expect(fresh).toHaveLength(1);
    expect(fresh[0]).toHaveTextContent('The tailgate latch may not hold the tailgate shut.');
    expect(useWatchedVehiclesStore.getState().items[0].seen).toEqual(
      expect.arrayContaining(['2014222', '2015123']),
    );
  });

  it('lists what is watched on the page of every kind, with what is new', async () => {
    useWatchedVehiclesStore.setState({
      items: [
        {
          path: '/heavy-duty/ford/f-250',
          year: 2014,
          kind: 'heavy-duty',
          make: 'Ford',
          name: 'F-250',
          seen: ['2014222'],
        },
      ],
    });
    render(
      <MemoryRouter>
        <WatchedVehicles />
      </MemoryRouter>,
    );
    const link = await screen.findByRole('link', { name: /2014 Ford F-250/ });
    expect(link).toHaveAttribute('href', '/heavy-duty/ford/f-250/2014');
    expect(await screen.findByText('1 new recall')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Stop watching the 2014 Ford F-250' }));
    expect(useWatchedVehiclesStore.getState().items).toEqual([]);
  });
});
