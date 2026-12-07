import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getCarDashboard } from '../services/api';
import type { CarDashboard } from '../types/car.types';
import { useMyCarStore } from '../stores/myCarStore';
import { recentEntry } from '../stores/recentStore';
import { useGarageStore } from '../stores/garageStore';
import { useRegionStore } from '../stores/regionStore';
import { carVsMine, type Ahead } from '../utils/carVsMine';
import { t } from '../i18n';

/** The visitor's car's page data, fetched once a visit for every page that sets against it. */
const fetched = new Map<string, Promise<CarDashboard>>();
function mineFor(id: string, region: string, km: number | null): Promise<CarDashboard> {
  const key = `${id}|${region}|${km ?? ''}`;
  let pending = fetched.get(key);
  if (!pending) {
    pending = getCarDashboard(id, region, km);
    // A failed fetch is tried again on the next page, not remembered.
    pending.catch(() => fetched.delete(key));
    fetched.set(key, pending);
  }
  return pending;
}

const AHEAD: Record<NonNullable<Ahead>, string> = {
  this: 'text-accent',
  yours: 'text-amber-200',
  same: 'text-zinc-300',
};

const linkClass =
  'text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700 hover:decoration-zinc-400';

/**
 * This car against the one the visitor drives: once they say which that is
 * (this one, or one from their garage), every car page sets itself against
 * it, figure by figure. The choice stays on this device.
 */
export default function YourCarVsThis({ dashboard }: { dashboard: CarDashboard }) {
  const car = dashboard.car;
  const mine = useMyCarStore((s) => s.car);
  const setMine = useMyCarStore((s) => s.set);
  const clearMine = useMyCarStore((s) => s.clear);
  const garage = useGarageStore((s) => s.cars);
  const region = useRegionStore((s) => s.region);
  const ownKm = useRegionStore((s) => s.annualKm);
  const [theirs, setTheirs] = useState<{ id: string; data: CarDashboard } | null>(null);
  const [failed, setFailed] = useState(false);
  const other = mine && mine.id !== car.id ? mine : null;

  useEffect(() => {
    if (!other) return;
    let live = true;
    setFailed(false);
    mineFor(other.id, region, ownKm ?? null)
      .then((data) => live && setTheirs({ id: other.id, data }))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [other, region, ownKm]);

  const fromGarage = garage.filter((saved) => saved.id !== car.id);
  const rows = other && theirs?.id === other.id ? carVsMine(dashboard, theirs.data) : null;

  return (
    <section aria-labelledby="vs-your-car" className="border-b border-zinc-900">
      <div className="page-wrap-wide section-y-tight">
        <div className="max-w-3xl flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id="vs-your-car" className="block-title">
            {other ? t('Against your {name}', { name: other.title }) : t('Your car vs this one')}
          </h2>
          {mine && (
            <button
              type="button"
              onClick={clearMine}
              className="min-h-[40px] text-[13px] text-zinc-400 hover:text-white underline underline-offset-4 decoration-zinc-700"
            >
              {mine.id === car.id ? t('Not my car') : t('Change my car')}
            </button>
          )}
        </div>

        {!mine ? (
          <div className="mt-2 max-w-2xl">
            <p className="text-sm text-zinc-400 leading-relaxed">
              {t(
                'Say what you drive now, and every car page sets itself against it: fuel use, a year’s running costs, crash rating, power and value. Kept on this device.',
              )}
            </p>
            <div className="mt-3 flex flex-col sm:flex-row sm:items-center gap-3">
              <button
                type="button"
                onClick={() => setMine(recentEntry(car))}
                className="btn-secondary"
              >
                {t('This is my car')}
              </button>
              {fromGarage.length > 0 && (
                <label className="inline-flex items-center gap-2 text-sm text-zinc-400">
                  {t('Or from your garage')}
                  <select
                    value=""
                    onChange={(e) => {
                      const saved = fromGarage.find((entry) => entry.id === e.target.value);
                      if (saved) setMine(recentEntry(saved));
                    }}
                    className="min-h-[40px] max-w-[14rem] bg-zinc-950 border border-zinc-700 px-2 text-white"
                  >
                    <option value="">{t('Choose a car')}</option>
                    {fromGarage.map((saved) => (
                      <option key={saved.id} value={saved.id}>
                        {recentEntry(saved).title}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            <p className="mt-3 text-xs text-zinc-500">
              {t('Not this one?')}{' '}
              <Link to="/home" className={linkClass}>
                {t('Find your car')}
              </Link>{' '}
              {t('and say so on its page.')}
            </p>
          </div>
        ) : !other ? (
          <p className="mt-2 text-sm text-zinc-400 leading-relaxed max-w-2xl">
            {t('This is your car. Every other car’s page now sets itself against it.')}
          </p>
        ) : failed ? (
          <p className="mt-2 text-sm text-amber-300">
            {t('Could not load your car’s figures. Try again later.')}
          </p>
        ) : !rows ? (
          <div aria-hidden className="mt-3 h-40 max-w-3xl border-y border-zinc-800 animate-pulse" />
        ) : rows.length === 0 ? (
          <p className="mt-2 text-sm text-zinc-400">
            {t('Your car and this one have no figures on file to set side by side.')}
          </p>
        ) : (
          <>
            <ul className="mt-3 max-w-3xl border-b border-zinc-800">
              {rows.map((row) => (
                <li
                  key={row.key}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 py-3 border-t border-zinc-800"
                >
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold text-white">{row.label}</p>
                    <p className="mt-0.5 text-[13px] tabular-nums text-zinc-400">
                      {t('This one {here} · yours {yours}', { here: row.here, yours: row.yours })}
                    </p>
                  </div>
                  {row.difference && (
                    <p
                      className={`text-sm font-semibold tabular-nums text-right ${
                        row.ahead ? AHEAD[row.ahead] : 'text-zinc-200'
                      }`}
                    >
                      {row.difference}
                    </p>
                  )}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-zinc-500 leading-relaxed max-w-3xl">
              {t(
                'Each figure is this car’s against yours. Costs at your yearly distance and region; values are our estimates for average examples, not offers. Recalls and complaints are not set side by side: they follow how many of each model were sold.',
              )}{' '}
              <Link to={`/car/${encodeURIComponent(other.id)}`} className={linkClass}>
                {t('Your car’s page')}
              </Link>
            </p>
          </>
        )}
      </div>
    </section>
  );
}
