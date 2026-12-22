import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import VehicleAbout from './VehicleAbout';
import type { VehicleModelPage } from '../types/vehicle.types';

const base: VehicleModelPage = {
  kind: 'heavy-duty',
  make: { name: 'Ford', slug: 'ford', path: '/heavy-duty/ford' },
  name: 'F-250',
  slug: 'f-250',
  path: '/heavy-duty/ford/f-250',
  first: 1990,
  last: 2026,
  years: [],
  recalls: [],
  complaints: {},
  filedAs: [],
  siblings: [],
  newest: '2026-10-22',
};

const superDuty: VehicleModelPage = {
  ...base,
  info: {
    title: 'Ford Super Duty',
    url: 'https://en.wikipedia.org/wiki/Ford_Super_Duty',
    extract: 'The Ford Super Duty is a series of heavy-duty pickup trucks made by Ford.',
    facts: [
      ['Engine', '6.7 L Power Stroke V8'],
      ['Weight', '3175 kg'],
    ],
    photo: {
      src: 'https://upload.wikimedia.org/x/Super_Duty.jpg',
      page: 'https://commons.wikimedia.org/wiki/File:Super_Duty.jpg',
      artist: 'A. Driver',
      license: 'CC BY-SA 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    },
  },
};

describe('VehicleAbout', () => {
  it('shows the model’s article: its photo, credited, first sentences and facts', () => {
    render(<VehicleAbout page={superDuty} />);
    const section = screen.getByRole('region', { name: 'About the Ford F-250' });
    expect(screen.getByRole('img', { name: 'Ford Super Duty' })).toHaveAttribute(
      'src',
      'https://upload.wikimedia.org/x/Super_Duty.jpg',
    );
    expect(screen.getByRole('link', { name: 'Photo: A. Driver' })).toHaveAttribute(
      'href',
      'https://commons.wikimedia.org/wiki/File:Super_Duty.jpg',
    );
    expect(
      within(screen.getByRole('figure')).getByRole('link', { name: 'CC BY-SA 4.0' }),
    ).toHaveAttribute('href', 'https://creativecommons.org/licenses/by-sa/4.0');
    expect(section).toHaveTextContent('series of heavy-duty pickup trucks');
    expect(section).toHaveTextContent('Engine6.7 L Power Stroke V8');
    expect(section).toHaveTextContent('Weight3175 kg');
    // The article is named for more than this model, and says so.
    expect(section).toHaveTextContent(
      'From Wikipedia’s article Ford Super Duty, which may cover more than the Ford F-250. Text under CC BY-SA 4.0.',
    );
    expect(screen.getByRole('link', { name: 'Ford Super Duty' })).toHaveAttribute(
      'href',
      'https://en.wikipedia.org/wiki/Ford_Super_Duty',
    );
  });

  it('leaves out a photo that does not load, and keeps the rest', () => {
    render(<VehicleAbout page={superDuty} />);
    fireEvent.error(screen.getByRole('img', { name: 'Ford Super Duty' }));
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.queryByRole('link', { name: /^Photo:/ })).toBeNull();
    expect(screen.getByText(/series of heavy-duty pickup trucks/)).toBeVisible();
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
    const section = screen.getByRole('region', { name: 'About the Ford F-250' });
    expect(section).toHaveTextContent(/No specs on file for the Ford F-250 yet/);
    expect(screen.getByRole('link', { name: /^Photos on Wikimedia Commons/ })).toHaveAttribute(
      'href',
      expect.stringContaining('commons.wikimedia.org'),
    );
    expect(screen.getByRole('link', { name: /^Search the web/ })).toBeVisible();
    // No photo, no empty frame for one.
    expect(screen.queryByRole('img')).toBeNull();
  });
});
