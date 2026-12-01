import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import * as api from '../services/api';
import type { VehicleIndex, VehicleKindSummary } from '../types/vehicle.types';
import { PageHeader } from '../components/PageHeader';
import VehicleSearch from '../components/VehicleSearch';
import VehicleSources from '../components/VehicleSources';
import RecentRecalls from '../components/RecentRecalls';
import WatchedVehicles from '../components/WatchedVehicles';
import { KIND_COPY, KIND_GROUPS } from '../utils/vehicleKinds';
import { usePageMeta } from '../utils/pageMeta';
import { fmtNumber } from '../i18n/format';
import { t, tp } from '../i18n';

function KindTile({ summary }: { summary: VehicleKindSummary }) {
  const copy = KIND_COPY[summary.kind];
  return (
    <li>
      <Link
        to={`/${summary.kind}`}
        className="choice-tile h-full flex-col! items-start! justify-start! gap-1 py-4"
      >
        <span className="text-[17px] font-semibold text-white">{t(copy.title)}</span>
        <span className="text-[13px] text-zinc-400 leading-snug">{t(copy.blurb)}</span>
        <span className="mt-auto pt-2 text-xs text-zinc-300 tabular-nums">
          {tp(summary.models, '{count} model', '{count} models', {
            count: fmtNumber(summary.models),
          })}
          {' · '}
          <span className="text-amber-300">
            {tp(summary.recalls, '{count} recall', '{count} recalls', {
              count: fmtNumber(summary.recalls),
            })}
          </span>
        </span>
        <span className="text-xs text-zinc-500 truncate max-w-full">
          {summary.topMakes
            .slice(0, 4)
            .map((make) => make.name)
            .join(', ')}
        </span>
      </Link>
    </li>
  );
}

/**
 * Everything past the cars: motorcycles, motorhomes, trailers, off-road
 * vehicles, snowmobiles, heavy-duty pickups, trucks, buses, and the child
 * seats and tires a family buys. One search for any of them, then each kind.
 */
export default function Vehicles() {
  const [index, setIndex] = useState<VehicleIndex | null>(null);
  const [failed, setFailed] = useState(false);
  usePageMeta(
    t('Motorcycles, RVs, trailers and more'),
    t(
      'Recalls in Canada and owner complaints for motorcycles, motorhomes, trailers, off-road vehicles, snowmobiles, heavy-duty pickups, trucks, buses, child car seats and tires.',
    ),
  );

  useEffect(() => {
    api
      .getVehicleIndex()
      .then(setIndex)
      .catch(() => setFailed(true));
  }, []);

  const byKind = new Map(index?.kinds.map((kind) => [kind.kind, kind]));
  const models = index?.kinds.reduce((n, kind) => n + kind.models, 0) ?? 0;

  return (
    <div className="bg-black text-white pb-12">
      <div className="page-wrap pt-8 sm:pt-10">
        <PageHeader
          title={t('Motorcycles, RVs, trailers and more')}
          subtitle={
            index
              ? t(
                  'Recalls in Canada for {count} models past the cars, and the complaints owners filed: look up the one you have, or the one you are thinking of buying.',
                  { count: fmtNumber(models) },
                )
              : t(
                  'Recalls in Canada past the cars, and the complaints owners filed: look up the one you have, or the one you are thinking of buying.',
                )
          }
        />
        <div className="mt-6 max-w-xl">
          <VehicleSearch
            label={t('Search a make or model')}
            placeholder={t('e.g. Street Glide, Jay Flight, F-250')}
          />
        </div>

        <WatchedVehicles className="mt-10" />

        {failed && (
          <p role="alert" className="mt-6 text-sm text-red-300">
            {t('Could not load this page. Check your connection and try again.')}
          </p>
        )}
        {!index && !failed && (
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2" aria-hidden>
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="h-[150px] border border-zinc-900 bg-zinc-950 animate-pulse" />
            ))}
          </div>
        )}

        {index &&
          KIND_GROUPS.map((group) => {
            const kinds = group.kinds.flatMap((kind) => {
              const summary = byKind.get(kind);
              return summary ? [summary] : [];
            });
            if (!kinds.length) return null;
            const id = `kinds-${group.kinds[0]}`;
            return (
              <section key={group.title} className="mt-10" aria-labelledby={id}>
                <h2 id={id} className="eyebrow mb-3">
                  {t(group.title)}
                </h2>
                <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  {kinds.map((summary) => (
                    <KindTile key={summary.kind} summary={summary} />
                  ))}
                </ul>
              </section>
            );
          })}

        {index?.latest && <RecentRecalls recalls={index.latest} showKind className="mt-12" />}

        <p className="mt-10 text-sm text-zinc-400 max-w-2xl">
          {t('Looking for a car, SUV, minivan or light pickup?')}{' '}
          <Link
            to="/makes"
            className="text-zinc-200 underline underline-offset-4 decoration-zinc-700 hover:text-white"
          >
            {t('Every car make, A to Z')}
          </Link>
        </p>
        {index && <VehicleSources newest={index.newest} className="mt-8" />}
      </div>
    </div>
  );
}
