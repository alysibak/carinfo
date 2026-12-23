import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CarSpecs } from '../types/car.types';
import * as api from '../services/api';
import SharedGarage from './SharedGarage';

vi.mock('../services/api', () => ({
  compareCars: vi.fn(async () => [
    car('thrifty', 'Prius', 57, 196),
    car('thirsty', 'Tundra', 20, 389),
  ]),
  getCarRecords: vi.fn((id: string) =>
    Promise.resolve(
      id === 'thirsty'
        ? { recalls: 2, complaints: null, complaintPart: null, theft: null }
        : { recalls: null, complaints: null, complaintPart: null, theft: null },
    ),
  ),
}));

function car(id: string, model: string, mpg: number, hp: number): CarSpecs {
  return {
    id,
    make: 'Toyota',
    model,
    year: 2024,
    provenance: {},
    engine: { fuelType: 'gasoline', horsepower: hp },
    fuelEconomy: { city: mpg, highway: mpg, combined: mpg },
    transmission: { type: 'automatic' },
    driveType: 'FWD',
    bodyStyle: 'sedan',
  } as unknown as CarSpecs;
}

describe('SharedGarage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows how the shared cars differ and a recall alert', async () => {
    render(
      <MemoryRouter initialEntries={['/shared-garage?cars=thrifty,thirsty']}>
        <Routes>
          <Route path="/shared-garage" element={<SharedGarage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText(/How these cars differ/i)).toBeInTheDocument();
    expect(await screen.findByText(/One shared car has recalls in Canada/i)).toBeInTheDocument();
    const recallLink = screen
      .getAllByRole('link', { name: /2024 Toyota Tundra/i })
      .find((el) => el.getAttribute('href')?.includes('#recalls'));
    expect(recallLink).toHaveAttribute('href', '/car/thirsty#recalls');
  });

  // The records answer five cars at a time, as the server allows; a free
  // garage holds ten. Six or more came to the visitor as "Unable to load".
  it('opens a garage of more than five, each car once', async () => {
    vi.mocked(api.compareCars).mockImplementation(async (ids: string[]) => {
      if (ids.length > 5) throw new Error('Maximum 5 cars can be compared');
      return ids.map((id) => car(id, `Model ${id}`, 30, 150));
    });
    const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'b', 'g'];
    render(
      <MemoryRouter initialEntries={[`/shared-garage?cars=${ids.join(',')}`]}>
        <Routes>
          <Route path="/shared-garage" element={<SharedGarage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText(/7 cars from someone/)).toBeInTheDocument();
    for (const id of ['a', 'g']) {
      expect(screen.getAllByText(`2024 Toyota Model ${id}`).length).toBeGreaterThan(0);
    }
    expect(vi.mocked(api.compareCars).mock.calls).toEqual([
      [['a', 'b', 'c', 'd', 'e']],
      [['f', 'g']],
    ]);
  });
});
