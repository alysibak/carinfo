import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import VehicleSearch from './VehicleSearch';
import NotACar from './NotACar';
import Vehicles from '../pages/Vehicles';
import * as api from '../services/api';
import type { VehicleIndex, VehicleSearchResult } from '../types/vehicle.types';

vi.mock('../services/api', () => ({ searchVehicles: vi.fn(), getVehicleIndex: vi.fn() }));

const f250: VehicleSearchResult = {
  kind: 'heavy-duty',
  make: 'Ford',
  name: 'F-250',
  path: '/heavy-duty/ford/f-250',
  count: 87,
  type: 'model',
  first: 1990,
  last: 2026,
  exact: true,
};
const ford: VehicleSearchResult = {
  kind: 'heavy-duty',
  make: 'Ford',
  name: 'Ford',
  path: '/heavy-duty/ford',
  count: 1130,
  type: 'make',
  first: 1990,
  last: 2026,
};

const inRouter = (ui: React.ReactNode) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('VehicleSearch', () => {
  beforeEach(() => {
    vi.mocked(api.searchVehicles).mockResolvedValue([f250, ford]);
  });

  it('lists the makes and models matching what is typed, each a link to its page', async () => {
    inRouter(<VehicleSearch label="Search a make or model" placeholder="e.g." />);
    fireEvent.change(screen.getByLabelText('Search a make or model'), {
      target: { value: 'f-250' },
    });
    const model = await screen.findByRole('link', { name: /Ford F-250/ });
    expect(model).toHaveAttribute('href', '/heavy-duty/ford/f-250');
    expect(model).toHaveTextContent('Heavy-duty pickups and vans · 1990–2026 · 87 recalls');
    expect(screen.getByRole('link', { name: /1,130 models/ })).toHaveAttribute(
      'href',
      '/heavy-duty/ford',
    );
    expect(api.searchVehicles).toHaveBeenCalledWith('f-250', { kind: undefined, limit: 8 });
  });

  it('searches one kind on its page, and says so when nothing matches', async () => {
    vi.mocked(api.searchVehicles).mockResolvedValue([]);
    inRouter(<VehicleSearch kind="tires" label="Search tires" placeholder="e.g." />);
    fireEvent.change(screen.getByLabelText('Search tires'), { target: { value: 'zzz' } });
    expect(await screen.findByText(/Nothing on file by that name/)).toBeVisible();
    expect(api.searchVehicles).toHaveBeenCalledWith('zzz', { kind: 'tires', limit: 8 });
  });
});

describe('NotACar', () => {
  beforeEach(() => {
    vi.mocked(api.searchVehicles).mockResolvedValue([f250, ford]);
  });

  it('lists what matches where no car did', async () => {
    inRouter(<NotACar query="f-250" empty />);
    const box = await screen.findByRole('complementary', { name: 'Not a car' });
    expect(within(box).getAllByRole('link')).toHaveLength(2);
    expect(within(box).getByText('Ford heavy-duty pickups and vans')).toBeVisible();
  });

  it('under a car search’s results, offers only a name the query gives whole', async () => {
    inRouter(<NotACar query="f-250" empty={false} />);
    const box = await screen.findByRole('complementary', { name: 'Not a car' });
    expect(within(box).getAllByRole('link')).toHaveLength(1);
    expect(within(box).getByRole('link')).toHaveAttribute('href', '/heavy-duty/ford/f-250');
  });

  it('shows nothing when nothing matches whole', async () => {
    vi.mocked(api.searchVehicles).mockResolvedValue([ford]);
    const { container } = inRouter(<NotACar query="ford" empty={false} />);
    await Promise.resolve();
    expect(container).toBeEmptyDOMElement();
  });
});

describe('Vehicles', () => {
  it('opens each kind, with how many models it holds, and sends the rest to Canada’s recalls', async () => {
    const index: VehicleIndex = {
      newest: '2026-10-22',
      latest: [
        {
          number: '2026216',
          date: '2026-04-30',
          system: 'Electrical',
          summary: 'Issue: On certain vans, the backup camera image may not show.',
          kind: 'heavy-duty',
          models: [
            {
              make: 'Ford',
              name: 'Transit',
              path: '/heavy-duty/ford/transit',
              first: 2024,
              last: 2026,
            },
          ],
          more: 4,
          path: '/heavy-duty/ford/transit/2026',
        },
      ],
      kinds: [
        {
          kind: 'heavy-duty',
          makes: 8,
          models: 26,
          recalls: 448,
          topMakes: [{ name: 'Ford', slug: 'ford' }],
        },
        {
          kind: 'tires',
          makes: 68,
          models: 375,
          recalls: 176,
          topMakes: [{ name: 'Cooper', slug: 'cooper' }],
        },
      ],
    };
    vi.mocked(api.getVehicleIndex).mockResolvedValue(index);
    inRouter(<Vehicles />);
    const heavy = await screen.findByRole('link', { name: /^Heavy-duty pickups and vans/ });
    expect(heavy).toHaveAttribute('href', '/heavy-duty');
    expect(heavy).toHaveTextContent('26 models');
    // The count of recalls is the model pages' to tell, not the door's.
    expect(heavy).not.toHaveTextContent('recalls');
    expect(screen.getByRole('link', { name: /^Tires/ })).toHaveAttribute('href', '/tires');
    // The newest recalls, each to the year it takes in.
    const latest = screen.getByRole('link', { name: /Ford Transit 2024–2026/ });
    expect(latest).toHaveAttribute('href', '/heavy-duty/ford/transit/2026');
    expect(latest).toHaveTextContent('+ 4 more');
    expect(latest).toHaveTextContent('The backup camera image may not show.');
    // Every other kind of vehicle: the Government of Canada's recall search.
    expect(screen.getByRole('link', { name: /Search recalls in Canada/ })).toHaveAttribute(
      'href',
      'https://recalls-rappels.canada.ca/en',
    );
  });
});
