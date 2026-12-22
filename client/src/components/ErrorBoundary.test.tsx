import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';
import ErrorBoundary from './ErrorBoundary';
import { isReloading, reloadFresh } from '../utils/staleBuildRecovery';
import { reportError } from '../utils/errorReporting';

vi.mock('../utils/staleBuildRecovery', () => ({
  isReloading: vi.fn(() => false),
  reloadFresh: vi.fn(),
}));
vi.mock('../utils/errorReporting', () => ({ reportError: vi.fn() }));

afterEach(() => {
  vi.mocked(isReloading).mockReturnValue(false);
  vi.mocked(reportError).mockClear();
});

/** A page whose code did not arrive: a newer build is out, or the connection dropped. */
function CodeMissing(): ReactElement {
  throw new TypeError(
    'Failed to fetch dynamically imported module: https://carinfo.example/assets/VehicleRoute-CjQlxKwF.js',
  );
}

function Boom(): ReactElement {
  throw new Error('test crash');
}

describe('ErrorBoundary', () => {
  it('shows a recovery path instead of a blank screen', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <MemoryRouter>
        <ErrorBoundary>
          <Boom />
        </ErrorBoundary>
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /something went wrong/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /search/i })).toHaveAttribute('href', '/search');

    spy.mockRestore();
  });

  it('keeps the rest of the page when a part with a fallback fails', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <MemoryRouter>
        <ErrorBoundary>
          <h1>Home</h1>
          <ErrorBoundary fallback={null}>
            <Boom />
          </ErrorBoundary>
        </ErrorBoundary>
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: 'Home' })).toBeInTheDocument();
    expect(screen.queryByText(/something went wrong/i)).not.toBeInTheDocument();

    spy.mockRestore();
  });

  it('offers a real reload, into the newest build, when a page’s code did not load', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <MemoryRouter>
        <ErrorBoundary>
          <CodeMissing />
        </ErrorBoundary>
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'This page didn’t load' })).toBeInTheDocument();
    // Drawing the page again only failed again: the button reloads it.
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
    expect(reloadFresh).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });

  it('says the newest build is on its way while it reloads into it', () => {
    vi.mocked(isReloading).mockReturnValue(true);
    render(
      <MemoryRouter>
        <ErrorBoundary>
          <CodeMissing />
        </ErrorBoundary>
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Updating CarInfo' })).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('reports a page whose code did not load, named by its code file', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <MemoryRouter>
        <ErrorBoundary>
          <CodeMissing />
        </ErrorBoundary>
      </MemoryRouter>,
    );
    // The browser's own words are left out of the reports; these are kept.
    expect(vi.mocked(reportError).mock.calls[0][0]).toEqual(
      new Error("A page's code did not load (VehicleRoute)"),
    );
    spy.mockRestore();
  });

  it('reports nothing while the newest build loads', () => {
    vi.mocked(isReloading).mockReturnValue(true);
    render(
      <MemoryRouter>
        <ErrorBoundary>
          <CodeMissing />
        </ErrorBoundary>
      </MemoryRouter>,
    );
    expect(reportError).not.toHaveBeenCalled();
  });
});
