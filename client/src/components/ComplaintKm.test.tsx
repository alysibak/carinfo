import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import ComplaintKm from './ComplaintKm';
import type { ComplaintSummary } from '../types/car.types';

const COMPLAINTS: ComplaintSummary = {
  complaints: 120,
  crashes: 0,
  fires: 0,
  injuries: 0,
  deaths: 0,
  parts: [
    ['POWER TRAIN', 60],
    ['ELECTRICAL SYSTEM', 20],
    ['ENGINE', 15],
  ],
  // 80 of the 120 give a distance.
  km: [0, 4, 10, 20, 30, 10, 4, 2],
  partKm: {
    'POWER TRAIN': [0, 0, 4, 10, 20, 6, 2, 0],
    ENGINE: [5, 5, 0, 0, 0, 0, 0, 0],
  },
};

describe('how far the cars had gone when owners complained', () => {
  it('draws the complaints by distance to scale, and where half had come, for the year and its parts', () => {
    const { container } = render(<ComplaintKm complaints={COMPLAINTS} />);
    expect(screen.getByRole('heading', { name: 'How far the cars had gone' })).toBeVisible();
    expect(
      screen.getByText('In the 80 complaints that give the distance on the clock.'),
    ).toBeVisible();
    expect(screen.getByRole('img')).toHaveAccessibleName(
      'Complaints by distance: 0 from 0 to 25,000 km, 4 from 25,000 to 50,000 km, ' +
        '10 from 50,000 to 75,000 km, 20 from 75,000 to 100,000 km, ' +
        '30 from 100,000 to 150,000 km, 10 from 150,000 to 200,000 km, ' +
        '4 from 200,000 to 250,000 km, 2 from 250,000 km up.',
    );
    // A 50,000 km band is drawn twice as wide as a 25,000 km one, and as tall
    // as its complaints per kilometre: 30 over 100,000–150,000 km stand lower
    // than 20 over 75,000–100,000 km.
    const bands = [...container.querySelectorAll<HTMLElement>('[role="img"] > div')];
    expect(bands).toHaveLength(8);
    expect(parseFloat(bands[4].style.width)).toBeCloseTo(2 * parseFloat(bands[3].style.width));
    const height = (band: HTMLElement) => (band.firstElementChild as HTMLElement).style.height;
    expect(height(bands[3])).toBe('100%');
    expect(height(bands[4])).toBe('75%');
    expect(height(bands[0])).toBe('0px');
    expect(screen.getByText('Half had gone less than 110,000 km.')).toBeVisible();
    // The parts with enough distances, in the order complained of most.
    const parts = within(screen.getByRole('list', { name: 'By part' })).getAllByRole('listitem');
    expect(parts).toHaveLength(2);
    expect(parts[0]).toHaveTextContent('Transmission and drivetrain');
    expect(parts[0]).toHaveTextContent('half under 120,000 km');
    expect(parts[1]).toHaveTextContent('half under 25,000 km');
    expect(screen.queryByText(/not had time to go far/)).toBeNull();
  });

  it('says a recent year’s cars have not gone far yet', () => {
    render(<ComplaintKm complaints={COMPLAINTS} recent />);
    expect(screen.getByText(/Its cars have not had time to go far yet/)).toBeVisible();
  });

  it('shows nothing where too few complaints give a distance', () => {
    const { container } = render(
      <ComplaintKm complaints={{ ...COMPLAINTS, km: undefined, partKm: undefined }} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
