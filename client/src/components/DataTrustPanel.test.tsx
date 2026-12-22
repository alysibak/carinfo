import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import DataTrustPanel from './DataTrustPanel';
import { trustDashboard } from '../test/fixtures';

describe('DataTrustPanel', () => {
  it('says in a line how many figures are from records and how many estimated', () => {
    render(
      <MemoryRouter>
        <DataTrustPanel dashboard={trustDashboard} />
      </MemoryRouter>,
    );
    expect(
      screen.getByText(
        /Of the figures on this page, \d+ are from public records and \d+ are estimates\./,
      ),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'How we estimate value and running costs' }),
    ).toHaveAttribute('href', '/methodology');
    // No field-by-field list.
    expect(screen.queryByText('Combined fuel economy')).toBeNull();
  });
});
