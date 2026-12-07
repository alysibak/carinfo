import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { CarDashboard, CarSpecs } from '../types/car.types';
import ListingCheck from './ListingCheck';

const car = { year: 2018 } as CarSpecs;
const dashboard = {
  ownership: { unvalued: false, marketValue: { low: 15000, high: 19000 } },
} as unknown as CarDashboard;

describe('ListingCheck', () => {
  it('puts the odometer against the distance the year’s most complained-about part gives trouble', () => {
    render(
      <ListingCheck
        car={car}
        dashboard={
          {
            ...dashboard,
            complaints: {
              complaints: 300,
              crashes: 0,
              fires: 0,
              injuries: 0,
              deaths: 0,
              parts: [
                ['AIR BAGS', 120],
                ['POWER TRAIN', 100],
              ],
              // Too few airbag complaints give a distance: the transmission's are used.
              partKm: { 'POWER TRAIN': [0, 0, 4, 10, 20, 6, 2, 0] },
            },
          } as CarDashboard
        }
      />,
    );
    const km = screen.getByRole('textbox', { name: 'Odometer' });
    expect(screen.queryByText(/half of owners’ complaints/)).toBeNull();
    fireEvent.change(km, { target: { value: '90000' } });
    expect(
      screen.getByText(
        'Transmission and drivetrain: half of owners’ complaints came under 120,000 km, which this one has yet to reach.',
      ),
    ).toBeInTheDocument();
    fireEvent.change(km, { target: { value: '150000' } });
    expect(
      screen.getByText(
        /came under 120,000 km, which this one is past: ask whether it was repaired/,
      ),
    ).toBeInTheDocument();
  });

  it('says nothing of the distance where no part’s complaints give enough', () => {
    render(<ListingCheck car={car} dashboard={dashboard} />);
    fireEvent.change(screen.getByRole('textbox', { name: 'Odometer' }), {
      target: { value: '150000' },
    });
    expect(screen.queryByText(/half of owners’ complaints/)).toBeNull();
  });

  it('groups the digits as they are typed', () => {
    render(<ListingCheck car={car} dashboard={dashboard} />);
    const km = screen.getByRole('textbox', { name: 'Odometer' });
    fireEvent.change(km, { target: { value: '123456' } });
    expect(km).toHaveValue('123,456');
    // Typing on after the separator keeps one number, regrouped.
    fireEvent.change(km, { target: { value: '123,4567' } });
    expect(km).toHaveValue('1,234,567');
  });

  it('clears a field in a tap and hands the cursor back', () => {
    render(<ListingCheck car={car} dashboard={dashboard} />);
    const price = screen.getByRole('textbox', { name: 'Asking price' });
    fireEvent.change(price, { target: { value: '25000' } });
    expect(price).toHaveValue('25,000');
    expect(screen.getByText(/above our estimated value/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear Asking price' }));
    expect(price).toHaveValue('');
    expect(price).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Clear Asking price' })).toBeNull();
  });

  it('quotes the asking price as a monthly payment, by term and rate', () => {
    render(<ListingCheck car={car} dashboard={dashboard} />);
    fireEvent.change(screen.getByRole('textbox', { name: 'Asking price' }), {
      target: { value: '25000' },
    });
    // 25,000 at 5.99% over 72 months.
    expect(
      screen.getByText(/about \$414 a month for 72 months, \$4,823 in interest/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '84 mo' }));
    expect(screen.getByRole('button', { name: '84 mo' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/for 84 months/)).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: /^Rate/ }), { target: { value: '0' } });
    expect(
      screen.getByText(/about \$298 a month for 84 months, \$0 in interest/),
    ).toBeInTheDocument();
  });
});
