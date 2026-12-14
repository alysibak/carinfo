import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CarDetail from './CarDetail';
import { trustDashboard } from '../test/fixtures';
import * as api from '../services/api';

vi.mock('../services/api', () => ({
  getCarDashboard: vi.fn(),
  getSimilarCars: vi.fn(async () => []),
  getSiblingConfigs: vi.fn(async () => []),
  searchCars: vi.fn(async () => ({ results: [], total: 0, hasMore: false })),
}));

vi.mock('../hooks/useAccountStatus', () => ({
  useAccountStatus: () => null,
}));

function renderPage() {
  render(
    <MemoryRouter initialEntries={[`/car/${trustDashboard.car.id}`]}>
      <Routes>
        <Route path="/car/:id" element={<CarDetail />} />
      </Routes>
    </MemoryRouter>,
  );
}

/** A screen at least as wide as the given width, as far as CSS media queries can tell. */
function screenWidth(px: number) {
  vi.stubGlobal('matchMedia', (query: string) => {
    const min = /min-width:\s*(\d+)px/.exec(query);
    return {
      matches: min ? px >= Number(min[1]) : false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    };
  });
}

/** Whether `a` comes before `b` in the page, as a screen reader or the tab key meets them. */
const precedes = (a: Node, b: Node) =>
  Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('CarDetail', () => {
  beforeEach(() => {
    vi.mocked(api.getCarDashboard).mockResolvedValue(trustDashboard);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('loads the dossier and keeps estimated costs labeled', async () => {
    renderPage();

    await waitFor(() => {
      expect(api.getCarDashboard).toHaveBeenCalled();
    });
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Running costs/i })).toBeInTheDocument();
  });

  // On a phone the buttons and the versions list sat between the photo and
  // the figures: the figures began below the first screen, and the list,
  // which loads after the page, pushed them down when it came.
  it('puts the figures before compare and save on a phone', async () => {
    screenWidth(390);
    renderPage();
    const figures = await screen.findByRole('heading', { name: 'At a glance' });
    const compare = screen.getByRole('button', { name: 'Add to compare' });
    expect(precedes(figures, compare)).toBe(true);
    expect(screen.getAllByRole('button', { name: 'Add to compare' })).toHaveLength(1);
  });

  it('keeps compare and save beside the photo, before the figures, on a wide screen', async () => {
    screenWidth(1280);
    renderPage();
    const figures = await screen.findByRole('heading', { name: 'At a glance' });
    const compare = screen.getByRole('button', { name: 'Add to compare' });
    expect(precedes(compare, figures)).toBe(true);
    expect(screen.getAllByRole('button', { name: 'Add to compare' })).toHaveLength(1);
  });
});
