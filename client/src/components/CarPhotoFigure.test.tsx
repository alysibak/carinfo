import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import CarPhotoFigure from './CarPhotoFigure';
import { sparseDashboard } from '../test/fixtures';

const FILE = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Corolla.jpg';
const car = {
  ...sparseDashboard.car,
  photo: {
    src: `${FILE}/500px-Corolla.jpg`,
    page: 'https://commons.wikimedia.org/wiki/File:Corolla.jpg',
    credit: 'Jane Doe, CC BY-SA 4.0',
    caption: '2020 Toyota Corolla SE, front 6.27.20',
  },
};

describe('CarPhotoFigure', () => {
  it('opens the photo larger and credits it', () => {
    render(<CarPhotoFigure car={car} />);
    expect(screen.getByText('Larger')).toBeInTheDocument();
    expect(screen.getByText(/Jane Doe/)).toBeInTheDocument();
  });

  it('offers nothing to open or credit once the photo fails', () => {
    const { container } = render(<CarPhotoFigure car={car} glow />);
    // The photo in its button, not the blurred copy behind it.
    fireEvent.error(container.querySelector('button img')!);
    expect(screen.queryByText('Larger')).toBeNull();
    expect(screen.queryByText(/Jane Doe/)).toBeNull();
    expect(container.querySelector('figcaption')).toBeNull();
    expect(container.querySelector('[role="img"]')).not.toBeNull();
  });
});
