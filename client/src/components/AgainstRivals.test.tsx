import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import AgainstRivals from './AgainstRivals';
import { sparseDashboard } from '../test/fixtures';
import type { CarDashboard } from '../types/car.types';

const rivals = [
  { name: 'Toyota Corolla', path: '/models/toyota/corolla/2024' },
  { name: 'Hyundai Elantra', path: '/models/hyundai/elantra/2024' },
  { name: 'Mazda 3', path: '/models/mazda/3/2024' },
  { name: 'Kia K4', path: '/models/kia/k4/2025' },
];

const dashboard = (extra: Partial<CarDashboard['classComparison']> = {}): CarDashboard => ({
  ...sparseDashboard,
  car: { ...sparseDashboard.car, make: 'Honda', model: 'Civic', year: 2024, bodyStyle: 'sedan' },
  classComparison: {
    className: 'Compact car',
    models: 4,
    years: { min: 2023, max: 2025 },
    fuel: { unit: 'L/100 km', car: 6.5, median: 6.9, models: 4 },
    horsepower: { car: 180, median: 158, models: 4 },
    spread: {
      rivals,
      values: {
        fuel: [
          [0, 6.7],
          [1, 6.4],
          [2, 7.6],
          [3, 7.1],
        ],
        horsepower: [
          [0, 169],
          [1, 147],
          [2, 191],
          [3, 147],
        ],
      },
    },
    ...extra,
  },
});

function renderIt(d: CarDashboard) {
  return render(
    <MemoryRouter>
      <AgainstRivals dashboard={d} />
    </MemoryRouter>,
  );
}

describe('AgainstRivals', () => {
  it('folds every rival’s figure under one line that says which models they are', () => {
    renderIt(dashboard());
    const summary = screen.getByText('Every rival’s figure');
    expect(summary).toBeVisible();
    expect(screen.getByText(/The 4 other .* models from \d{4} to \d{4}/)).toBeVisible();
    // Folded until asked for: the scorecard at the top already says where the car stands.
    expect(summary.closest('details')).not.toHaveAttribute('open');
  });

  it('lists every rival’s figure in order, each a link to its page, the car among them', () => {
    renderIt(dashboard());
    fireEvent.click(screen.getByText('Every rival’s figure'));
    const fuel = screen.getAllByRole('list')[0];
    const names = within(fuel)
      .getAllByRole('listitem')
      .map((item) => item.textContent);
    expect(names).toEqual([
      'Hyundai Elantra6.4 L/100 km',
      '2024 Honda Civic6.5 L/100 km',
      'Toyota Corolla6.7 L/100 km',
      'Kia K47.1 L/100 km',
      'Mazda 37.6 L/100 km',
    ]);
    expect(within(fuel).getByRole('link', { name: 'Mazda 3' })).toHaveAttribute(
      'href',
      '/models/mazda/3/2024',
    );
  });

  it('lists an electric car’s energy use, not fuel', () => {
    renderIt(
      dashboard({
        className: 'Electric SUV',
        fuel: { unit: 'kWh/100 km', car: 15, median: 20, models: 4 },
        spread: {
          rivals,
          values: {
            fuel: [
              [0, 18.5],
              [1, 19.5],
              [2, 20.5],
              [3, 22],
            ],
            horsepower: [
              [0, 169],
              [1, 147],
              [2, 191],
              [3, 147],
            ],
          },
        },
      }),
    );
    expect(screen.getByText(/other electric SUV models/)).toBeVisible();
    fireEvent.click(screen.getByText('Every rival’s figure'));
    expect(screen.getByRole('heading', { name: 'Energy use' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Fuel use' })).toBeNull();
  });

  it('shows nothing for a car without its class drawn out', () => {
    const { container } = renderIt(dashboard({ spread: undefined }));
    expect(container).toBeEmptyDOMElement();
  });
});
