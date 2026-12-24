import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import RecallNotice from './RecallNotice';

describe('a recall’s notice', () => {
  it('gives its web and e-mail addresses as links, and every word once', () => {
    const { container } = render(
      <RecallNotice
        recall={{
          summary:
            'Issue: The clip may break. Safety Risk: Injury. Corrective Actions: Write to help@seat-maker.ca, or order at https://seat-maker.ca/kit?lot=4. See www.seat-maker.com (free).',
        }}
      />,
    );
    const links = screen
      .getAllByRole('link')
      .map((link) => [link.textContent, link.getAttribute('href')]);
    // The full stop after an address is its sentence's, not the address's.
    expect(links).toEqual([
      ['help@seat-maker.ca', 'mailto:help@seat-maker.ca'],
      ['https://seat-maker.ca/kit?lot=4', 'https://seat-maker.ca/kit?lot=4'],
      ['www.seat-maker.com', 'https://www.seat-maker.com'],
    ]);
    expect(container.textContent).toBe(
      'The clip may break.Risk: Injury.Remedy: Write to help@seat-maker.ca, or order at https://seat-maker.ca/kit?lot=4. See www.seat-maker.com (free).',
    );
  });

  it('goes on from the line above it, when that is the whole first sentence', () => {
    const recall = { summary: 'Issue: The clip may break. It is made of brittle plastic.' };
    const { container, rerender } = render(
      <RecallNotice recall={recall} headline="The clip may break." />,
    );
    expect(container.textContent).toBe('It is made of brittle plastic.');
    // Cut short, the line is not all of the sentence.
    rerender(<RecallNotice recall={recall} headline="The clip may…" />);
    expect(container.textContent).toBe('The clip may break. It is made of brittle plastic.');
  });
});
