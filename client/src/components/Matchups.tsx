import { useEffect, useState } from 'react';
import { MATCHUPS } from '@carinfo/config/popular-models';
import * as api from '../services/api';
import type { Matchup } from '../types/car.types';
import { t } from '../i18n';

/**
 * A tile's words: a title line, and room for a rivals line that wraps to two.
 * Every tile is the same height, loaded or not and wrapped or not, so the
 * page below holds still when the match-ups come in.
 */
const TILE_TEXT = 'min-w-0 min-h-[64px] flex flex-col justify-center';

/**
 * Rivals shoppers weigh against each other, a tap from side by side: the
 * same model year of each, on the version each model page opens.
 */
export default function Matchups({
  onPick,
  picking,
}: {
  onPick: (matchup: Matchup) => void;
  /** The match-up loading, which says so. */
  picking?: string | null;
}) {
  const [matchups, setMatchups] = useState<Matchup[] | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getMatchups()
      .then((list) => {
        if (active) setMatchups(list);
      })
      .catch(() => {
        if (active) setMatchups([]);
      });
    return () => {
      active = false;
    };
  }, []);

  if (matchups === null) {
    // One tile per match-up, titled, while their years and cars load: the
    // list is its full height from the start. Four blank tiles stood in for
    // ten, and the page jumped down when the rest arrived.
    return (
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2" aria-hidden>
        {MATCHUPS.map(({ label }) => (
          <li
            key={label}
            className="flex items-center min-h-[56px] px-4 py-3 border border-zinc-900 bg-zinc-950"
          >
            <span className={TILE_TEXT}>
              <span className="block text-[15px] text-white">{t(label)}</span>
              <span className="block mt-1.5 h-3 w-48 max-w-full bg-zinc-900 animate-pulse" />
            </span>
          </li>
        ))}
      </ul>
    );
  }
  if (matchups.length === 0) return null;

  return (
    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      {matchups.map((matchup) => (
        <li key={matchup.label}>
          <button
            type="button"
            disabled={!!picking}
            onClick={() => onPick(matchup)}
            className="choice-tile w-full text-left disabled:opacity-60"
          >
            <span className={TILE_TEXT}>
              <span className="block text-[15px] text-white">
                {t(matchup.label)}
                <span className="text-zinc-500 tabular-nums"> · {matchup.year}</span>
              </span>
              <span className="block text-[13px] text-zinc-400 mt-0.5">
                {picking === matchup.label
                  ? t('Loading…')
                  : matchup.cars.map((car) => car.label).join(' · ')}
              </span>
            </span>
            <span aria-hidden className="text-zinc-500 shrink-0">
              →
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
