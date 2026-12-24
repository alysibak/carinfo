import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import * as api from '../services/api';
import type { VehicleIndex, VehicleKindSummary } from '../types/vehicle.types';
import { PageHeader } from '../components/PageHeader';
import VehicleSearch from '../components/VehicleSearch';
import VehicleSources from '../components/VehicleSources';
import RecentRecalls from '../components/RecentRecalls';
import WatchedVehicles from '../components/WatchedVehicles';
import { KIND_COPY } from '../utils/vehicleKinds';
import { CANADA_RECALLS, inPageLanguage } from '../config/officialLinks';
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
 * Past the cars: the heavy-duty pickups and vans EPA does not rate, and the
 * child seats and tires a family buys. One search for any of them, then each
 * kind. Every other kind of vehicle is the Government of Canada's recall
 * search's.
 */
export default function Vehicles() {
  const [index, setIndex] = useState<VehicleIndex | null>(null);
  const [failed, setFailed] = useState(false);
  usePageMeta(
    t('Recall check: heavy-duty pickups, car seats and tires'),
    t(
      'Recalls in Canada and owner complaints for heavy-duty pickups and vans, child car seats and tires.',
    ),
  );

  useEffect(() => {
    api
      .getVehicleIndex()
      .then(setIndex)
      .catch(() => setFailed(true));
  }, []);

  const models = index?.kinds.reduce((n, kind) => n + kind.models, 0) ?? 0;

  return (
    <div className="bg-black text-white pb-12">
      <div className="page-wrap pt-8 sm:pt-10">
        <PageHeader
          title={t('Recall check')}
          subtitle={
            index
              ? t(
                  'Heavy-duty pickups and vans, child car seats and tires, {count} models: their recalls in Canada, what owners report, and an alert when a new recall comes.',
                  { count: fmtNumber(models) },
                )
              : t(
                  'Heavy-duty pickups and vans, child car seats and tires: their recalls in Canada, what owners report, and an alert when a new recall comes.',
                )
          }
        />
        <div className="mt-6 max-w-xl">
          <VehicleSearch
            label={t('Search a make or model')}
            placeholder={t('e.g. F-250, SnugRide, CrossClimate')}
          />
        </div>

        <WatchedVehicles className="mt-10" />

        {failed && (
          <p role="alert" className="mt-6 text-sm text-red-300">
            {t('Could not load this page. Check your connection and try again.')}
          </p>
        )}
        {!index && !failed && (
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-2" aria-hidden>
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="h-[150px] border border-zinc-900 bg-zinc-950 animate-pulse" />
            ))}
          </div>
        )}

        {index && (
          <ul className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-2">
            {index.kinds.map((summary) => (
              <KindTile key={summary.kind} summary={summary} />
            ))}
          </ul>
        )}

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
        <p className="mt-2 text-sm text-zinc-400 max-w-2xl">
          {t('A motorcycle, RV, trailer or other vehicle?')}{' '}
          <a
            href={inPageLanguage(CANADA_RECALLS)}
            target="_blank"
            rel="noreferrer"
            className="text-zinc-200 underline underline-offset-4 decoration-zinc-700 hover:text-white"
          >
            {t('Search recalls in Canada')}
          </a>
        </p>
        {index && <VehicleSources newest={index.newest} className="mt-8" />}
      </div>
    </div>
  );
}
