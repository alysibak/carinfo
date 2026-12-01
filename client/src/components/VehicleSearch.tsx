import { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import type { VehicleKindSlug } from '@carinfo/shared/vehicle-kinds';
import * as api from '../services/api';
import type { VehicleSearchResult } from '../types/vehicle.types';
import { KIND_COPY, modelName, yearSpan } from '../utils/vehicleKinds';
import { fmtNumber } from '../i18n/format';
import { t, tp } from '../i18n';

/**
 * Any make or model past the cars by name, as it is typed: "street glide",
 * "flhx", "jayco", "f-250". On a kind's page, that kind's alone. Each result
 * is a link to its page.
 */
export default function VehicleSearch({
  kind,
  label,
  placeholder,
  autoFocus,
}: {
  kind?: VehicleKindSlug;
  label: string;
  placeholder: string;
  autoFocus?: boolean;
}) {
  const id = useId();
  const [text, setText] = useState('');
  const [results, setResults] = useState<VehicleSearchResult[] | null>(null);
  const [failed, setFailed] = useState(false);
  const query = text.trim();

  useEffect(() => {
    if (query.length < 2) {
      setResults(null);
      setFailed(false);
      return;
    }
    let active = true;
    const timer = setTimeout(() => {
      api
        .searchVehicles(query, { kind, limit: 8 })
        .then((found) => {
          if (!active) return;
          setResults(found);
          setFailed(false);
        })
        .catch(() => {
          if (active) setFailed(true);
        });
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, kind]);

  return (
    <div role="search">
      <label htmlFor={`${id}-q`} className="field-label">
        {label}
      </label>
      <input
        id={`${id}-q`}
        type="search"
        autoComplete="off"
        autoFocus={autoFocus}
        placeholder={placeholder}
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="mt-1.5 block w-full h-12 bg-black border border-zinc-700 focus:border-zinc-300 px-3 text-base text-white placeholder:text-zinc-500 focus:outline-hidden rounded-none transition-colors"
      />
      <p className="sr-only" role="status">
        {results ? tp(results.length, '{count} match', '{count} matches') : ''}
      </p>
      {failed && (
        <p className="text-sm text-red-300 mt-2">{t('Could not search just now. Try again.')}</p>
      )}
      {results && results.length === 0 && !failed && (
        <p className="text-sm text-zinc-400 mt-2">
          {t('Nothing on file by that name. Try the make alone, or the maker’s model code.')}
        </p>
      )}
      {results && results.length > 0 && (
        <ul className="mt-2 border border-zinc-800 divide-y divide-zinc-900">
          {results.map((result) => (
            <li key={result.path}>
              <Link
                to={result.path}
                className="flex items-center justify-between gap-3 px-3 py-2.5 min-h-[52px] hover:bg-zinc-950 focus-visible:bg-zinc-950 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/60"
              >
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-white">
                    {result.type === 'make'
                      ? result.name
                      : `${result.make} ${modelName(result.name)}`}
                  </span>
                  <span className="block text-xs text-zinc-500 truncate tabular-nums">
                    {[
                      kind ? null : t(KIND_COPY[result.kind].title),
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
                </span>
                <span aria-hidden className="text-zinc-500 shrink-0">
                  →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
