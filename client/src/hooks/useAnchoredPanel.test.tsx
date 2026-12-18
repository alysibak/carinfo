import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { placePanel } from './useAnchoredPanel';
import { SpecExplain } from '../components/SpecExplain';
import ProvenanceChip from '../components/ProvenanceChip';

const phone = { width: 390, height: 664 };
const panel = { width: 288, height: 120 };
const button = (left: number, top: number) => ({ left, top, bottom: top + 16, width: 16 });

describe('placePanel', () => {
  it('centres the panel above its button where there is room', () => {
    expect(placePanel(button(187, 400), panel, phone, 'above')).toEqual({
      top: 400 - 8 - 120,
      left: 187 + 8 - 144,
    });
  });

  it('keeps it on the screen beside a button near either edge', () => {
    // Centred on a "?" 56 px in, it began 80 px off the screen.
    expect(placePanel(button(56, 300), panel, phone, 'above').left).toBe(16);
    expect(placePanel(button(360, 300), panel, phone, 'above').left).toBe(390 - 16 - 288);
  });

  it('opens below a button too near the top for it to fit above', () => {
    expect(placePanel(button(187, 60), panel, phone, 'above').top).toBe(60 + 16 + 8);
  });

  it('opens above a button too near the bottom for it to fit below', () => {
    const top = 600;
    expect(placePanel(button(187, top), panel, phone, 'below').top).toBe(top - 8 - 120);
  });

  it('stays on the screen where it fits on neither side', () => {
    const tall = { width: 288, height: 640 };
    const { top } = placePanel(button(187, 300), tall, phone, 'above');
    expect(top).toBeGreaterThanOrEqual(8);
    expect(top + tall.height).toBeLessThanOrEqual(phone.height - 8 + 1);
  });
});

describe('a panel pinned to its button', () => {
  const open = () => fireEvent.click(screen.getByRole('button', { name: 'Explain this spec' }));

  it('stays open for a press on its own text, so it can be read and selected', () => {
    render(<SpecExplain glossaryKey="horsepower" />);
    open();
    fireEvent.pointerDown(screen.getByRole('dialog'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('shuts on a press elsewhere, on Escape, and on the button again', () => {
    render(
      <>
        <SpecExplain glossaryKey="horsepower" />
        <p>elsewhere</p>
      </>,
    );
    open();
    fireEvent.pointerDown(screen.getByText('elsewhere'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    open();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    open();
    open();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  /** The button, moved `by` pixels up the screen as a scroll would. */
  const moveUp = (button: HTMLElement, by: number) =>
    vi
      .spyOn(button, 'getBoundingClientRect')
      .mockReturnValue(DOMRect.fromRect({ x: 0, y: -by, width: 16, height: 16 }));

  it('shuts when a scroll carries its button away, rather than hang where it was', () => {
    render(<SpecExplain glossaryKey="horsepower" />);
    open();
    moveUp(screen.getByRole('button', { name: 'Explain this spec' }), 120);
    fireEvent.scroll(window);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('stays open through a scroll that leaves its button where it was', () => {
    // The car page's chapter bar glides sideways a moment after the page stops.
    render(
      <>
        <nav data-testid="chapters" />
        <SpecExplain glossaryKey="horsepower" />
      </>,
    );
    open();
    fireEvent.scroll(screen.getByTestId('chapters'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('is placed before it shows, never drawn at the corner first', () => {
    render(<SpecExplain glossaryKey="horsepower" />);
    open();
    const dialog = screen.getByRole('dialog');
    expect(dialog.style.visibility).not.toBe('hidden');
    expect(dialog.className).not.toMatch(/translate/);
  });

  it('works the same for a figure’s source', () => {
    render(
      <>
        <ProvenanceChip source="epa" explain />
        <p>elsewhere</p>
      </>,
    );
    const chip = screen.getByRole('button', { name: 'EPA' });
    fireEvent.click(chip);
    const note = screen.getByRole('note');
    fireEvent.pointerDown(note);
    expect(screen.getByRole('note')).toBeInTheDocument();
    moveUp(chip, 80);
    fireEvent.scroll(window);
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });
});
