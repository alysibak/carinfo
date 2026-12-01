import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import * as api from '../services/api';
import type { VehicleSearchResult } from '../types/vehicle.types';
import { KIND_COPY, modelName, yearSpan } from '../utils/vehicleKinds';
import { fmtNumber } from '../i18n/format';
import { t, tp } from '../i18n';

/**
 * A search for a car that names something else — a motorcycle, a trailer, an
 * F-250 — leads to its page. Where no car matched, the closest of everything
 * past the cars is listed; under a car search's results, only a name the
 * query gives whole ("street glide", "jayco").
 */
export default function NotACar({ query, empty }: { query: string; empty: boolean }) {
  const [found, setFound] = useState<{ query: string; results: VehicleSearchResult[] } | null>(
    null,
  );

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    let active = true;
    api
      .searchVehicles(q, { limit: 4 })
      .then((results) => {
        if (active) setFound({ query: q, results });
      })
      .catch(() => {
        // Nothing past the cars to offer is no loss to a car search.
      });
    return () => {
      active = false;
    };
  }, [query]);

  if (!found || found.query !== query.trim()) return null;
  const results = empty ? found.results : found.results.filter((r) => r.exact).slice(0, 2);
  if (!results.length) return null;

  return (
    <aside
      aria-label={t('Not a car')}
      className={`border border-zinc-800 bg-zinc-950 p-4 ${empty ? 'mt-6 text-left' : 'mt-8'}`}
    >
      <p className="text-sm text-zinc-300 mb-1 text-left">
        {empty ? t('Not a car? These match “{query}”:', { query: found.query }) : t('Not a car?')}
      </p>
      <ul className="flex flex-col">
        {results.map((result) => (
          <li key={result.path}>
            <Link to={result.path} className="group block min-h-[44px] py-2 text-left">
              <span className="block text-[15px] text-white group-hover:underline underline-offset-4">
                {result.type === 'make'
                  ? t(KIND_COPY[result.kind].ofMake, { make: result.name })
                  : `${result.make} ${modelName(result.name)}`}
              </span>
              <span className="block text-xs text-zinc-500 tabular-nums mt-0.5">
                {[
                  result.type === 'make' ? null : t(KIND_COPY[result.kind].title),
                  result.first != null && result.last != null
                    ? yearSpan(result.first, result.last)
                    : null,
                  result.type === 'make'
                    ? tp(result.count, '{count} model', '{count} models', {
                        count: fmtNumber(result.count),
                      })
                    : tp(result.count, '{count} recall', '{count} recalls'),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </aside>
  );
}
