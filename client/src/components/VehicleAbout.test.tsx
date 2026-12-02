import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import VehicleAbout from './VehicleAbout';
import type { VehicleModelPage } from '../types/vehicle.types';

const base: VehicleModelPage = {
  kind: 'motorcycles',
  make: { name: 'Honda', slug: 'honda', path: '/motorcycles/honda' },
  name: 'GL1800',
  slug: 'gl1800',
  path: '/motorcycles/honda/gl1800',
  first: 2001,
  last: 2018,
  years: [],
  recalls: [],
  complaints: {},
  filedAs: [],
  siblings: [],
  newest: '2026-10-22',
};

const goldWing: VehicleModelPage = {
  ...base,
  info: {
    title: 'Honda Gold Wing',
    url: 'https://en.wikipedia.org/wiki/Honda_Gold_Wing',
    extract: 'The Honda Gold Wing is a series of touring motorcycles made by Honda.',
    facts: [
      ['Engine', '1833 cc flat-six'],
      ['Dry weight', '379 kg'],
    ],
    photo: {
      src: 'https://upload.wikimedia.org/x/Gold_Wing.jpg',
      page: 'https://commons.wikimedia.org/wiki/File:Gold_Wing.jpg',
      artist: 'A. Rider',
      license: 'CC BY-SA 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    },
  },
};

describe('VehicleAbout', () => {
  it('shows the model’s article: its photo, credited, first sentences and facts', () => {
    render(<VehicleAbout page={goldWing} />);
    const section = screen.getByRole('region', { name: 'About the Honda GL1800' });
    expect(screen.getByRole('img', { name: 'Honda Gold Wing' })).toHaveAttribute(
      'src',
      'https://upload.wikimedia.org/x/Gold_Wing.jpg',
    );
    expect(screen.getByRole('link', { name: 'Photo: A. Rider' })).toHaveAttribute(
      'href',
      'https://commons.wikimedia.org/wiki/File:Gold_Wing.jpg',
    );
    expect(
      within(screen.getByRole('figure')).getByRole('link', { name: 'CC BY-SA 4.0' }),
    ).toHaveAttribute('href', 'https://creativecommons.org/licenses/by-sa/4.0');
    expect(section).toHaveTextContent('series of touring motorcycles');
    expect(section).toHaveTextContent('Engine1833 cc flat-six');
    expect(section).toHaveTextContent('Dry weight379 kg');
    // The article is named for more than this model, and says so.
    expect(section).toHaveTextContent(
      'From Wikipedia’s article Honda Gold Wing, which may cover more than the Honda GL1800. Text under CC BY-SA 4.0.',
    );
    expect(screen.getByRole('link', { name: 'Honda Gold Wing' })).toHaveAttribute(
      'href',
      'https://en.wikipedia.org/wiki/Honda_Gold_Wing',
    );
  });

  it('leaves out a photo that does not load, and keeps the rest', () => {
    render(<VehicleAbout page={goldWing} />);
    fireEvent.error(screen.getByRole('img', { name: 'Honda Gold Wing' }));
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.queryByRole('link', { name: /^Photo:/ })).toBeNull();
    expect(screen.getByText(/series of touring motorcycles/)).toBeVisible();
  });

  it('gives a tire line’s grades from NHTSA', () => {
    render(
      <VehicleAbout
        page={{
          ...base,
          kind: 'tires',
          make: { name: 'Cooper', slug: 'cooper', path: '/tires/cooper' },
          name: 'Discoverer AT3 4S',
          tireGrades: {
            line: 'COOPER DISCOVERER AT3 4S',
            treadwear: [500, 600],
            traction: ['A'],
            temperature: ['A', 'B'],
            sizes: 24,
          },
        }}
      />,
    );
    const section = screen.getByRole('region', { name: 'About the Cooper Discoverer AT3 4S' });
    expect(section).toHaveTextContent('Treadwear500–600');
    expect(section).toHaveTextContent('TractionA');
    expect(section).toHaveTextContent('TemperatureA–B');
    expect(section).toHaveTextContent('Sizes graded24');
    expect(section).toHaveTextContent('NHTSA’s grades for the COOPER DISCOVERER AT3 4S');
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('says so where no open source covers the model, and where to look instead', () => {
    render(<VehicleAbout page={base} />);
    const section = screen.getByRole('region', { name: 'About the Honda GL1800' });
    expect(section).toHaveTextContent(/No specs on file for the Honda GL1800 yet/);
    expect(screen.getByRole('link', { name: /^Photos on Wikimedia Commons/ })).toHaveAttribute(
      'href',
      expect.stringContaining('commons.wikimedia.org'),
    );
    expect(screen.getByRole('link', { name: /^Search the web/ })).toBeVisible();
    // No photo, no empty frame for one.
    expect(screen.queryByRole('img')).toBeNull();
  });
});
