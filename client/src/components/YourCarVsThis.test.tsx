import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import YourCarVsThis from './YourCarVsThis';
import * as api from '../services/api';
import { useMyCarStore } from '../stores/myCarStore';
import { useGarageStore } from '../stores/garageStore';
import type { CarDashboard, CarSpecs } from '../types/car.types';

vi.mock('../services/api', () => ({ getCarDashboard: vi.fn() }));

const spec = (id: string, model: string, year: number, hp: number): CarSpecs => ({
  id,
  make: 'Toyota',
  model,
  year,
  provenance: {},
  engine: { fuelType: 'gasoline', horsepower: hp },
  fuelEconomy: { city: 27, highway: 34, combined: 30 },
  transmission: { type: 'automatic' },
  driveType: 'AWD',
  bodyStyle: 'suv',
});

const dash = (car: CarSpecs, running: number): CarDashboard =>
  ({
    car,
    annualRunningCost: { low: running, mid: running, high: running },
    ownership: { marketValue: { low: 1, mid: 20000, high: 30000 } },
  }) as unknown as CarDashboard;

const RAV4 = dash(spec('toyota-rav4-2019', 'RAV4', 2019, 203), 3200);
const COROLLA = dash(spec('toyota-corolla-2014', 'Corolla', 2014, 132), 2600);

const show = (dashboard = RAV4) =>
  render(
    <MemoryRouter>
      <YourCarVsThis dashboard={dashboard} />
    </MemoryRouter>,
  );

describe('your car against the one on the page', () => {
  beforeEach(() => {
    useMyCarStore.getState().clear();
    useGarageStore.setState({ cars: [] });
    vi.mocked(api.getCarDashboard).mockReset();
    vi.mocked(api.getCarDashboard).mockResolvedValue(COROLLA);
  });

  it('asks which car is yours until it is said, and takes this one', () => {
    show();
    expect(screen.getByRole('heading', { name: 'Your car vs this one' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'This is my car' }));
    expect(useMyCarStore.getState().car).toMatchObject({
      id: 'toyota-rav4-2019',
      title: '2019 Toyota RAV4',
    });
    expect(screen.getByText(/This is your car/)).toBeInTheDocument();
    expect(api.getCarDashboard).not.toHaveBeenCalled();
  });

  it('takes one from the garage', () => {
    useGarageStore.setState({ cars: [COROLLA.car] });
    show();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'toyota-corolla-2014' } });
    expect(useMyCarStore.getState().car?.id).toBe('toyota-corolla-2014');
  });

  it('sets the page’s car against yours, figure by figure', async () => {
    act(() =>
      useMyCarStore
        .getState()
        .set({ id: 'toyota-corolla-2014', title: '2014 Toyota Corolla', detail: null }),
    );
    show();
    expect(
      await screen.findByRole('heading', { name: 'Against your 2014 Toyota Corolla' }),
    ).toBeInTheDocument();
    expect(screen.getByText('$600 more a year')).toBeInTheDocument();
    expect(screen.getByText('71 hp more')).toBeInTheDocument();
    expect(screen.getByText('This one 203 hp · yours 132 hp')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Your car’s page' })).toHaveAttribute(
      'href',
      '/car/toyota-corolla-2014',
    );
  });

  it('forgets your car when asked', async () => {
    act(() =>
      useMyCarStore
        .getState()
        .set({ id: 'toyota-corolla-2014', title: '2014 Toyota Corolla', detail: null }),
    );
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Change my car' }));
    expect(useMyCarStore.getState().car).toBeNull();
    expect(screen.getByRole('button', { name: 'This is my car' })).toBeInTheDocument();
  });

  it('says so when your car’s figures cannot be loaded', async () => {
    vi.mocked(api.getCarDashboard).mockRejectedValue(new Error('offline'));
    act(() =>
      useMyCarStore
        .getState()
        .set({ id: 'toyota-camry-2001', title: '2001 Toyota Camry', detail: null }),
    );
    show();
    expect(await screen.findByText(/Could not load your car’s figures/)).toBeInTheDocument();
  });
});
