import { Link, useParams, useSearchParams } from 'react-router-dom';
import { makePath } from '@carinfo/shared/make-path';
import { useEffect, useMemo, useState } from 'react';
import * as api from '../services/api';
import { isHttpError } from '../services/http';
import type { CarSpecs, ModelYearOverview } from '../types/car.types';
import { ErrorState } from '../components/ui';
import ModelPageSkeleton from '../components/ModelPageSkeleton';
import PageShell, { PageBody } from '../components/PageShell';
import CarCard from '../components/CarCard';
import { modelYearFacts } from '../utils/modelYearFacts';
import { usePageMeta } from '../utils/pageMeta';
import { differentiateCars } from '../utils/differentiateCars';
import { modelYearKey, takePrefetched } from '../utils/prefetch';
import { t, tp } from '../i18n';
import { fmtNumber } from '../i18n/format';
import { PartLink } from '../components/YearVerdict';
import { newPartNote, yearChangeLines } from '../utils/yearChanges';
import Breadcrumbs from '../components/Breadcrumbs';
import VersionChooser from '../components/VersionChooser';
import { CHOICE_IDS, matchVersions, type Picks } from '../utils/versionChoice';
import { displayVehicleTitle, formatTransmissionLabel } from '../utils/trimLabel';
import { cardSubtitle } from '../utils/cardSubtitle';
import { efficiencyOf } from '../utils/efficiency';

/** Whether the year's automatics come with different numbers of gears. */
function automaticsDiffer(cars: CarSpecs[]): boolean {
  const gearboxes = new Set(
    cars.flatMap((car) =>
      car.transmission?.type && !['manual', 'cvt'].includes(car.transmission.type)
        ? [formatTransmissionLabel(car.transmission)]
        : [],
    ),
  );
  return gearboxes.size > 1;
}

/**
 * City and highway use for the versions whose cards would otherwise read the
 * same: EPA lists a 2024 Silverado's 5.3 three times under one name and one
 * combined figure, at 20, 21 and 22 mpg on the highway.
 */
function cityHighwayWhereAlike(cars: CarSpecs[], withGearbox: boolean): Map<string, string> {
  const byCard = new Map<string, CarSpecs[]>();
  for (const car of cars) {
    const card = [
      displayVehicleTitle(car),
      cardSubtitle(car, { withEngine: true, withGearbox }),
      efficiencyOf(car)?.text,
      car.epa?.rangeMiles,
      car.engine.horsepower,
      car.safetyRating?.overall,
    ].join('|');
    byCard.set(card, [...(byCard.get(card) ?? []), car]);
  }
  const line = (car: CarSpecs) => {
    const city = efficiencyOf(car, 'city');
    const highway = efficiencyOf(car, 'highway');
    return city && highway
      ? `${t('City')} ${city.value.toFixed(1)} · ${t('Highway')} ${highway.text}`
      : null;
  };
  const lines = new Map<string, string>();
  for (const alike of byCard.values()) {
    if (alike.length < 2 || new Set(alike.map(line)).size < 2) continue;
    for (const car of alike) {
      const text = line(car);
      if (text) lines.set(car.id, text);
    }
  }
  return lines;
}

type Status = 'loading' | 'ready' | 'missing' | 'error';

/**
 * One model year of a family with several configurations: "/models/honda/civic/2024".
 * Years with a single configuration stay on the car dossier.
 */
/**
 * Where the year stands in its model's "Which year to buy", as the model page
 * lists it, with the way there: one of its best bets, one to watch out for
 * and why, or too new to judge.
 */
function YearStandingLine({ overview }: { overview: ModelYearOverview }) {
  const standing = overview.yearStanding;
  if (!standing || standing === 'even') return null;
  const { complaints, complaintPart: part } = overview.summary;
  // Its engine or gearbox new that year, where owners complained of it most.
  const newPart = newPartNote(overview.summary);
  const count = tp(complaints ?? 0, '{count} complaint', '{count} complaints', {
    count: fmtNumber(complaints ?? 0),
  });
  const line =
    standing === 'avoid'
      ? {
          word: t('A year to watch out for'),
          note: part ? (
            <>
              {count} · <PartLink part={part} modelPath={overview.modelPath} />
              {newPart ? ` · ${newPart}` : null}
            </>
          ) : (
            count
          ),
          tone: 'text-amber-300',
          mark: 'bg-amber-300',
        }
      : standing === 'best'
        ? { word: t('One of its best bets'), note: count, tone: 'text-accent', mark: 'bg-accent' }
        : {
            word: t('Too new to judge'),
            note: t('complaints still coming in'),
            tone: 'text-zinc-300',
            mark: 'bg-zinc-500',
          };
  return (
    <p className="-mt-3 mb-6 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
      <span className={`inline-flex items-center gap-2 font-semibold ${line.tone}`}>
        <span aria-hidden className={`w-2 h-2 shrink-0 ${line.mark}`} />
        {line.word}
      </span>
      <span className="text-zinc-400">{line.note}</span>
      <Link
        to={`${overview.modelPath}#which-year`}
        className="text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700"
      >
        {t('Which year to buy')}
      </Link>
    </p>
  );
}

/** What changed from the model year before: "New for 2015: CVT (was 5-speed automatic)". */
function YearChangesLine({ overview }: { overview: ModelYearOverview }) {
  const lines = yearChangeLines(overview.summary);
  if (!lines.length) return null;
  return (
    <p className="-mt-3 mb-6 max-w-2xl text-sm text-zinc-400 leading-relaxed">
      <span className="font-semibold text-zinc-200">
        {t('New for {year}:', { year: overview.year })}
      </span>{' '}
      {lines.join(' · ')}
    </p>
  );
}

export default function ModelYearPage() {
  const {
    make = '',
    model = '',
    year: yearParam = '',
  } = useParams<{
    make: string;
    model: string;
    year: string;
  }>();
  const year = parseInt(yearParam, 10);
  const [overview, setOverview] = useState<ModelYearOverview | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    if (!Number.isFinite(year)) {
      setStatus('missing');
      return;
    }
    (
      takePrefetched<ModelYearOverview>(modelYearKey(make, model, year)) ??
      api.getModelYearOverview(make, model, year, { signal: controller.signal })
    )
      .then((found) => {
        if (controller.signal.aborted) return;
        setOverview(found);
        setStatus('ready');
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setStatus(isHttpError(err) && err.status === 404 ? 'missing' : 'error');
      });
    return () => controller.abort();
  }, [make, model, year, attempt]);

  const diff = useMemo(() => (overview ? differentiateCars(overview.cars) : null), [overview]);
  const gearsDiffer = useMemo(
    () => (overview ? automaticsDiffer(overview.cars) : false),
    [overview],
  );
  const cityHighway = useMemo(
    () => (overview ? cityHighwayWhereAlike(overview.cars, gearsDiffer) : null),
    [overview, gearsDiffer],
  );

  // The versions picked down to, kept in the address so Back and a shared link keep them.
  const [params, setParams] = useSearchParams();
  const picks = useMemo<Picks>(
    () =>
      Object.fromEntries(
        CHOICE_IDS.flatMap((id) => (params.get(id) ? [[id, params.get(id)!]] : [])),
      ),
    [params],
  );
  const shown = useMemo(
    () => (overview ? matchVersions(overview.cars, picks) : []),
    [overview, picks],
  );
  const pick = (next: Picks) => {
    const out = new URLSearchParams();
    for (const id of CHOICE_IDS) if (next[id]) out.set(id, next[id]!);
    setParams(out, { replace: true });
  };

  const name = overview ? `${overview.year} ${overview.make} ${overview.name}` : t('Model year');
  usePageMeta(
    name,
    overview
      ? t(
          '{count} configurations of the {year} {make} {model}: fuel use, power, crash ratings and estimated value side by side.',
          {
            count: overview.summary.configurations,
            year: overview.year,
            make: overview.make,
            model: overview.name,
          },
        )
      : undefined,
  );

  if (status === 'loading') return <ModelPageSkeleton />;
  if (status === 'missing') {
    return (
      <ErrorState
        title={t('Model year not found')}
        message={t(
          'No page for that year of this model. It may have only one configuration on file, or go by another name.',
        )}
        backTo={`/models/${encodeURIComponent(make)}/${encodeURIComponent(model)}`}
        backLabel={t('Back to the model')}
      />
    );
  }
  if (status === 'error' || !overview) {
    return (
      <ErrorState
        title={t('Model year unavailable')}
        message={t('Could not load this model year. Check your connection and try again.')}
        onRetry={() => setAttempt((n) => n + 1)}
        backTo="/search"
        backLabel={t('Search cars')}
      />
    );
  }

  const facts = modelYearFacts(overview.summary, { versions: false });

  return (
    <PageShell>
      <PageBody>
        <Breadcrumbs
          items={[
            { label: overview.make, to: makePath(overview.make) },
            { label: overview.name, to: overview.modelPath },
            { label: String(overview.year) },
          ]}
        />
        <h1 className="page-title mt-4 mb-2">{name}</h1>
        <p className="text-sm text-zinc-400 mb-6 max-w-2xl leading-relaxed">
          {tp(
            overview.summary.configurations,
            '{count} version on file',
            '{count} versions on file',
          )}
          {facts.length ? ` · ${facts.join(' · ')}` : ''}.
        </p>
        <YearStandingLine overview={overview} />
        <YearChangesLine overview={overview} />

        {diff && diff.axes.length > 0 && (
          <div className="mb-6 pb-5 border-b border-zinc-800">
            <p className="text-xs text-zinc-500 mb-2">{t('How the versions differ')}</p>
            <ul className="space-y-2">
              {diff.axes.map((axis) => (
                <li key={axis} className="text-base text-zinc-200 leading-snug">
                  {axis}
                </li>
              ))}
            </ul>
          </div>
        )}

        {overview.cars.length >= 4 && (
          <section aria-labelledby="choose-version" className="mb-6 pb-6 border-b border-zinc-800">
            <h2 id="choose-version" className="text-base font-semibold text-white mb-3">
              {t('Find your version')}
            </h2>
            <VersionChooser
              cars={overview.cars}
              picks={picks}
              onChange={pick}
              shown={shown.length}
            />
          </section>
        )}

        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {shown.map((car) => (
            <li key={car.id}>
              <CarCard
                car={car}
                withEngine
                withGearbox={gearsDiffer}
                notes={
                  diff?.byCarId[car.id]?.edge || cityHighway?.has(car.id) ? (
                    <>
                      {diff?.byCarId[car.id]?.edge && (
                        <p className="text-sm text-zinc-200 leading-snug">
                          {diff.byCarId[car.id].edge}
                        </p>
                      )}
                      {cityHighway?.has(car.id) && (
                        <p className="text-sm text-zinc-300 leading-snug tabular-nums">
                          {cityHighway.get(car.id)}
                        </p>
                      )}
                    </>
                  ) : undefined
                }
              />
            </li>
          ))}
        </ul>

        <p className="mt-8 text-sm text-zinc-500">
          <Link
            to={overview.modelPath}
            className="tap-target underline underline-offset-4 decoration-zinc-700 hover:text-white hover:decoration-zinc-400"
          >
            {t('Every year of the {make} {model}', {
              make: overview.make,
              model: overview.name,
            })}
          </Link>
        </p>
      </PageBody>
    </PageShell>
  );
}
