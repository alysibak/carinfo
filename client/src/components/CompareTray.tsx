import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useCarStore } from '../stores/carStore';
import { displayModelLabel } from '../utils/trimLabel';
import { formatCompareIds, MAX_COMPARE } from '../utils/compareIds';
import { t } from '../i18n';

/** Sticky shortlist that follows the user until they open Compare. */
export default function CompareTray() {
  const location = useLocation();
  const comparedCars = useCarStore((s) => s.comparedCars);
  const removeCarFromComparison = useCarStore((s) => s.removeCarFromComparison);
  const clearComparison = useCarStore((s) => s.clearComparison);

  const shown = comparedCars.length > 0 && location.pathname !== '/compare';
  const tray = useRef<HTMLDivElement>(null);

  // Its height, for a bar that stands on it (the finder's answer): 0 where
  // the tab bar shows instead.
  useEffect(() => {
    const el = tray.current;
    if (!shown || !el) return;
    const root = document.documentElement;
    const measure = () => root.style.setProperty('--tray-height', `${el.offsetHeight}px`);
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(el);
    return () => {
      observer?.disconnect();
      root.style.removeProperty('--tray-height');
    };
  }, [shown]);

  if (!shown) return null;

  const compareHref = `/compare?cars=${formatCompareIds(comparedCars.map((c) => c.id))}`;

  return (
    <div
      ref={tray}
      // Where the tab bar shows, its Compare tab carries the count instead.
      className="tabbar-shown:hidden fixed bottom-0 inset-x-0 z-40 border-t border-zinc-700 bg-black pb-[env(safe-area-inset-bottom)]"
      role="region"
      aria-label={t('Compare shortlist')}
    >
      <div className="page-wrap py-2.5 flex items-center gap-2 sm:gap-3">
        <p className="text-xs text-zinc-500 shrink-0 tabular-nums">
          {comparedCars.length}/{MAX_COMPARE}
        </p>

        <ul className="flex-1 flex items-center gap-2 overflow-x-auto min-w-0 py-0.5">
          {comparedCars.map((car) => (
            <li
              key={car.id}
              className="flex items-center gap-1.5 shrink-0 border border-zinc-800 bg-zinc-950 pl-2 pr-1 py-1"
            >
              <Link
                to={`/car/${car.id}`}
                className="block py-1.5 text-xs text-zinc-200 hover:text-white truncate max-w-38"
              >
                {car.year} {car.make}{' '}
                <span className="text-zinc-500">{displayModelLabel(car)}</span>
              </Link>
              <button
                type="button"
                onClick={() => removeCarFromComparison(car.id)}
                className="w-7 h-7 flex items-center justify-center text-zinc-500 hover:text-white text-sm"
                aria-label={t('Remove {year} {make} from compare', {
                  year: car.year,
                  make: car.make,
                })}
              >
                ×
              </button>
            </li>
          ))}
        </ul>

        <button
          type="button"
          onClick={clearComparison}
          className="min-h-9 px-1 text-xs text-zinc-400 hover:text-white shrink-0 hidden sm:inline-flex items-center"
        >
          {t('Clear')}
        </button>
        <Link
          to={compareHref}
          className="shrink-0 px-3 py-2 bg-accent text-accent-ink text-xs font-semibold hover:bg-accent-hover"
        >
          {t('Compare')}
        </Link>
      </div>
    </div>
  );
}
