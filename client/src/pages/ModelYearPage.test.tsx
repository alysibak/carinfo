import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import ModelYearPage from './ModelYearPage';
import * as api from '../services/api';
import { HttpError } from '../services/http';
import { sparseDashboard } from '../test/fixtures';
import type { ModelYearOverview } from '../types/car.types';

vi.mock('../services/api', () => ({ getModelYearOverview: vi.fn() }));

const gas = {
  ...sparseDashboard.car,
  id: 'civic-gas',
  make: 'Honda',
  model: 'Civic 4Dr',
  year: 2024,
  engine: { ...sparseDashboard.car.engine, fuelType: 'gasoline' as const, horsepower: 158 },
  fuelEconomy: { city: 30, highway: 38, combined: 33 },
};
const hybrid = {
  ...sparseDashboard.car,
  id: 'civic-hybrid',
  make: 'Honda',
  model: 'Civic 4Dr',
  year: 2024,
  engine: { ...sparseDashboard.car.engine, fuelType: 'hybrid' as const, horsepower: 200 },
  fuelEconomy: { city: 50, highway: 52, combined: 51 },
};

const overview: ModelYearOverview = {
  make: 'Honda',
  name: 'Civic',
  path: '/models/honda/civic/2024',
  modelPath: '/models/honda/civic',
  year: 2024,
  summary: {
    year: 2024,
    carId: 'civic-gas',
    configurations: 2,
    fuelTypes: ['gasoline', 'hybrid'],
    bodyStyles: ['sedan'],
  },
  cars: [gas, hybrid],
};

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/models/:make/:model/:year" element={<ModelYearPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('ModelYearPage', () => {
  it('says where the year stands in its model’s verdict, with the way there', async () => {
    vi.mocked(api.getModelYearOverview).mockResolvedValue({
      ...overview,
      summary: { ...overview.summary, complaints: 1795, complaintPart: 'POWER TRAIN' },
      yearStanding: 'avoid',
    });
    renderAt('/models/honda/civic/2024');
    expect(await screen.findByText('A year to watch out for')).toBeVisible();
    expect(screen.getByText(/^1,795 complaints ·/)).toHaveTextContent(
      '1,795 complaints · mostly the transmission and drivetrain',
    );
    // The part, to the model's years ranked by it.
    expect(
      screen.getByRole('link', { name: 'mostly the transmission and drivetrain' }),
    ).toHaveAttribute('href', '/problems/transmission?model=honda/civic');
    expect(screen.getByRole('link', { name: 'Which year to buy' })).toHaveAttribute(
      'href',
      '/models/honda/civic#which-year',
    );
  });

  it('says what changed from the year before, and a new gearbox beside its complaints', async () => {
    vi.mocked(api.getModelYearOverview).mockResolvedValue({
      ...overview,
      summary: {
        ...overview.summary,
        complaints: 1795,
        complaintPart: 'POWER TRAIN',
        newParts: ['gearbox'],
        changes: [
          {
            kind: 'gearbox',
            fuel: 'gasoline',
            now: { type: 'cvt' },
            was: { type: 'automatic', speeds: 5 },
          },
          { kind: 'drive', now: 'AWD' },
        ],
      },
      yearStanding: 'avoid',
    });
    renderAt('/models/honda/civic/2024');
    expect(await screen.findByText('New for 2024:')).toBeVisible();
    expect(screen.getByText('New for 2024:').parentElement).toHaveTextContent(
      'New for 2024: CVT (was 5-speed automatic) · AWD added',
    );
    expect(screen.getByText(/^1,795 complaints ·/)).toHaveTextContent(
      '1,795 complaints · mostly the transmission and drivetrain · new CVT',
    );
  });

  it('says nothing of a year the verdict leaves alone', async () => {
    vi.mocked(api.getModelYearOverview).mockResolvedValue({ ...overview, yearStanding: 'even' });
    renderAt('/models/honda/civic/2024');
    expect(await screen.findByRole('heading', { level: 1 })).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Which year to buy' })).toBeNull();
  });

  it('lists the year’s configurations and how they differ', async () => {
    vi.mocked(api.getModelYearOverview).mockResolvedValue(overview);
    renderAt('/models/honda/civic/2024');

    expect(
      await screen.findByRole('heading', { level: 1, name: '2024 Honda Civic' }),
    ).toBeVisible();
    expect(api.getModelYearOverview).toHaveBeenCalledWith(
      'honda',
      'civic',
      2024,
      expect.anything(),
    );
    expect(screen.getByText(/How the versions differ/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Every year of the Honda Civic/i })).toHaveAttribute(
      'href',
      '/models/honda/civic',
    );
  });

  // Six, eight or ten gears can be all that tells two versions apart; where
  // the year's automatics share their gears, the cards leave them out.
  it('says how many gears each automatic has where the year’s automatics differ in them', async () => {
    const ten = {
      ...gas,
      id: 'civic-ten',
      transmission: { type: 'automatic' as const, speeds: 10 },
    };
    vi.mocked(api.getModelYearOverview).mockResolvedValue({ ...overview, cars: [gas, ten] });
    const { unmount } = renderAt('/models/honda/civic/2024');
    expect(await screen.findByText(/8-Speed Automatic/)).toBeInTheDocument();
    expect(screen.getByText(/10-Speed Automatic/)).toBeInTheDocument();
    unmount();

    vi.mocked(api.getModelYearOverview).mockResolvedValue(overview);
    renderAt('/models/honda/civic/2024');
    expect(
      await screen.findByRole('heading', { level: 1, name: '2024 Honda Civic' }),
    ).toBeVisible();
    expect(screen.queryByText(/Speed Automatic/)).toBeNull();
  });

  it('tells apart versions whose cards would read the same by their city and highway use', async () => {
    // EPA lists one name and one combined figure twice, 38 and 40 mpg on the highway.
    const longer = {
      ...gas,
      id: 'civic-gas-40',
      fuelEconomy: { city: 30, highway: 40, combined: 33 },
    };
    vi.mocked(api.getModelYearOverview).mockResolvedValue({
      ...overview,
      cars: [gas, longer, hybrid],
    });
    renderAt('/models/honda/civic/2024');
    expect(await screen.findByText('City 7.8 · Highway 6.2 L/100 km')).toBeVisible();
    expect(screen.getByText('City 7.8 · Highway 5.9 L/100 km')).toBeVisible();
    // The hybrid's card reads on its own.
    expect(screen.getAllByText(/^City /)).toHaveLength(2);
  });

  it('says the model year is missing when the API returns 404', async () => {
    vi.mocked(api.getModelYearOverview).mockRejectedValue(
      new HttpError('Model year not found', 404),
    );
    renderAt('/models/honda/civic/1995');

    expect(await screen.findByRole('heading', { name: /Model year not found/i })).toBeVisible();
    expect(screen.getByRole('link', { name: /Back to the model/i })).toHaveAttribute(
      'href',
      '/models/honda/civic',
    );
  });

  it('finds a version among many by what tells them apart, keeping the picks in the address', async () => {
    const version = (id: string, fuelType: 'gasoline' | 'hybrid', driveType: 'FWD' | 'AWD') => ({
      ...gas,
      id,
      model: 'Civic 4Dr',
      engine: { ...gas.engine, fuelType },
      driveType,
    });
    const many: ModelYearOverview = {
      ...overview,
      summary: { ...overview.summary, configurations: 4 },
      cars: [
        version('gas-fwd', 'gasoline', 'FWD'),
        version('gas-awd', 'gasoline', 'AWD'),
        version('hybrid-fwd', 'hybrid', 'FWD'),
        version('hybrid-awd', 'hybrid', 'AWD'),
      ],
    };
    vi.mocked(api.getModelYearOverview).mockResolvedValue(many);
    function Where() {
      const location = useLocation();
      return <p data-testid="where">{location.search}</p>;
    }
    render(
      <MemoryRouter initialEntries={['/models/honda/civic/2024']}>
        <Routes>
          <Route path="/models/:make/:model/:year" element={<ModelYearPage />} />
        </Routes>
        <Where />
      </MemoryRouter>,
    );
    expect(await screen.findByRole('heading', { name: 'Find your version' })).toBeVisible();
    expect(screen.getAllByRole('link', { name: /Civic/ }).length).toBeGreaterThanOrEqual(4);

    fireEvent.click(screen.getByRole('button', { name: /^Hybrid/ }));
    fireEvent.click(screen.getByRole('button', { name: /^AWD/ }));
    expect(screen.getByText('1 version fits')).toBeVisible();
    expect(screen.getByTestId('where')).toHaveTextContent('?power=Hybrid&drive=AWD');

    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByTestId('where')).toBeEmptyDOMElement();
  });
});
