import { useEffect, useState } from 'react';
import * as api from '../services/api';
import type { CarSpecs } from '../types/car.types';
import { displayModelLabel, displayVehicleTitle } from '../utils/trimLabel';
import { t } from '../i18n';

/**
 * A comparison of one car is not one yet: its closest rivals, a tap each to
 * set beside it, and the search for any other. The page showed a single
 * column of figures to the foot, and nothing said what to do next.
 */
export default function CompareSuggestions({
  car,
  onAdd,
  onSearch,
}: {
  car: CarSpecs;
  onAdd: (car: CarSpecs) => void;
  onSearch: () => void;
}) {
  const [rivals, setRivals] = useState<CarSpecs[] | null>(null);

  useEffect(() => {
    let active = true;
    setRivals(null);
    api
      .getSimilarCars(car.id, 4)
      .then((found) => {
        if (active) setRivals(found);
      })
      .catch(() => {
        if (active) setRivals([]);
      });
    return () => {
      active = false;
    };
  }, [car.id]);

  return (
    <section
      aria-labelledby="compare-with"
      className="mb-6 sm:mb-8 border border-zinc-800 bg-zinc-950 p-4 sm:p-5"
    >
      <h2 id="compare-with" className="text-base font-semibold text-white">
        {t('Compare the {name} with', { name: displayVehicleTitle(car) })}
      </h2>
      {/* One row, swiped sideways where it runs over, its height kept from
          the start: chips arriving and wrapping pushed the table down. */}
      <ul className="mt-3 -mx-4 px-4 sm:-mx-5 sm:px-5 flex gap-2 overflow-x-auto scrollbar-none overscroll-x-contain h-10">
        {(rivals ?? []).map((rival) => (
          <li key={rival.id} className="shrink-0">
            <button
              type="button"
              onClick={() => onAdd(rival)}
              className="chip min-h-[40px] whitespace-nowrap"
              aria-label={t('Add the {name} to compare', {
                name: `${rival.year} ${rival.make} ${displayModelLabel(rival)}`,
              })}
            >
              + {rival.year} {rival.make} {displayModelLabel(rival)}
            </button>
          </li>
        ))}
        <li className="shrink-0">
          <button
            type="button"
            onClick={onSearch}
            className="btn-ghost min-h-[40px] text-sm whitespace-nowrap"
          >
            {t('Another car…')}
          </button>
        </li>
      </ul>
    </section>
  );
}
