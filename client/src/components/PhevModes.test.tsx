import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import PhevModes from './PhevModes';

describe('PhevModes', () => {
  it('gives both modes in the units the rest of the site uses', () => {
    // The 2024 RAV4 Prime: it read "94 MPGe · 42 mi" and "38 MPG".
    const { container } = render(
      <PhevModes
        modes={{ electricMpge: 94, electricRangeMi: 42, gasMpg: 38, chargeL2Hours: 4.5 }}
      />,
    );
    expect(container).toHaveTextContent('Electric mode22.3 kWh/100 km · 68 km');
    expect(container).toHaveTextContent('for about 68 km after a full charge');
    expect(container).toHaveTextContent('Gas mode6.2 L/100 km');
    expect(container).toHaveTextContent('about 4.5 h on a 240V');
    expect(container.textContent).not.toMatch(/MPG|\bmi\b|miles/);
  });

  it('leaves out what EPA has not measured', () => {
    const { container } = render(<PhevModes modes={{ gasMpg: 38 }} />);
    expect(container).toHaveTextContent('Gas mode6.2 L/100 km');
    expect(container).not.toHaveTextContent('Electric mode');
  });
});
