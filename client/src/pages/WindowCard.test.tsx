import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import WindowCard from './WindowCard';
import * as api from '../services/api';
import { HttpError } from '../services/http';
import type { CarDashboard, CarSpecs } from '../types/car.types';

vi.mock('../services/api', () => ({ getCarDashboard: vi.fn() }));

const CAR: CarSpecs = {
  id: 'toyota-rav4-2019-rav4-automatic-s8',
  make: 'Toyota',
  model: 'RAV4 AWD',
  year: 2019,
  provenance: {},
  engine: { fuelType: 'gasoline', displacement: 2.5, cylinders: 4 },
  fuelEconomy: { city: 25, highway: 32, combined: 28 },
  transmission: { type: 'automatic', speeds: 8 },
  driveType: 'AWD',
  bodyStyle: 'suv',
  safetyRating: { overall: 5 },
};

const recall = (number: string, summary: string) => ({
  number,
  date: '2020-05-01',
  system: 'Brakes',
  kind: 'safety' as const,
  summary,
});

const DASHBOARD = {
  car: CAR,
  recalls: [
    recall('2020100', 'Issue: On certain vehicles, the brake booster could fail.'),
    recall('2020200', 'Issue: On certain vehicles, a seat bolt could loosen.'),
    // For the hybrid alone: not this gasoline car's.
    recall('2020300', 'Issue: On certain hybrid vehicles, the inverter could fail.'),
  ],
  recordDates: { recalls: '2026-12-01' },
} as unknown as CarDashboard;

const open = (path = `/car/${CAR.id}/window-card`) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/car/:id/window-card" element={<WindowCard />} />
      </Routes>
    </MemoryRouter>,
  );

async function sheet() {
  return within(await screen.findByRole('article', { name: 'The card, as it prints' }));
}

describe('the window card', () => {
  beforeEach(() => {
    vi.mocked(api.getCarDashboard).mockReset();
    vi.mocked(api.getCarDashboard).mockResolvedValue(DASHBOARD);
  });

  it('puts the car and its facts from the records on the card', async () => {
    open();
    const card = await sheet();
    expect(card.getByText('For sale')).toBeInTheDocument();
    expect(card.getByRole('heading', { name: '2019 Toyota RAV4' })).toBeInTheDocument();
    expect(card.getByText(/2\.5 L 4-cylinder · AWD/)).toBeInTheDocument();
    expect(card.getByText('5 of 5 stars, NHTSA')).toBeInTheDocument();
    expect(card.getByText('8.4 L/100 km, combined')).toBeInTheDocument();
    // Two recalls cover it; the hybrid's does not.
    expect(card.getByText('2 on file for the model year')).toBeInTheDocument();
    expect(card.getByRole('img', { name: /code to scan/ })).toBeInTheDocument();
    expect(card.getByText(/as of December 1, 2026/)).toBeInTheDocument();
  });

  it('prints what the seller types, figures in full', async () => {
    open();
    await sheet();
    fireEvent.change(screen.getByLabelText('Asking price'), { target: { value: '$18,500' } });
    fireEvent.change(screen.getByLabelText('Kilometres'), { target: { value: '92000' } });
    fireEvent.change(screen.getByLabelText('How to reach you'), {
      target: { value: 'Call or text 416-555-0123' },
    });
    fireEvent.change(screen.getByLabelText('A line about it (optional)'), {
      target: { value: 'Winter tires included' },
    });
    expect(screen.getByLabelText('Asking price')).toHaveValue('18,500');
    const card = await sheet();
    expect(card.getByText('$18,500')).toBeInTheDocument();
    expect(card.getByText(/92,000/)).toHaveTextContent('92,000 km');
    expect(card.getByText('Call or text 416-555-0123')).toBeInTheDocument();
    expect(card.getByText('Winter tires included')).toBeInTheDocument();
  });

  it('leaves a line to write on for a field left empty', async () => {
    open();
    const card = await sheet();
    expect(card.queryByText(/\$/)).toBeNull();
    expect(card.getByText(/Call or text/)).toBeInTheDocument();
  });

  it('puts a whole VIN on the card and in its code’s address, from the address it came with', async () => {
    open(`/car/${CAR.id}/window-card?vin=2T3W1RFV8KW000001`);
    const card = await sheet();
    expect(screen.getByLabelText('VIN (optional)')).toHaveValue('2T3W1RFV8KW000001');
    expect(card.getByText('2T3W1RFV8KW000001')).toBeInTheDocument();
    expect(
      card.getByText(`localhost:3000/car/${CAR.id}?vin=2T3W1RFV8KW000001`),
    ).toBeInTheDocument();

    // A VIN half typed is left off.
    fireEvent.change(screen.getByLabelText('VIN (optional)'), { target: { value: '2T3W1RF' } });
    expect(card.queryByText('VIN')).toBeNull();
    expect(card.getByText(`localhost:3000/car/${CAR.id}`)).toBeInTheDocument();
  });

  it('prints from its button', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    open();
    await sheet();
    fireEvent.click(screen.getByRole('button', { name: 'Print the card' }));
    expect(print).toHaveBeenCalled();
    print.mockRestore();
  });

  it('says so of a car not on file', async () => {
    vi.mocked(api.getCarDashboard).mockRejectedValue(new HttpError('Not found', 404));
    open();
    expect(await screen.findByText('Car not found')).toBeInTheDocument();
  });
});
