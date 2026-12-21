import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Gauge, { SegmentMeter } from './Gauge';
import CompareDials from './CompareDials';
import { trustDashboard } from '../test/fixtures';
import type { CarSpecs } from '../types/car.types';

describe('Gauge', () => {
  it('names what it shows, for a screen reader', () => {
    render(<Gauge car={7.8} typical={9.3} tone="good" label="7.8 L/100 km, typical 9.3" />);
    expect(screen.getByRole('img', { name: '7.8 L/100 km, typical 9.3' })).toBeInTheDocument();
  });

  it('lights the car’s place on a bar meter, and only that one', () => {
    const { container } = render(
      <SegmentMeter position={2} of={10} tone="bad" label="Year 2 of 10" />,
    );
    expect(screen.getByRole('img', { name: 'Year 2 of 10' })).toBeInTheDocument();
    const segments = [...container.querySelectorAll('[role="img"] > span')];
    expect(segments).toHaveLength(10);
    expect(segments.filter((s) => s.className.includes('bg-amber-300'))).toHaveLength(1);
    expect(segments[1].className).toContain('bg-amber-300');
  });
});

describe('CompareDials', () => {
  const base = trustDashboard.car;
  const car = (id: string, mpg: number, hp: number, stars?: number): CarSpecs => ({
    ...base,
    id,
    model: id,
    engine: { ...base.engine, fuelType: 'gasoline', horsepower: hp },
    fuelEconomy: { ...base.fuelEconomy, combined: mpg },
    safetyRating: stars ? { overall: stars } : undefined,
  });

  it('marks the best of each measure: the thriftiest, the strongest, the safest', () => {
    render(<CompareDials cars={[car('Alpha', 30, 200, 5), car('Beta', 40, 150, 4)]} />);
    expect(screen.getByRole('heading', { name: 'Head to head' })).toBeInTheDocument();
    // Fuel (Beta uses less), power (Alpha), crash rating (Alpha).
    expect(screen.getAllByText('Best')).toHaveLength(3);
    expect(screen.getAllByRole('img').length).toBeGreaterThanOrEqual(4);
  });

  it('leaves out a measure the cars share, and shows nothing for one car', () => {
    const { rerender, container } = render(
      <CompareDials cars={[car('Alpha', 30, 200, 5), car('Beta', 30, 200, 5)]} />,
    );
    expect(container).toBeEmptyDOMElement();
    rerender(<CompareDials cars={[car('Alpha', 30, 200, 5)]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
