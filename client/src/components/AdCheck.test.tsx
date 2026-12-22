import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AdCheck from './AdCheck';
import * as api from '../services/api';
import { readPictureText } from '../utils/pictureText';
import type { CarDashboard, CarSpecs, ModelYearOverview } from '../types/car.types';

vi.mock('../services/api', () => ({
  getMakes: vi.fn(),
  getModelLines: vi.fn(),
  getModelYearOverview: vi.fn(),
  getCarDashboard: vi.fn(),
}));
vi.mock('../utils/pictureText', () => ({ readPictureText: vi.fn() }));

const CIVIC: CarSpecs = {
  id: 'honda-civic-2018-civic-lx',
  make: 'Honda',
  model: 'Civic',
  year: 2018,
  provenance: {},
  engine: { fuelType: 'gasoline' },
  fuelEconomy: { city: 30, highway: 40, combined: 34 },
  transmission: { type: 'automatic' },
  driveType: 'FWD',
  bodyStyle: 'sedan',
};

const MARKETPLACE = `< Marketplace
2018 Honda Civic LX Sedan
CA$16,900
Driven 82,000 km`;

function choose(name = 'ad.png') {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  fireEvent.change(input, { target: { files: [new File(['png'], name, { type: 'image/png' })] } });
}

function Where() {
  const location = useLocation();
  return <p data-testid="at">{location.pathname + location.search}</p>;
}

const open = (path = '/vin?by=ad') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/vin"
          element={
            <>
              <AdCheck />
              <Where />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  );

describe('checking an ad from a screenshot', () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:screenshot');
    vi.mocked(api.getMakes).mockResolvedValue(['Honda', 'Toyota']);
    vi.mocked(api.getModelLines).mockResolvedValue([
      {
        label: 'Honda Civic',
        name: 'Civic',
        path: '/models/honda/civic',
        first: 1995,
        last: 2027,
      },
      { label: 'Honda CR-V', name: 'CR-V', path: '/models/honda/cr-v', first: 1997, last: 2027 },
    ] as never);
    vi.mocked(api.getModelYearOverview).mockResolvedValue({
      make: 'Honda',
      name: 'Civic',
      year: 2018,
      cars: [CIVIC],
      yearStanding: 'best',
    } as unknown as ModelYearOverview);
    vi.mocked(api.getCarDashboard).mockResolvedValue({
      car: CIVIC,
      recalls: [
        {
          number: '2018100',
          date: '2018-05-01',
          system: 'Brakes',
          kind: 'safety',
          summary: 'Issue: On certain vehicles, a brake hose may leak.',
        },
      ],
      ownership: { unvalued: false, marketValue: { low: 15000, mid: 17000, high: 19000 } },
    } as unknown as CarDashboard);
    vi.mocked(readPictureText).mockResolvedValue(MARKETPLACE);
  });
  afterEach(() => vi.mocked(readPictureText).mockReset());

  it('reads the ad, names the car and checks its price and kilometres', async () => {
    open();
    choose();
    expect(await screen.findByRole('heading', { name: '2018 Honda Civic' })).toBeInTheDocument();
    expect(screen.getByLabelText('Year')).toHaveValue('2018');
    expect(screen.getByLabelText('Make')).toHaveValue('Honda');
    expect(screen.getByLabelText('Model')).toHaveValue('/models/honda/civic');
    expect(api.getModelYearOverview).toHaveBeenCalledWith('honda', 'civic', 2018);
    expect(screen.getByText(/One of the Civic’s best years/)).toBeInTheDocument();
    expect(await screen.findByRole('textbox', { name: 'Asking price' })).toHaveValue('16,900');
    expect(screen.getByRole('textbox', { name: 'Odometer' })).toHaveValue('82,000');
    expect(screen.getByText(/1 recall in Canada on file for the model year/)).toBeInTheDocument();
  });

  it('lets a misread be put right', async () => {
    open();
    choose();
    await screen.findByRole('heading', { name: '2018 Honda Civic' });
    fireEvent.change(screen.getByLabelText('Model'), { target: { value: '/models/honda/cr-v' } });
    await waitFor(() =>
      expect(api.getModelYearOverview).toHaveBeenLastCalledWith('honda', 'cr-v', 2018),
    );
  });

  it('offers the VIN an ad gives', async () => {
    vi.mocked(readPictureText).mockResolvedValue(`${MARKETPLACE}\nVIN 2HGFC2F59JH000001`);
    open();
    choose();
    const vin = await screen.findByRole('link', { name: 'Look it up' });
    expect(vin).toHaveAttribute('href', '/vin?vin=2HGFC2F59JH000001');
  });

  it('asks for the car where none could be read', async () => {
    vi.mocked(readPictureText).mockResolvedValue('A photo of a beach');
    open();
    choose();
    expect(await screen.findByText(/No car could be read in it/)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
  });

  it('says so when the picture cannot be read', async () => {
    vi.mocked(readPictureText).mockRejectedValue(new Error('not a picture'));
    open();
    choose();
    expect(await screen.findByRole('alert')).toHaveTextContent(/That picture could not be read/);
  });

  it('reads a screenshot shared from another app, kept by the service worker', async () => {
    const shared = new Response('png', { headers: { 'Content-Type': 'image/png' } });
    const store = { match: vi.fn(async () => shared), delete: vi.fn(async () => true) };
    Object.assign(window, { caches: { open: vi.fn(async () => store) } });
    open('/vin?by=ad&shared=1');
    expect(await screen.findByRole('heading', { name: '2018 Honda Civic' })).toBeInTheDocument();
    expect(store.match).toHaveBeenCalledWith('/shared-ad');
    expect(store.delete).toHaveBeenCalledWith('/shared-ad');
    // The ad check stays open; only the note that a picture came is gone.
    expect(screen.getByTestId('at')).toHaveTextContent('/vin?by=ad');
    delete (window as { caches?: unknown }).caches;
  });

  it('explains the three steps before a screenshot is chosen', () => {
    open();
    const steps = within(screen.getByRole('list'));
    expect(steps.getAllByRole('listitem')).toHaveLength(3);
  });
});
