import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import VehicleSearch from './VehicleSearch';
import NotACar from './NotACar';
import Vehicles from '../pages/Vehicles';
import * as api from '../services/api';
import type { VehicleIndex, VehicleSearchResult } from '../types/vehicle.types';

vi.mock('../services/api', () => ({ searchVehicles: vi.fn(), getVehicleIndex: vi.fn() }));

const glide: VehicleSearchResult = {
  kind: 'motorcycles',
  make: 'Harley-Davidson',
  name: 'Street Glide',
  path: '/motorcycles/harley-davidson/street-glide',
  count: 18,
  type: 'model',
  first: 2006,
  last: 2026,
  exact: true,
};
const harley: VehicleSearchResult = {
  kind: 'motorcycles',
  make: 'Harley-Davidson',
  name: 'Harley-Davidson',
  path: '/motorcycles/harley-davidson',
  count: 1130,
  type: 'make',
  first: 1990,
  last: 2026,
};

const inRouter = (ui: React.ReactNode) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('VehicleSearch', () => {
  beforeEach(() => {
    vi.mocked(api.searchVehicles).mockResolvedValue([glide, harley]);
  });

  it('lists the makes and models matching what is typed, each a link to its page', async () => {
    inRouter(<VehicleSearch label="Search a make or model" placeholder="e.g." />);
    fireEvent.change(screen.getByLabelText('Search a make or model'), {
      target: { value: 'street glide' },
    });
    const model = await screen.findByRole('link', { name: /Harley-Davidson Street Glide/ });
    expect(model).toHaveAttribute('href', '/motorcycles/harley-davidson/street-glide');
    expect(model).toHaveTextContent('Motorcycles · 2006–2026 · 18 recalls');
    expect(screen.getByRole('link', { name: /1,130 models/ })).toHaveAttribute(
      'href',
      '/motorcycles/harley-davidson',
    );
    expect(api.searchVehicles).toHaveBeenCalledWith('street glide', { kind: undefined, limit: 8 });
  });

  it('searches one kind on its page, and says so when nothing matches', async () => {
    vi.mocked(api.searchVehicles).mockResolvedValue([]);
    inRouter(<VehicleSearch kind="trailers" label="Search trailers" placeholder="e.g." />);
    fireEvent.change(screen.getByLabelText('Search trailers'), { target: { value: 'zzz' } });
    expect(await screen.findByText(/Nothing on file by that name/)).toBeVisible();
    expect(api.searchVehicles).toHaveBeenCalledWith('zzz', { kind: 'trailers', limit: 8 });
  });
});

describe('NotACar', () => {
  beforeEach(() => {
    vi.mocked(api.searchVehicles).mockResolvedValue([glide, harley]);
  });

  it('lists what matches where no car did', async () => {
    inRouter(<NotACar query="street glide" empty />);
    const box = await screen.findByRole('complementary', { name: 'Not a car' });
    expect(within(box).getAllByRole('link')).toHaveLength(2);
    expect(within(box).getByText('Harley-Davidson motorcycles')).toBeVisible();
  });

  it('under a car search’s results, offers only a name the query gives whole', async () => {
    inRouter(<NotACar query="street glide" empty={false} />);
    const box = await screen.findByRole('complementary', { name: 'Not a car' });
    expect(within(box).getAllByRole('link')).toHaveLength(1);
    expect(within(box).getByRole('link')).toHaveAttribute(
      'href',
      '/motorcycles/harley-davidson/street-glide',
    );
  });

  it('shows nothing when nothing matches whole', async () => {
    vi.mocked(api.searchVehicles).mockResolvedValue([harley]);
    const { container } = inRouter(<NotACar query="harley" empty={false} />);
    await Promise.resolve();
    expect(container).toBeEmptyDOMElement();
  });
});

describe('Vehicles', () => {
  it('opens each kind from its group, with how many models it holds', async () => {
    const index: VehicleIndex = {
      newest: '2026-10-22',
      latest: [
        {
          number: '2026216',
          date: '2026-04-30',
          system: 'Engine',
          summary: 'Issue: On certain motorcycles, the breather port may be blocked.',
          kind: 'motorcycles',
          models: [
            {
              make: 'Harley-Davidson',
              name: 'Street Glide',
              path: '/motorcycles/harley-davidson/street-glide',
              first: 2024,
              last: 2026,
            },
          ],
          more: 4,
          path: '/motorcycles/harley-davidson/street-glide/2026',
        },
      ],
      kinds: [
        {
          kind: 'motorcycles',
          makes: 41,
          models: 1061,
          recalls: 905,
          topMakes: [{ name: 'BMW', slug: 'bmw' }],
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
    const motorcycles = await screen.findByRole('link', { name: /^Motorcycles/ });
    expect(motorcycles).toHaveAttribute('href', '/motorcycles');
    expect(motorcycles).toHaveTextContent('1,061 models');
    // The count of recalls is the model pages' to tell, not the door's.
    expect(motorcycles).not.toHaveTextContent('recalls');
    expect(screen.getByRole('heading', { name: 'On the road' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'For the family car' })).toBeVisible();
    // A group with none of its kinds on file is left out.
    expect(screen.queryByRole('heading', { name: 'Camping' })).toBeNull();
    // The newest recalls, each to the year it takes in.
    const latest = screen.getByRole('link', { name: /Harley-Davidson Street Glide 2024–2026/ });
    expect(latest).toHaveAttribute('href', '/motorcycles/harley-davidson/street-glide/2026');
    expect(latest).toHaveTextContent('+ 4 more');
    expect(latest).toHaveTextContent('The breather port may be blocked.');
  });
});
