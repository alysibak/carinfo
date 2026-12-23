import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ModelYearsToAvoid from './ModelYearsToAvoid';
import * as api from '../services/recordsApi';
import { HttpError } from '../services/http';
import type { ModelYearsToAvoid as Model } from '@carinfo/types/years-to-avoid.types';

vi.mock('../services/recordsApi', () => ({ getModelYearsToAvoid: vi.fn() }));

const RAV4: Model = {
  make: 'Toyota',
  name: 'RAV4',
  modelPath: '/models/toyota/rav4',
  page: '/years-to-avoid/toyota/rav4',
  typical: 315,
  weighed: 22,
  avoid: [
    {
      year: 2007,
      path: '/models/toyota/rav4/2007',
      complaints: 1004,
      times: 3.2,
      recalls: 9,
      parts: [
        ['STEERING', 271],
        ['POWER TRAIN', 84],
      ],
      firstOfGeneration: false,
      investigations: [{ id: 'PE24001', subject: 'Loss of steering assist' }],
    },
    {
      year: 2019,
      path: '/models/toyota/rav4/2019',
      complaints: 914,
      times: 2.9,
      parts: [],
      firstOfGeneration: true,
      investigations: [],
    },
  ],
  best: [{ year: 2022, path: '/models/toyota/rav4/2022', complaints: 179, recalls: 3 }],
  tooNew: [{ year: 2026, path: '/models/toyota/rav4/2026', complaints: 61 }],
  years: [
    { year: 2026, path: '/models/toyota/rav4/2026', complaints: 61, standing: 'too-new' },
    { year: 2022, path: '/models/toyota/rav4/2022', complaints: 179, standing: 'best' },
    { year: 2019, path: '/models/toyota/rav4/2019', complaints: 914, standing: 'avoid' },
    { year: 2010, path: '/models/toyota/rav4/2010', complaints: 300 },
    { year: 2007, path: '/models/toyota/rav4/2007', complaints: 1004, standing: 'avoid' },
  ],
  asOf: '2026-12-01',
};

const open = (path = '/years-to-avoid/toyota/rav4') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/years-to-avoid/:make/:model" element={<ModelYearsToAvoid />} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  vi.mocked(api.getModelYearsToAvoid).mockReset();
});

describe('A model’s years to avoid', () => {
  it('names the years to avoid, how bad each was, and what owners complained of', async () => {
    vi.mocked(api.getModelYearsToAvoid).mockResolvedValue(RAV4);
    open();
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Toyota RAV4 years to avoid' }),
    ).toBeInTheDocument();
    expect(api.getModelYearsToAvoid).toHaveBeenCalledWith('toyota', 'rav4', expect.anything());
    expect(
      screen.getByText(
        'Owners complained most about the 2007 and 2019 RAV4, against its other years.',
      ),
    ).toBeInTheDocument();

    const avoid = screen.getByRole('region', { name: 'Years to avoid' });
    expect(
      within(avoid).getByText('1,004 complaints · 3.2× a typical RAV4 year'),
    ).toBeInTheDocument();
    // Each part a way to the model's years ranked by it.
    expect(within(avoid).getByRole('link', { name: 'Steering' })).toHaveAttribute(
      'href',
      '/problems/steering?model=toyota/rav4',
    );
    expect(within(avoid).getByText(/Loss of steering assist/)).toBeInTheDocument();
    expect(within(avoid).getByText(/the first year of a new generation/)).toBeInTheDocument();
    expect(within(avoid).getByRole('link', { name: 'The 2007 RAV4’s records →' })).toHaveAttribute(
      'href',
      '/models/toyota/rav4/2007',
    );
  });

  it('lists the best years, the years too new, and every year against a typical one', async () => {
    vi.mocked(api.getModelYearsToAvoid).mockResolvedValue(RAV4);
    open();
    const best = await screen.findByRole('region', { name: 'Best years' });
    expect(within(best).getByRole('link', { name: /2022/ })).toHaveAttribute(
      'href',
      '/models/toyota/rav4/2022',
    );
    expect(screen.getByRole('region', { name: 'Too new to judge' })).toHaveTextContent(
      'complaints still coming in',
    );
    const chart = screen.getByRole('region', { name: 'Complaints by year' });
    expect(within(chart).getAllByRole('listitem')).toHaveLength(5);
    expect(
      within(chart).getByText('The line is a typical year: 315 complaints.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Every Toyota RAV4 year, compared' })).toHaveAttribute(
      'href',
      '/models/toyota/rav4',
    );
  });

  it('says from which year it weighs, where the model has older years', async () => {
    vi.mocked(api.getModelYearsToAvoid).mockResolvedValue({ ...RAV4, since: 2002 });
    const { unmount } = open();
    expect(
      await screen.findByText(
        'Owners complained most about the 2007 and 2019 RAV4, against its other years since 2002.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/against the model’s 21 other years since 2002\. Not adjusted for sales\./),
    ).toBeInTheDocument();
    unmount();

    vi.mocked(api.getModelYearsToAvoid).mockResolvedValue({ ...RAV4, since: 2002, avoid: [] });
    open();
    expect(
      await screen.findByText(
        'No Toyota RAV4 year since 2002 stands out: owners’ complaints are spread evenly over those years.',
      ),
    ).toBeInTheDocument();
  });

  it('says so when no year stands out, or when too few years are on record', async () => {
    vi.mocked(api.getModelYearsToAvoid).mockResolvedValue({ ...RAV4, avoid: [] });
    const { unmount } = open();
    expect(
      await screen.findByText(
        'No Toyota RAV4 year stands out: owners’ complaints are spread evenly over its years.',
      ),
    ).toBeInTheDocument();
    unmount();

    vi.mocked(api.getModelYearsToAvoid).mockResolvedValue({
      ...RAV4,
      weighed: 0,
      typical: 0,
      avoid: [],
      best: [],
      tooNew: [],
    });
    open();
    expect(
      await screen.findByText(
        'Too few years of Toyota RAV4 records on file to call a year to avoid.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Complaints by year' })).toBeNull();
  });

  it('holds the header’s room, unseen, while the records come', async () => {
    let answer: (model: Model) => void = () => {};
    vi.mocked(api.getModelYearsToAvoid).mockReturnValue(
      new Promise((resolve) => (answer = resolve)),
    );
    const { container } = open();
    // In the address's words until the records name the model.
    const room = container.querySelector('[aria-hidden].invisible');
    expect(room?.querySelector('h1')).toHaveTextContent('Toyota Rav4 years to avoid');
    expect(room?.querySelector('a')).toHaveAttribute('href', '/models/toyota/rav4');
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();

    answer(RAV4);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Toyota RAV4 years to avoid' }),
    ).toBeVisible();
    expect(container.querySelectorAll('h1')).toHaveLength(1);
  });

  it('says a model is not on file', async () => {
    vi.mocked(api.getModelYearsToAvoid).mockRejectedValue(new HttpError('No such model', 404));
    open('/years-to-avoid/toyota/flux');
    expect(await screen.findByText('No such model on CarInfo.')).toBeInTheDocument();
  });
});
