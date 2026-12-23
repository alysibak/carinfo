import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useNavigationType } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SearchPage from './Search';
import * as api from '../services/apiCore';
import type * as ApiCore from '../services/apiCore';
import type * as Api from '../services/api';
import { useCarStore } from '../stores/carStore';
import { sparseDashboard } from '../test/fixtures';
import type { CarSpecs, SearchResults } from '../types/car.types';
import { paramsToSearchQuery } from '../utils/searchParams';

vi.mock('../services/apiCore', async (importOriginal) => ({
  ...(await importOriginal<typeof ApiCore>()),
  searchCars: vi.fn(),
  getMakes: vi.fn(async () => []),
  getModels: vi.fn(async () => []),
}));
vi.mock('../services/api', async (importOriginal) => ({
  ...(await importOriginal<typeof Api>()),
  getSearchSuggestions: vi.fn(async () => []),
  searchVehicles: vi.fn(async () => []),
}));

const searchCars = vi.mocked(api.searchCars);

function car(id: string, make: string, model: string): CarSpecs {
  return { ...sparseDashboard.car, id, make, model, year: 2022 };
}

function found(...cars: CarSpecs[]): SearchResults {
  return { results: cars, total: cars.length, hasMore: false } as SearchResults;
}

/** The query the search page asks for at this address. */
const askedAt = (search: string) =>
  JSON.stringify(paramsToSearchQuery(new URLSearchParams(search)).query);

/** How the page last moved the address: a new place in the history or not. */
function LastMove() {
  return <span data-testid="last-move">{useNavigationType()}</span>;
}

function renderAt(path: string) {
  // The live search reads the address bar itself, as the browser has it.
  window.history.replaceState(null, '', path);
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/search"
          element={
            <>
              <SearchPage />
              <LastMove />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

const civic = car('honda-civic-2022', 'Honda', 'Civic');
const rav4 = car('toyota-rav4-2022', 'Toyota', 'RAV4');

describe('Search page: results come straight in', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useCarStore.setState({
      searchResults: null,
      searchedFor: null,
      isSearching: false,
      searchError: null,
    });
  });
  afterEach(() => vi.useRealTimers());

  it('keeps the results on screen while the next search is on its way', async () => {
    searchCars.mockResolvedValueOnce(found(civic));
    renderAt('/search?q=civic');
    expect(await screen.findAllByText(/Civic/)).not.toHaveLength(0);

    // The next search never answers: what shows meanwhile is the point.
    searchCars.mockReturnValue(new Promise<SearchResults>(() => {}));
    vi.useFakeTimers();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'civic si' } });
    await act(async () => {
      vi.advanceTimersByTime(250);
    });
    expect(searchCars).toHaveBeenCalledTimes(2);
    expect(useCarStore.getState().isSearching).toBe(true);
    // Swapped for grey shapes, the page jumped at every pause in typing.
    expect(screen.getAllByRole('link', { name: /Civic/ }).length).toBeGreaterThan(0);
  });

  it('shows the list at once, with no second search, back from a car', () => {
    useCarStore.setState({ searchResults: found(civic), searchedFor: askedAt('q=civic') });
    renderAt('/search?q=civic');
    expect(screen.getAllByRole('link', { name: /Civic/ }).length).toBeGreaterThan(0);
    expect(searchCars).not.toHaveBeenCalled();
  });

  // Back on the search page by its link, the box empty: the results on hand
  // are an earlier visit's, and hidden. Typed again, their search must run,
  // or the grey shapes stay for good.
  it('searches again for an earlier visit’s words typed afresh', async () => {
    useCarStore.setState({ searchResults: found(civic), searchedFor: askedAt('q=civic') });
    searchCars.mockResolvedValue(found(civic));
    renderAt('/search');
    vi.useFakeTimers();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'civic' } });
    await act(async () => {
      vi.advanceTimersByTime(250);
    });
    expect(searchCars).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
    expect(await screen.findAllByRole('link', { name: /Civic/ })).not.toHaveLength(0);
  });

  it('never shows another search’s cars under this one’s words', () => {
    searchCars.mockReturnValue(new Promise<SearchResults>(() => {}));
    useCarStore.setState({ searchResults: found(rav4), searchedFor: askedAt('q=rav4') });
    renderAt('/search?q=civic');
    expect(searchCars).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('link', { name: /RAV4/ })).not.toBeInTheDocument();
  });

  // Typing writes the address at each pause: those writes are one search. New
  // words a while later are another, and Back must return to the one before.
  it('gives each new search a place in the history, not each pause in typing', async () => {
    searchCars.mockResolvedValue(found(civic));
    renderAt('/search?q=civic');
    vi.useFakeTimers();
    const typeAndPause = async (value: string) => {
      fireEvent.change(screen.getByRole('combobox'), { target: { value } });
      await act(async () => {
        vi.advanceTimersByTime(250);
      });
    };
    await typeAndPause('rav4');
    expect(screen.getByTestId('last-move')).toHaveTextContent('PUSH');
    await typeAndPause('rav4 2022');
    expect(screen.getByTestId('last-move')).toHaveTextContent('REPLACE');
    vi.advanceTimersByTime(5000);
    await typeAndPause('mazda');
    expect(screen.getByTestId('last-move')).toHaveTextContent('PUSH');
  });
});
