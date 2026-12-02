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

const glide: VehicleModelPage = {
  kind: 'motorcycles',
  make: { name: 'Harley-Davidson', slug: 'harley-davidson', path: '/motorcycles/harley-davidson' },
  name: 'Street Glide',
  slug: 'street-glide',
  path: '/motorcycles/harley-davidson/street-glide',
  aka: ['FLHX', 'FLHXI'],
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
      'Issue: On certain motorcycles, the saddlebag mounts may not secure the saddlebags. Safety Risk: A saddlebag could fall off. Corrective Actions: Dealers will replace the mounts.',
    ),
    recall(
      '2014222',
      '2014-06-17',
      [2014],
      'On certain motorcycles, the front brake line may be pinched.',
    ),
    recall(
      '2012001',
      '2012-01-05',
      [2012],
      'On certain motorcycles, the clutch may not disengage.',
    ),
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
  filedAs: ['FLHX'],
  siblings: [{ name: 'Road Glide', path: '/motorcycles/harley-davidson/road-glide', recalls: 18 }],
  newest: '2026-10-22',
};

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/motorcycles/:make" element={<VehicleMake kind="motorcycles" />} />
        <Route
          path="/motorcycles/:make/:model/:year?"
          element={<VehicleModel kind="motorcycles" />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe('VehicleModel', () => {
  // A block, not an expression: a function returned here would run again as a cleanup.
  beforeEach(() => {
    vi.mocked(api.getVehicleModel).mockResolvedValue(glide);
  });

  it('lists every recall, newest first, with the model years each takes in', async () => {
    renderAt('/motorcycles/harley-davidson/street-glide');
    expect(
      await screen.findByRole('heading', { name: 'Harley-Davidson Street Glide' }),
    ).toBeVisible();
    expect(screen.getByText(/codes FLHX, FLHXI/)).toBeVisible();
    // Each recall a row that opens to its notice.
    const items = screen.getAllByRole('listitem').filter((item) => item.querySelector('details'));
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent('The saddlebag mounts may not secure the saddlebags.');
    expect(items[0]).toHaveTextContent('2014–2015 models');
    expect(items[0]).toHaveTextContent('Harley-Davidson’s number 0160');
    // Complaints over every year, with a way to each year.
    expect(screen.getByRole('link', { name: /2014.*8/ })).toHaveAttribute(
      'href',
      '/motorcycles/harley-davidson/street-glide/2014',
    );
  });

  it('leads with what it is and its years, then its recalls, then owners’ complaints', async () => {
    renderAt('/motorcycles/harley-davidson/street-glide');
    expect(
      await screen.findByRole('heading', { level: 1, name: /Harley-Davidson Street Glide/ }),
    ).toBeVisible();
    expect(screen.getByText(/model years 2012–2015/)).toBeVisible();
    // What people come for first: the recalls, then what owners report.
    const headings = screen.getAllByRole('heading').map((h) => h.textContent ?? '');
    const recalls = headings.findIndex((h) => /recall/i.test(h));
    const complaints = headings.findIndex((h) => /Owner complaints/.test(h));
    expect(recalls).toBeGreaterThan(-1);
    expect(complaints).toBeGreaterThan(recalls);
  });

  it('narrows to one year, and a year with nothing on file says so', async () => {
    renderAt('/motorcycles/harley-davidson/street-glide/2014');
    expect(
      await screen.findByRole('heading', { name: '2014 Harley-Davidson Street Glide' }),
    ).toBeVisible();
    expect(screen.getByText('The front brake line may be pinched.')).toBeVisible();
    expect(screen.queryByText('The clutch may not disengage.')).toBeNull();
    expect(screen.getByText('1 crash · 1 injury')).toBeVisible();
    const strip = screen.getByRole('navigation', { name: 'Model year' });
    expect(within(strip).getByRole('link', { current: 'page' })).toHaveTextContent('2014');
    // 2013 has no record, but is a year in the model's span: plain years, no counts.
    expect(within(strip).getByRole('link', { name: '2013' })).toBeVisible();
    expect(within(strip).getByRole('link', { name: '2015' })).toBeVisible();
  });

  it('says so for a year with no recall', async () => {
    renderAt('/motorcycles/harley-davidson/street-glide/2013');
    expect(
      await screen.findByText('None on file for the 2013 Harley-Davidson Street Glide.'),
    ).toBeVisible();
  });

  it('answers a year outside the model’s', async () => {
    renderAt('/motorcycles/harley-davidson/street-glide/1990');
    expect(await screen.findByRole('heading', { name: 'Year not on file' })).toBeVisible();
  });

  it('answers a model not on file', async () => {
    vi.mocked(api.getVehicleModel).mockImplementation(() =>
      Promise.reject(new HttpError('Not found', 404)),
    );
    renderAt('/motorcycles/harley-davidson/no-such-model');
    expect(await screen.findByRole('heading', { name: 'Model not found' })).toBeVisible();
  });

  it('names a model filed under its make alone as one with no name', async () => {
    vi.mocked(api.getVehicleModel).mockResolvedValue({ ...glide, name: '(model not named)' });
    renderAt('/motorcycles/harley-davidson/harley-davidson');
    expect(
      await screen.findByRole('heading', { name: 'Harley-Davidson (model not named)' }),
    ).toBeVisible();
  });
});

const harley: VehicleMakePage = {
  kind: 'motorcycles',
  name: 'Harley-Davidson',
  slug: 'harley-davidson',
  path: '/motorcycles/harley-davidson',
  recalls: 130,
  models: [
    {
      name: 'Road Glide',
      slug: 'road-glide',
      path: '/motorcycles/harley-davidson/road-glide',
      recalls: 18,
      complaints: 1200,
      first: 1998,
      last: 2026,
      latest: '2026-04-30',
    },
    {
      name: 'Street Glide',
      slug: 'street-glide',
      path: '/motorcycles/harley-davidson/street-glide',
      aka: ['FLHX'],
      recalls: 12,
      complaints: 192,
      first: 2006,
      last: 2026,
      latest: '2025-01-02',
    },
    {
      name: 'Sportster 883',
      slug: 'sportster-883',
      path: '/motorcycles/harley-davidson/sportster-883',
      recalls: 20,
      complaints: 0,
      first: 1990,
      last: 2010,
      latest: '2009-03-01',
    },
    ...Array.from({ length: 8 }, (_, i) => ({
      name: `Model ${i}`,
      slug: `model-${i}`,
      path: `/motorcycles/harley-davidson/model-${i}`,
      recalls: 1,
      complaints: 0,
      first: 2000,
      last: 2001,
    })),
  ],
};

describe('VehicleMake', () => {
  beforeEach(() => {
    vi.mocked(api.getVehicleMake).mockResolvedValue(harley);
  });

  it('lists the models A to Z, and by most recalls or newest on a tap', async () => {
    renderAt('/motorcycles/harley-davidson');
    expect(
      await screen.findByRole('heading', { name: 'Harley-Davidson motorcycles' }),
    ).toBeVisible();
    const names = () =>
      screen
        .getAllByRole('link')
        .map((link) => link.textContent ?? '')
        .filter((text) => /Glide|Sportster/.test(text))
        .map((text) => text.split(/\d/)[0]);
    // A to Z first, as a reader looks a name up; then by most recalls on a tap.
    expect(names()).toEqual(['Road Glide', 'Sportster ', 'Street Glide']);
    fireEvent.click(screen.getByRole('button', { name: 'Most recalls' }));
    expect(names()).toEqual(['Sportster ', 'Road Glide', 'Street Glide']);
    expect(screen.getByRole('button', { name: 'Newest first' })).toBeVisible();
    expect(screen.getByText(/1,200 complaints/)).toBeVisible();
  });

  it('filters by name or the maker’s code', async () => {
    renderAt('/motorcycles/harley-davidson');
    fireEvent.change(await screen.findByLabelText('Filter models'), { target: { value: 'flhx' } });
    expect(screen.getByRole('link', { name: /Street Glide/ })).toBeVisible();
    expect(screen.queryByRole('link', { name: /Road Glide/ })).toBeNull();
  });
});

describe('watching for recalls', () => {
  beforeEach(() => {
    vi.mocked(api.getVehicleModel).mockResolvedValue(glide);
    useWatchedVehiclesStore.setState({ items: [] });
  });

  it('watches the year in view, noting its recalls on file as seen', async () => {
    renderAt('/motorcycles/harley-davidson/street-glide/2014');
    fireEvent.click(await screen.findByRole('button', { name: 'Watch for new recalls' }));
    expect(screen.getByRole('button', { name: '✓ Watching for new recalls' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(useWatchedVehiclesStore.getState().items).toEqual([
      expect.objectContaining({
        path: '/motorcycles/harley-davidson/street-glide',
        year: 2014,
        seen: ['2015123', '2014222'],
      }),
    ]);
  });

  it('marks a recall added since the last look as new, once', async () => {
    useWatchedVehiclesStore.setState({
      items: [
        {
          path: '/motorcycles/harley-davidson/street-glide',
          year: 2014,
          kind: 'motorcycles',
          make: 'Harley-Davidson',
          name: 'Street Glide',
          seen: ['2014222'],
        },
      ],
    });
    renderAt('/motorcycles/harley-davidson/street-glide/2014');
    await screen.findByText('New');
    const rows = screen.getAllByRole('listitem');
    const fresh = rows.filter(
      (row) => row.querySelector('details') && /New/.test(row.textContent ?? ''),
    );
    expect(fresh).toHaveLength(1);
    expect(fresh[0]).toHaveTextContent('The saddlebag mounts may not secure the saddlebags.');
    expect(useWatchedVehiclesStore.getState().items[0].seen).toEqual(
      expect.arrayContaining(['2014222', '2015123']),
    );
  });

  it('lists what is watched on the page of every kind, with what is new', async () => {
    useWatchedVehiclesStore.setState({
      items: [
        {
          path: '/motorcycles/harley-davidson/street-glide',
          year: 2014,
          kind: 'motorcycles',
          make: 'Harley-Davidson',
          name: 'Street Glide',
          seen: ['2014222'],
        },
      ],
    });
    render(
      <MemoryRouter>
        <WatchedVehicles />
      </MemoryRouter>,
    );
    const link = await screen.findByRole('link', { name: /2014 Harley-Davidson Street Glide/ });
    expect(link).toHaveAttribute('href', '/motorcycles/harley-davidson/street-glide/2014');
    expect(await screen.findByText('1 new recall')).toBeVisible();
    fireEvent.click(
      screen.getByRole('button', { name: 'Stop watching the 2014 Harley-Davidson Street Glide' }),
    );
    expect(useWatchedVehiclesStore.getState().items).toEqual([]);
  });
});
