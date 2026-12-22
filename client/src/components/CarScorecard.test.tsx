import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import CarScorecard from './CarScorecard';
import { sparseDashboard } from '../test/fixtures';
import type { CarDashboard } from '../types/car.types';

const withComplaints = (extra: Partial<CarDashboard>): CarDashboard => ({
  ...sparseDashboard,
  car: { ...sparseDashboard.car, year: 2014 },
  complaints: {
    complaints: 1795,
    crashes: 10,
    fires: 0,
    injuries: 2,
    deaths: 0,
    parts: [['POWER TRAIN', 1008]],
  },
  complaintRank: { position: 2, of: 10 },
  ...extra,
});

const renderCard = (dashboard: CarDashboard) =>
  render(
    <MemoryRouter>
      <CarScorecard dashboard={dashboard} />
    </MemoryRouter>,
  );

describe('CarScorecard owner complaints', () => {
  it('says what the model page says of the year', () => {
    renderCard(withComplaints({ yearStanding: 'avoid' }));
    expect(screen.getByText('A year to watch out for')).toBeVisible();
  });

  it('calls a best bet one, and a new year too soon to tell', () => {
    const { unmount } = renderCard(
      withComplaints({ yearStanding: 'best', complaintRank: undefined }),
    );
    expect(screen.getByText('One of its best bets')).toBeVisible();
    unmount();
    renderCard(withComplaints({ yearStanding: 'too-new' }));
    expect(screen.getByText('Too soon to tell')).toBeVisible();
  });

  it('does not call a year the model page leaves alone one of its worst', () => {
    renderCard(withComplaints({ yearStanding: 'even' }));
    expect(screen.getByText('More than most years')).toBeVisible();
    expect(screen.queryByText(/worst/)).toBeNull();
  });

  it('says where its gearbox was new that year, beside complaints about it alone', () => {
    const { unmount } = renderCard(
      withComplaints({ yearStanding: 'avoid', newThisYear: ['gearbox'] }),
    );
    expect(
      screen.getByText('Most about the transmission · first year of this gearbox'),
    ).toBeVisible();
    unmount();
    // A new engine is no news beside complaints about the transmission.
    renderCard(withComplaints({ yearStanding: 'avoid', newThisYear: ['engine'] }));
    expect(screen.getByText('Most about the transmission')).toBeVisible();
    expect(screen.queryByText(/first year/)).toBeNull();
  });

  it('ranks by count alone where the model has no verdict', () => {
    renderCard(withComplaints({ complaintRank: { position: 1, of: 10 } }));
    expect(screen.getByText('Its model’s worst year')).toBeVisible();
  });
});

describe('CarScorecard figures', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // The figures counted up from nothing over a second as they came into view:
  // "0" owner complaints until the count caught up. They are there at once.
  it('shows each figure whole from the first paint, motion allowed and in view', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(private callback: IntersectionObserverCallback) {}
        observe(target: Element) {
          this.callback(
            [{ isIntersecting: true, target } as IntersectionObserverEntry],
            this as unknown as IntersectionObserver,
          );
        }
        disconnect() {}
        unobserve() {}
      },
    );
    renderCard(withComplaints({}));
    // What is drawn, not what a screen reader hears.
    const drawn = screen.getByRole('link', { name: /Owner complaints/ }).cloneNode(true) as Element;
    drawn.querySelectorAll('.sr-only').forEach((hidden) => hidden.remove());
    expect(drawn.textContent).toContain('1,795');
  });
});
