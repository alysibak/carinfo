import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SeatCheck from './SeatCheck';
import * as api from '../services/api';
import { readPictureText } from '../utils/pictureText';

vi.mock('../services/api', () => ({
  getVehicleKind: vi.fn(),
  getVehicleMake: vi.fn(),
  getVehicleModel: vi.fn(),
  searchVehicles: vi.fn(),
}));
vi.mock('../utils/pictureText', () => ({ readPictureText: vi.fn() }));

const LABEL = `GRACO SnugRide
Model No./No. de modèle: 8442LMELCA
Date of Manufacture/Date de fabrication: 2002/11/05
DO NOT USE AFTER 2010/11/05`;

const MODEL = {
  kind: 'car-seats',
  make: { name: 'Graco', slug: 'graco', path: '/car-seats/graco' },
  name: '8442LMELCA',
  slug: '8442lmelca',
  path: '/car-seats/graco/8442lmelca',
  years: [],
  first: 2002,
  last: 2003,
  recalls: [
    {
      number: '2003065',
      date: '2003-03-17',
      system: 'Other',
      kind: 'compliance',
      units: 16060,
      summary: 'Certain Snugride infant rear facing car seats may have missing components.',
      years: [2002, 2003],
    },
  ],
};

function photograph() {
  const input = document.querySelector('input[capture]') as HTMLInputElement;
  fireEvent.change(input, {
    target: { files: [new File(['jpg'], 'label.jpg', { type: 'image/jpeg' })] },
  });
}

const open = () =>
  render(
    <MemoryRouter>
      <SeatCheck />
    </MemoryRouter>,
  );

describe('checking a car seat from its label', () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:label');
    vi.mocked(api.getVehicleKind).mockResolvedValue({
      kind: 'car-seats',
      makes: [
        { name: 'Britax', slug: 'britax' },
        { name: 'Graco', slug: 'graco' },
      ],
      recalls: 0,
    } as never);
    vi.mocked(api.getVehicleMake).mockResolvedValue({
      models: [
        { name: '8442LMELCA', path: '/car-seats/graco/8442lmelca', recalls: 1 },
        { name: 'Turbobooster', path: '/car-seats/graco/turbobooster', recalls: 1 },
      ],
    } as never);
    vi.mocked(api.getVehicleModel).mockResolvedValue(MODEL as never);
    vi.mocked(api.searchVehicles).mockResolvedValue([]);
    vi.mocked(readPictureText).mockResolvedValue(LABEL);
  });

  it('reads the label, finds its model’s recalls and says it is past its date', async () => {
    open();
    await waitFor(() => expect(api.getVehicleKind).toHaveBeenCalled());
    await screen.findByRole('option', { name: 'Graco' });
    photograph();
    expect(
      await screen.findByRole('heading', { name: '1 recall on file for this seat' }),
    ).toBeInTheDocument();
    expect(api.getVehicleMake).toHaveBeenCalledWith('car-seats', 'graco');
    expect(api.getVehicleModel).toHaveBeenCalledWith('car-seats', 'graco', '8442lmelca');
    expect(screen.getByText(/missing components/)).toBeInTheDocument();
    expect(screen.getByText(/16,060 seats in Canada/)).toBeInTheDocument();
    expect(screen.getByText(/yours was made November 5, 2002/)).toBeInTheDocument();
    expect(screen.getByText(/Expired November 5, 2010/)).toBeInTheDocument();
    expect(screen.getByLabelText('Model number or name')).toHaveValue('8442LMELCA');
  });

  it('says no recall names a model none of the maker’s recalls do', async () => {
    vi.mocked(readPictureText).mockResolvedValue(
      'GRACO Model No: 1963822 Date of manufacture: 2024/02/01',
    );
    open();
    await screen.findByRole('option', { name: 'Graco' });
    photograph();
    expect(
      await screen.findByRole('heading', { name: 'No recall on file for this model' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/None of Graco’s recalls in Canada names it/)).toBeInTheDocument();
    expect(screen.getByText(/Made February 1, 2024/)).toBeInTheDocument();
  });

  it('checks a model number typed in, without a photo', async () => {
    open();
    await screen.findByRole('option', { name: 'Graco' });
    fireEvent.change(screen.getByLabelText('Maker'), { target: { value: 'Graco' } });
    fireEvent.change(screen.getByLabelText('Model number or name'), {
      target: { value: '8442lmelca' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect(
      await screen.findByRole('heading', { name: '1 recall on file for this seat' }),
    ).toBeInTheDocument();
  });

  it('searches every maker’s seats for a number when the maker was not read', async () => {
    vi.mocked(readPictureText).mockResolvedValue('Model: 8442LMELCA');
    vi.mocked(api.searchVehicles).mockResolvedValue([
      {
        kind: 'car-seats',
        make: 'Graco',
        name: '8442LMELCA',
        path: '/car-seats/graco/8442lmelca',
        count: 1,
        type: 'model',
        exact: true,
      },
    ]);
    open();
    await screen.findByRole('option', { name: 'Graco' });
    photograph();
    expect(
      await screen.findByRole('heading', { name: '1 recall on file for this seat' }),
    ).toBeInTheDocument();
    expect(api.searchVehicles).toHaveBeenCalledWith('8442LMELCA', { kind: 'car-seats', limit: 3 });
  });

  it('says so when the photo cannot be read', async () => {
    vi.mocked(readPictureText).mockRejectedValue(new Error('blurry'));
    open();
    photograph();
    expect(await screen.findByRole('alert')).toHaveTextContent(/That photo could not be read/);
  });
});
