import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import * as api from '../services/api';
import { recallNumbers, useWatchedVehiclesStore, watchKey } from '../stores/watchedVehiclesStore';
import { KIND_COPY, modelName } from '../utils/vehicleKinds';
import { t, tp } from '../i18n';

/**
 * The motorcycles, trailers, seats and the rest watched on this device, each
 * with its recalls on file, and those added since it was last looked at.
 */
export default function WatchedVehicles({ className = '' }: { className?: string }) {
  const items = useWatchedVehiclesStore((s) => s.items);
  const unwatch = useWatchedVehiclesStore((s) => s.unwatch);
  // Each watch's recall numbers now, once its model is fetched.
  const [numbers, setNumbers] = useState<Record<string, string[] | 'failed'>>({});
  const asked = useRef(new Set<string>());

  useEffect(() => {
    let active = true;
    for (const item of items) {
      const key = watchKey(item);
      if (asked.current.has(key)) continue;
      asked.current.add(key);
      const [, kind, make, model] = item.path.split('/');
      api
        .getVehicleModel(kind, make, model)
        .then((page) => {
          if (active)
            setNumbers((all) => ({ ...all, [key]: recallNumbers(page.recalls, item.year) }));
        })
        .catch(() => {
          asked.current.delete(key);
          if (active) setNumbers((all) => ({ ...all, [key]: 'failed' }));
        });
    }
    return () => {
      active = false;
    };
  }, [items]);

  if (!items.length) return null;
  return (
    <section aria-labelledby="watching" className={className}>
      <h2 id="watching" className="eyebrow mb-3">
        {t('Watching')}
      </h2>
      <ul className="border-t border-zinc-900 max-w-2xl">
        {items.map((item) => {
          const key = watchKey(item);
          const name = `${item.year ? `${item.year} ` : ''}${item.make} ${modelName(item.name)}`;
          const now = numbers[key];
          const fresh = Array.isArray(now) ? now.filter((n) => !item.seen.includes(n)).length : 0;
          return (
            <li key={key} className="flex items-center gap-2 border-b border-zinc-900">
              <Link
                to={key}
                className="group flex-1 min-w-0 flex items-center justify-between gap-3 py-3 min-h-[56px]"
              >
                <span className="min-w-0">
                  <span className="block text-[15px] text-white truncate group-hover:underline underline-offset-4">
                    {name}
                  </span>
                  <span className="block text-xs text-zinc-500">
                    {t(KIND_COPY[item.kind].title)}
                  </span>
                </span>
                <span className="shrink-0 text-sm tabular-nums">
                  {!Array.isArray(now) ? (
                    <span className="text-zinc-600">{now === 'failed' ? '–' : '…'}</span>
                  ) : fresh > 0 ? (
                    <span className="font-semibold text-amber-300">
                      {tp(fresh, '{count} new recall', '{count} new recalls')}
                    </span>
                  ) : (
                    <span className="text-zinc-400">
                      {tp(now.length, '{count} recall', '{count} recalls')}
                    </span>
                  )}
                </span>
              </Link>
              <button
                type="button"
                onClick={() => unwatch(key)}
                aria-label={t('Stop watching the {name}', { name })}
                className="btn-ghost min-h-[44px] min-w-[44px] text-lg text-zinc-500 hover:text-white"
              >
                ×
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
