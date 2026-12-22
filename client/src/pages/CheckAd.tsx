import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getCarDashboard, getMakes, getModelLines, getModelYearOverview } from '../services/api';
import type { CarDashboard, ModelYearOverview } from '../types/car.types';
import ListingCheck from '../components/ListingCheck';
import { useRegionStore } from '../stores/regionStore';
import { recentEntry } from '../stores/recentStore';
import { usePageMeta } from '../utils/pageMeta';
import { modelFrom, readAd, type AdReading, type ModelLine } from '../utils/adText';
import { readPictureText, type ReaderStage } from '../utils/pictureText';
import { splitRecalls } from '@carinfo/shared/recall-scope';
import { t, tp } from '../i18n';

/** Where the service worker keeps a screenshot shared to the site from another app. */
export const SHARED_CACHE = 'carinfo-shared';
export const SHARED_PATH = '/shared-ad';

type Reading =
  | { step: 'idle' }
  | { step: 'reading'; image: string; stage: ReaderStage }
  | { step: 'read'; image: string; ad: AdReading }
  | { step: 'failed'; image?: string };

const field =
  'w-full min-h-[44px] bg-zinc-950 border border-zinc-700 focus:border-zinc-300 px-2 text-white focus:outline-hidden rounded-none';
const linkClass =
  'text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700 hover:decoration-zinc-400';

/** "/models/toyota/rav4" → ["toyota", "rav4"]. */
const slugs = (path: string) => path.split('/').slice(2, 4) as [string, string];

/** The model year the person settled on, with its versions, the chosen one's records and the ad's figures. */
function Verdict({ line, year, ad }: { line: ModelLine; year: number; ad: AdReading }) {
  const region = useRegionStore((s) => s.region);
  const ownKm = useRegionStore((s) => s.annualKm);
  const [overview, setOverview] = useState<ModelYearOverview | null | 'failed'>(null);
  const [versionId, setVersionId] = useState('');
  const [dashboard, setDashboard] = useState<CarDashboard | null>(null);
  const [make, model] = slugs(line.path);
  const versionField = useId();

  useEffect(() => {
    let live = true;
    setOverview(null);
    getModelYearOverview(make, model, year)
      .then((data) => {
        if (!live) return;
        setOverview(data);
        setVersionId(data.cars[0]?.id ?? '');
      })
      .catch(() => live && setOverview('failed'));
    return () => {
      live = false;
    };
  }, [make, model, year]);

  useEffect(() => {
    if (!versionId) return;
    let live = true;
    setDashboard(null);
    getCarDashboard(versionId, region, ownKm)
      .then((data) => live && setDashboard(data))
      .catch(() => live && setDashboard(null));
    return () => {
      live = false;
    };
  }, [versionId, region, ownKm]);

  if (overview === 'failed') {
    return (
      <p className="text-sm text-zinc-400">
        {t('No {year} {model} on file.', { year, model: line.name })}{' '}
        <Link to={line.path} className={linkClass}>
          {t('Its other years')}
        </Link>
      </p>
    );
  }
  if (!overview) return <div aria-hidden className="h-48 border-y border-zinc-800 animate-pulse" />;

  const name = `${year} ${overview.make} ${line.name}`;
  const car = overview.cars.find((entry) => entry.id === versionId);
  const standing =
    overview.yearStanding === 'best'
      ? t('One of the {model}’s best years by owners’ complaints.', { model: line.name })
      : overview.yearStanding === 'avoid'
        ? t(
            'A year to avoid: owners complained of it far more than of the {model}’s typical year.',
            {
              model: line.name,
            },
          )
        : overview.yearStanding === 'too-new'
          ? t('Too new to judge by owners’ complaints.')
          : t('An ordinary year for the {model} by owners’ complaints.', { model: line.name });
  const recalls =
    dashboard && car
      ? splitRecalls(dashboard.recalls ?? [], {
          fuelType: car.engine.fuelType,
          mildHybrid: car.engine.mildHybrid,
        }).applies.length
      : null;

  return (
    <section aria-labelledby="ad-verdict" className="border-t border-zinc-800 pt-6">
      <h2 id="ad-verdict" className="block-title">
        {name}
      </h2>
      <p
        className={`mt-2 text-[15px] leading-relaxed ${
          overview.yearStanding === 'avoid'
            ? 'text-amber-200'
            : overview.yearStanding === 'best'
              ? 'text-accent'
              : 'text-zinc-200'
        }`}
      >
        {standing}{' '}
        <Link to={`/years-to-avoid/${make}/${model}`} className={linkClass}>
          {t('Every year of the {model}', { model: line.name })}
        </Link>
      </p>

      {overview.cars.length > 1 && (
        <div className="mt-4 max-w-md">
          <label htmlFor={versionField} className="block text-[13px] text-zinc-300 mb-1">
            {t('Which version? The ad may say.')}
          </label>
          <select
            id={versionField}
            value={versionId}
            onChange={(e) => setVersionId(e.target.value)}
            className={field}
          >
            {overview.cars.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {recentEntry(entry).detail ?? recentEntry(entry).title}
              </option>
            ))}
          </select>
        </div>
      )}

      {car && dashboard ? (
        <>
          <ListingCheck
            key={car.id}
            car={car}
            dashboard={dashboard}
            initialPrice={ad.price}
            initialKm={ad.km}
          />
          <p className="mt-4 text-sm text-zinc-300">
            {recalls
              ? tp(
                  recalls,
                  '{count} recall in Canada on file for the model year: ask whether it was done.',
                  '{count} recalls in Canada on file for the model year: ask whether they were done.',
                  { count: recalls },
                )
              : t('No recalls in Canada on file for the model year.')}{' '}
            <Link to={`/car/${encodeURIComponent(car.id)}`} className={linkClass}>
              {t('This car’s full record')}
            </Link>
          </p>
        </>
      ) : (
        <div aria-hidden className="mt-4 h-32 border-y border-zinc-800 animate-pulse" />
      )}
    </section>
  );
}

/**
 * Check an ad from a screenshot of it: the picture is read on the device,
 * what it says (year, make, model, price, kilometres, VIN) is put in fields to
 * correct, then the model year's place among its years, the price against our
 * estimated value and the kilometres against the usual for its age. A
 * screenshot shared from another app (Android) arrives through the service
 * worker, which keeps it for this page.
 */
export default function CheckAd() {
  usePageMeta(
    t('Check an ad'),
    t(
      'Choose a screenshot of a car ad: CarInfo reads its year, model, price and kilometres on your device and checks them against the records.',
    ),
  );
  const [params, setParams] = useSearchParams();
  const [reading, setReading] = useState<Reading>({ step: 'idle' });
  const [makes, setMakes] = useState<string[]>([]);
  const [year, setYear] = useState<number | ''>('');
  const [make, setMake] = useState('');
  const [lines, setLines] = useState<ModelLine[]>([]);
  const [linePath, setLinePath] = useState('');
  // Each screenshot read guesses its model afresh, the make the same or not.
  const [guess, setGuess] = useState(0);
  const ids = useId();
  const latest = new Date().getFullYear() + 1;

  useEffect(() => {
    getMakes()
      .then(setMakes)
      .catch(() => setMakes([]));
  }, []);

  const read = useCallback(
    async (file: Blob) => {
      const image = URL.createObjectURL(file);
      setReading({ step: 'reading', image, stage: 'starting' });
      try {
        const [text, known] = await Promise.all([
          readPictureText(file, (stage) =>
            setReading((was) => (was.step === 'reading' ? { ...was, stage } : was)),
          ),
          makes.length ? Promise.resolve(makes) : getMakes(),
        ]);
        const ad = readAd(text, known);
        setReading({ step: 'read', image, ad });
        setYear(ad.year ?? '');
        setMake(ad.make ?? '');
        setLinePath('');
        setGuess((n) => n + 1);
      } catch {
        setReading({ step: 'failed', image });
      }
    },
    [makes],
  );

  // The make's models, and the one the ad names.
  useEffect(() => {
    if (!make) {
      setLines([]);
      return;
    }
    let live = true;
    getModelLines(make)
      .then((list) => {
        if (!live) return;
        setLines(list);
        if (reading.step === 'read') {
          const named = modelFrom(reading.ad.afterMake, list, year || undefined);
          setLinePath((was) => was || named?.path || '');
        }
      })
      .catch(() => live && setLines([]));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the model is guessed once per make and screenshot
  }, [make, guess]);

  // A screenshot shared from another app, kept by the service worker.
  useEffect(() => {
    if (params.get('shared') !== '1' || !('caches' in window)) return;
    void (async () => {
      const cache = await caches.open(SHARED_CACHE);
      const shared = await cache.match(SHARED_PATH);
      await cache.delete(SHARED_PATH);
      setParams({}, { replace: true });
      if (shared) await read(await shared.blob());
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arriving with a shared picture
  }, []);

  // A screenshot pasted on a computer.
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const file = [...(event.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'));
      if (file) void read(file);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [read]);

  const choices = useMemo(
    () => lines.filter((line) => !year || (line.first <= year && line.last >= year)),
    [lines, year],
  );
  const line = choices.find((entry) => entry.path === linePath);
  const ad = reading.step === 'read' ? reading.ad : null;

  return (
    <div className="page-wrap section-y">
      <p className="text-xs text-zinc-400 mb-3">{t('Tools')}</p>
      <h1 className="page-title mb-3">{t('Check an ad')}</h1>
      <p className="text-sm text-zinc-300 leading-relaxed max-w-2xl">
        {t(
          'Take a screenshot of a car ad on Marketplace, Kijiji or AutoTrader and choose it here. CarInfo reads its year, model, price and kilometres, then sets them against the records.',
        )}
      </p>
      <p className="mt-1 text-xs text-zinc-500 max-w-2xl">
        {t('The screenshot is read on this device and never uploaded.')}
      </p>

      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const file = [...e.dataTransfer.files].find((f) => f.type.startsWith('image/'));
          if (file) void read(file);
        }}
        className="mt-6 max-w-2xl flex flex-col sm:flex-row sm:items-center gap-3"
      >
        <label className="btn-primary cursor-pointer focus-within:ring-2 focus-within:ring-accent/60">
          {reading.step === 'idle' ? t('Choose a screenshot') : t('Choose another')}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void read(file);
            }}
          />
        </label>
        <p className="hidden sm:block text-xs text-zinc-500">
          {t('Or paste one, or drop it here.')}
        </p>
      </div>

      <div className="mt-8 max-w-3xl">
        {reading.step === 'reading' ? (
          <div className="flex gap-4 items-start">
            <img src={reading.image} alt="" className="w-20 border border-zinc-800" />
            <p role="status" className="text-sm text-zinc-300">
              {reading.stage === 'starting'
                ? t('Getting the reader ready: about 7 MB the first time, kept after.')
                : t('Reading the screenshot…')}
            </p>
          </div>
        ) : reading.step === 'failed' ? (
          <p role="alert" className="text-sm text-amber-300">
            {t(
              'That picture could not be read. Try another screenshot, or look the car up by name.',
            )}{' '}
            <Link to="/search" className={linkClass}>
              {t('Search')}
            </Link>
          </p>
        ) : reading.step === 'read' ? (
          <div className="space-y-6">
            <div className="grid grid-cols-[5rem_minmax(0,1fr)] sm:grid-cols-[7rem_minmax(0,1fr)] gap-4 items-start">
              <img src={reading.image} alt="" className="w-full border border-zinc-800" />
              <div>
                <p className="text-sm text-zinc-300">
                  {ad?.make || ad?.year
                    ? t('What the ad says, as read. Correct anything read wrong.')
                    : t('No car could be read in it. Choose it below.')}
                </p>
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor={`${ids}-year`} className="block text-[13px] text-zinc-400 mb-1">
                      {t('Year')}
                    </label>
                    <select
                      id={`${ids}-year`}
                      value={year}
                      onChange={(e) => setYear(e.target.value ? Number(e.target.value) : '')}
                      className={field}
                    >
                      <option value="">{t('Choose a year')}</option>
                      {Array.from({ length: latest - 1980 }, (_, i) => latest - i).map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor={`${ids}-make`} className="block text-[13px] text-zinc-400 mb-1">
                      {t('Make')}
                    </label>
                    <select
                      id={`${ids}-make`}
                      value={make}
                      onChange={(e) => {
                        setMake(e.target.value);
                        setLinePath('');
                      }}
                      className={field}
                    >
                      <option value="">{t('Choose a make')}</option>
                      {makes.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor={`${ids}-model`}
                      className="block text-[13px] text-zinc-400 mb-1"
                    >
                      {t('Model')}
                    </label>
                    <select
                      id={`${ids}-model`}
                      value={line ? line.path : ''}
                      onChange={(e) => setLinePath(e.target.value)}
                      disabled={!choices.length}
                      className={`${field} disabled:text-zinc-600`}
                    >
                      <option value="">{t('Choose a model')}</option>
                      {choices.map((entry) => (
                        <option key={entry.path} value={entry.path}>
                          {entry.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                {ad?.vin && (
                  <p className="mt-3 text-sm text-zinc-300">
                    {t('A VIN in the ad:')}{' '}
                    <span className="font-mono tracking-[0.06em] text-white">{ad.vin}</span>{' '}
                    <Link to={`/vin?vin=${ad.vin}`} className={linkClass}>
                      {t('Look it up')}
                    </Link>
                  </p>
                )}
              </div>
            </div>
            {line && year && ad ? (
              <Verdict key={`${line.path}|${year}`} line={line} year={year} ad={ad} />
            ) : null}
          </div>
        ) : (
          <ol className="max-w-2xl grid gap-px bg-zinc-900 border border-zinc-900 sm:grid-cols-3">
            {[
              t('Screenshot the ad, its title and price in view.'),
              t('Choose the screenshot here, or share it to CarInfo.'),
              t('Check the year, model, price and kilometres read from it.'),
            ].map((step, index) => (
              <li key={step} className="bg-black p-4">
                <p className="text-xs text-zinc-500 tabular-nums">{index + 1}</p>
                <p className="mt-2 text-sm text-zinc-200 leading-snug">{step}</p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
