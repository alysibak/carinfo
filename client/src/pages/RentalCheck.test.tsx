import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import RentalCheck from './RentalCheck';
import * as api from '../services/api';
import { HttpError } from '../services/http';
import type { CanadianRecall, CarDashboard, CarSpecs } from '../types/car.types';

vi.mock('../services/api', () => ({ decodeVin: vi.fn(), getCarDashboard: vi.fn() }));

const VIN = 'KMHLM4AG5LU000001';

const CAR: CarSpecs = {
  id: 'hyundai-elantra-2020-elantra-automatic-av',
  make: 'Hyundai',
  model: 'Elantra',
  year: 2020,
  provenance: {},
  engine: { fuelType: 'gasoline', displacement: 2, cylinders: 4 },
  fuelEconomy: { city: 30, highway: 40, combined: 34 },
  transmission: { type: 'automatic' },
  driveType: 'FWD',
  bodyStyle: 'sedan',
};

const PARK: CanadianRecall = {
  number: '2021134',
  date: '2021-03-10',
  system: 'Brakes',
  kind: 'safety',
  units: 54321,
  summary:
    'Issue: On certain vehicles, the ABS module could short circuit. Safety risk: This could cause a fire, even when the vehicle is off. Corrective Actions: Hyundai recommends that you should park your vehicle outdoors and away from other vehicles or structures until the recall repairs are complete.',
};
const SEAT: CanadianRecall = {
  number: '2020500',
  date: '2020-09-01',
  system: 'Seats And Restraints',
  kind: 'safety',
  units: 3200,
  summary: 'Issue: On certain vehicles, a seat belt anchor may not be properly attached.',
};

function answer(recalls: CanadianRecall[]) {
  vi.mocked(api.decodeVin).mockResolvedValue({
    vin: VIN,
    decodedClean: true,
    year: 2020,
    make: 'HYUNDAI',
    model: 'Elantra',
    engine: {},
    catalog: { cars: [CAR], basis: 'version' },
  });
  vi.mocked(api.getCarDashboard).mockResolvedValue({
    recalls,
    modelPage: { label: 'Hyundai Elantra', path: '/models/hyundai/elantra' },
    recordDates: { recalls: '2026-12-01' },
  } as unknown as CarDashboard);
}

function check(vin = VIN) {
  render(
    <MemoryRouter>
      <RentalCheck />
    </MemoryRouter>,
  );
  fireEvent.change(screen.getByRole('textbox', { name: /vehicle identification number/i }), {
    target: { value: vin },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Check' }));
}

describe('the rental check', () => {
  beforeEach(() => {
    vi.mocked(api.decodeVin).mockReset();
    vi.mocked(api.getCarDashboard).mockReset();
  });

  it('waits for all 17 characters', () => {
    render(
      <MemoryRouter>
        <RentalCheck />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByRole('textbox', { name: /vehicle identification number/i }), {
      target: { value: VIN.slice(0, 12) },
    });
    expect(screen.getByRole('button', { name: 'Check' })).toBeDisabled();
    expect(screen.getByText('12 of 17')).toBeInTheDocument();
  });

  it('is red where a recall says to park it outside, with what it says and the rest beneath', async () => {
    answer([PARK, SEAT]);
    check();
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Ask before you take it' }),
    ).toBeInTheDocument();
    expect(vi.mocked(api.getCarDashboard).mock.calls[0][0]).toBe(CAR.id);
    expect(
      screen.getByText(/A recall on the 2020 Hyundai Elantra tells owners to park it outside/),
    ).toBeInTheDocument();
    const quote = screen.getByText(/Hyundai recommends that you should park your vehicle outdoors/);
    expect(quote.closest('figure')).toHaveTextContent('54,321 vehicles in Canada');
    expect(screen.getByText('And 1 more recall on file')).toBeInTheDocument();
    expect(screen.getByText('Seats and restraints')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'This car’s full record' })).toHaveAttribute(
      'href',
      `/car/${CAR.id}?vin=${VIN}#recalls`,
    );
  });

  it('is amber with recalls on file and none to stop for', async () => {
    answer([SEAT]);
    check();
    expect(
      await screen.findByRole('heading', { level: 2, name: '1 recall on file' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Ask the counter whether this car’s were done/)).toBeInTheDocument();
    expect(screen.getByText(/3,200 vehicles in Canada/)).toBeInTheDocument();
  });

  it('is green with none on file', async () => {
    answer([]);
    check();
    expect(
      await screen.findByRole('heading', { level: 2, name: 'No recalls on file' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Transport Canada has no recalls on file for the 2020 Hyundai Elantra.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Records as of December 1, 2026.')).toBeInTheDocument();
  });

  it('says so of a VIN with no car in the records', async () => {
    vi.mocked(api.decodeVin).mockResolvedValue({
      vin: VIN,
      decodedClean: true,
      year: 1987,
      make: 'LADA',
      model: 'Niva',
      engine: {},
      catalog: null,
    });
    check();
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Not in CarInfo’s records' }),
    ).toBeInTheDocument();
    expect(api.getCarDashboard).not.toHaveBeenCalled();
  });

  it('tells a VIN the decoder has nothing for from a check that could not be reached', async () => {
    vi.mocked(api.decodeVin).mockRejectedValue(new HttpError('No such VIN', 400));
    check();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That VIN could not be looked up. Check its 17 characters against the car.',
    );
  });

  it('readies the next car', async () => {
    vi.mocked(api.decodeVin).mockRejectedValue(new HttpError('NHTSA is down', 502));
    check();
    expect(await screen.findByRole('alert')).toHaveTextContent('The check could not be reached.');

    answer([]);
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Check another car' }));
    expect(screen.getByRole('textbox', { name: /vehicle identification number/i })).toHaveValue('');
    expect(screen.getByRole('heading', { level: 2, name: 'Where the VIN is' })).toBeInTheDocument();
  });
});
