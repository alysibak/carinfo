import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import ModelInvestigations from './ModelInvestigations';
import { sparseDashboard } from '../test/fixtures';
import type { ModelOverview } from '../types/car.types';

const overview: ModelOverview = {
  make: 'Acura',
  name: 'MDX',
  path: '/models/acura/mdx',
  first: 2001,
  last: 2026,
  onSale: true,
  lead: sparseDashboard.car,
  years: [],
  generations: [],
  rivals: [],
};

describe('ModelInvestigations', () => {
  it('lists what NHTSA is looking into now, and in which of the model’s years', () => {
    render(
      <MemoryRouter>
        <ModelInvestigations
          overview={{
            ...overview,
            investigations: [
              {
                id: 'EA26007',
                kind: 'EA',
                opened: '2026-11-13',
                component: 'ELECTRICAL SYSTEM',
                subject: 'No Restart After Auto Start/Stop Engages',
                years: [[2024, 2026]],
              },
              {
                id: 'PE25008',
                kind: 'PE',
                opened: '2025-08-20',
                component: 'ENGINE',
                subject: 'ENGINE FAILURE',
                years: [
                  [2016, 2018],
                  [2020, 2020],
                ],
              },
            ],
          }}
        />
      </MemoryRouter>,
    );
    const section = screen.getByRole('region', { name: 'Under investigation now' });
    const [first, second] = within(section).getAllByRole('listitem');
    expect(first).toHaveTextContent('2024–2026');
    expect(first).toHaveTextContent('No Restart After Auto Start/Stop Engages');
    expect(first).toHaveTextContent(
      'Electrical system · Engineering analysis EA26007 · opened Nov 13, 2026',
    );
    expect(second).toHaveTextContent('2016–2018, 2020');
    expect(second).toHaveTextContent('Engine failure');
    expect(within(section).getByRole('link', { name: 'Every open investigation' })).toHaveAttribute(
      'href',
      '/investigations',
    );
  });

  it('shows nothing where none are open', () => {
    const { container } = render(
      <MemoryRouter>
        <ModelInvestigations overview={overview} />
      </MemoryRouter>,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
