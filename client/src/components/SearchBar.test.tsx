import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../services/api';
import type { SearchSuggestion } from '../services/api';
import SearchBar from './SearchBar';

vi.mock('../services/api', () => ({ getSearchSuggestions: vi.fn() }));
const getSuggestions = vi.mocked(api.getSearchSuggestions);

interface Pending {
  query: string;
  signal?: AbortSignal;
  resolve: (s: SearchSuggestion[]) => void;
}

let pending: Pending[] = [];

beforeEach(() => {
  pending = [];
  getSuggestions.mockReset();
  getSuggestions.mockImplementation(
    (query = '', _limit, options) =>
      new Promise((resolve) => pending.push({ query, signal: options?.signal, resolve })),
  );
});

const suggestion = (label: string): SearchSuggestion => ({
  id: label,
  label,
  query: label.toLowerCase(),
});

function Bar({ onSubmit }: { onSubmit: (v: string) => void }) {
  const [value, setValue] = useState('');
  const { pathname } = useLocation();
  return (
    <>
      <SearchBar value={value} onChange={setValue} onSubmit={onSubmit} />
      <p data-testid="at">{pathname}</p>
    </>
  );
}

function Harness({ onSubmit = () => {} }: { onSubmit?: (v: string) => void }) {
  return (
    <MemoryRouter>
      <Routes>
        <Route path="*" element={<Bar onSubmit={onSubmit} />} />
      </Routes>
    </MemoryRouter>
  );
}

async function requestFor(query: string): Promise<Pending> {
  await waitFor(() => expect(pending.map((p) => p.query)).toContain(query));
  return pending.find((p) => p.query === query)!;
}

describe('SearchBar suggestions', () => {
  it('asks once per focus', async () => {
    render(<Harness />);
    fireEvent.focus(screen.getByRole('combobox', { name: 'Search cars' }));
    await requestFor('');
    // Let any duplicate request surface before counting.
    await act(() => new Promise((r) => setTimeout(r, 50)));
    expect(getSuggestions).toHaveBeenCalledTimes(1);
  });

  it('never lets a slow answer for an earlier keystroke replace the current one', async () => {
    render(<Harness />);
    const input = screen.getByRole('combobox', { name: 'Search cars' });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'ca' } });
    const ca = await requestFor('ca');
    fireEvent.change(input, { target: { value: 'camry' } });
    const camry = await requestFor('camry');

    expect(ca.signal?.aborted).toBe(true);
    act(() => camry.resolve([suggestion('Toyota Camry')]));
    act(() => ca.resolve([suggestion('Cadillac')]));

    expect(await screen.findByRole('option', { name: /toyota camry/i })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /cadillac/i })).not.toBeInTheDocument();
  });

  it('picks a suggestion from the keyboard', async () => {
    const onSubmit = vi.fn();
    render(<Harness onSubmit={onSubmit} />);
    const input = screen.getByRole('combobox', { name: 'Search cars' });
    fireEvent.focus(input);
    const initial = await requestFor('');
    act(() => initial.resolve([suggestion('Honda Civic'), suggestion('Honda Accord')]));
    await screen.findByRole('option', { name: /honda accord/i });

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onSubmit).toHaveBeenCalledWith('honda accord');
  });

  it('closes on a press outside, a finger’s included, and not on one in the list', async () => {
    render(
      <>
        <Harness />
        <p>Page</p>
      </>,
    );
    const input = screen.getByRole('combobox', { name: 'Search cars' });
    fireEvent.focus(input);
    const initial = await requestFor('');
    act(() => initial.resolve([suggestion('Honda Civic')]));
    const list = await screen.findByRole('listbox');

    // A finger on the list, to scroll it, keeps it open.
    fireEvent.pointerDown(within(list).getByRole('option', { name: /honda civic/i }), {
      pointerType: 'touch',
    });
    expect(screen.getByRole('listbox')).toBeInTheDocument();

    // A finger on the page shuts it, though a touch sends no mousedown.
    fireEvent.pointerDown(screen.getByText('Page'), { pointerType: 'touch' });
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
    expect(input).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('SearchBar suggestions past the cars', () => {
  it('names a make or model past the cars, and opens its page when picked', async () => {
    const onSubmit = vi.fn();
    render(<Harness onSubmit={onSubmit} />);
    const input = screen.getByRole('combobox');
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'harle' } });
    const request = await requestFor('harle');
    await act(async () =>
      request.resolve([
        {
          id: 'vehicle:/motorcycles/harley-davidson',
          label: 'Harley-Davidson',
          query: 'harle',
          path: '/motorcycles/harley-davidson',
          vehicle: { kind: 'motorcycles', type: 'make', count: 130, first: 1990, last: 2026 },
        },
      ]),
    );
    const option = await screen.findByRole('option', { name: /Harley-Davidson motorcycles/ });
    expect(option).toHaveTextContent('1990–2026 · 130 models');
    fireEvent.click(within(option).getByRole('button'));
    expect(screen.getByTestId('at')).toHaveTextContent('/motorcycles/harley-davidson');
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
