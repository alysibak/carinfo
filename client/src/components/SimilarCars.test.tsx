import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../services/api';
import SimilarCars from './SimilarCars';
import { sparseDashboard } from '../test/fixtures';
import { useMyCarStore } from '../stores/myCarStore';
import { recentEntry } from '../stores/recentStore';

vi.mock('../services/api', () => ({ getSimilarCars: vi.fn(), getCarById: vi.fn() }));
const getSimilarCars = vi.mocked(api.getSimilarCars);
const getCarById = vi.mocked(api.getCarById);

const car = sparseDashboard.car;
const rival = { ...car, id: 'rival', make: 'Honda', model: 'Civic' };

function renderList() {
  return render(
    <MemoryRouter>
      <SimilarCars car={car} />
    </MemoryRouter>,
  );
}

describe('SimilarCars', () => {
  beforeEach(() => useMyCarStore.setState({ car: null }));

  it('links to the full list of rivals', async () => {
    getSimilarCars.mockResolvedValue([rival]);
    renderList();
    const link = await screen.findByRole('link', {
      name: /More rivals of the 2020 Toyota Corolla/,
    });
    // The search reads "cars like …" as the rivals of the car named.
    expect(link.getAttribute('href')).toBe(
      `/search?q=${encodeURIComponent('cars like 2020 toyota corolla')}`,
    );
  });

  it('leads with the car the visitor drives, once they have said which', async () => {
    const mine = { ...car, id: 'mine', make: 'Mazda', model: 'Mazda3', year: 2014 };
    getSimilarCars.mockResolvedValue([rival]);
    getCarById.mockResolvedValue(mine);
    useMyCarStore.setState({ car: recentEntry(mine) });
    renderList();
    await screen.findByText('Your car');
    const [first, second] = screen.getAllByRole('listitem');
    expect(within(first).getByRole('link')).toHaveAttribute('href', '/car/mine');
    expect(first).toHaveTextContent(/Your car2014 Mazda/);
    expect(within(second).getByRole('link')).toHaveAttribute('href', '/car/rival');
  });

  it('says this is the visitor’s car, and takes it back', async () => {
    getSimilarCars.mockResolvedValue([rival]);
    renderList();
    fireEvent.click(await screen.findByRole('button', { name: 'This is my car' }));
    expect(useMyCarStore.getState().car?.id).toBe(car.id);
    // Its own page does not list it against itself.
    expect(screen.queryByText('Your car')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Not my car' }));
    expect(useMyCarStore.getState().car).toBeNull();
  });

  it('shows no section, and no link, when there are no rivals', async () => {
    getSimilarCars.mockResolvedValue([]);
    const { container } = renderList();
    await vi.waitFor(() => expect(container.querySelector('section')).toBeNull());
  });
});
