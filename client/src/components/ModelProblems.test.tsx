import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import ModelProblems from './ModelProblems';
import { sparseDashboard } from '../test/fixtures';
import type { ModelOverview } from '../types/car.types';

const overview: ModelOverview = {
  make: 'Jeep',
  name: 'Cherokee',
  path: '/models/jeep/cherokee',
  first: 1984,
  last: 2023,
  onSale: false,
  lead: sparseDashboard.car,
  years: [],
  generations: [],
  rivals: [],
};

describe('ModelProblems', () => {
  it('lists what owners complained of most, each to the model’s years ranked by it', () => {
    render(
      <MemoryRouter>
        <ModelProblems
          overview={{
            ...overview,
            problems: [
              {
                slug: 'transmission',
                label: 'Transmission and drivetrain',
                complaints: 5609,
                years: 18,
              },
              { slug: 'engine', label: 'Engine', complaints: 2520, years: 1 },
            ],
          }}
        />
      </MemoryRouter>,
    );
    const section = screen.getByRole('region', { name: 'What owners complain of' });
    const [first, second] = within(section).getAllByRole('listitem');
    expect(
      within(first).getByRole('link', { name: 'Transmission and drivetrain' }),
    ).toHaveAttribute('href', '/problems/transmission?model=jeep/cherokee');
    expect(first).toHaveTextContent('5,609');
    expect(first).toHaveTextContent('over 18 model years');
    expect(second).toHaveTextContent('over 1 model year');
  });

  it('shows nothing where no complaints are on file', () => {
    const { container } = render(
      <MemoryRouter>
        <ModelProblems overview={overview} />
      </MemoryRouter>,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
