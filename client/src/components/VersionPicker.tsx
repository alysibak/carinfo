import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import * as api from '../services/api';
import type { CarSpecs } from '../types/car.types';
import { bodyStyleLabel } from '../utils/bodyStyleLabel';
import { differentiateVsAnchor } from '../utils/differentiateCars';
import { formatEngineForDetail } from '../utils/dataValue';
import { efficiencyOf } from '../utils/efficiency';
import { formatCarFuelLabel } from '../utils/fuelDisplay';
import { displayConfigNotes, displayModelLabel, formatTransmissionLabel } from '../utils/trimLabel';
import { Chevron } from './ui';
import VersionChooser from './VersionChooser';
import { matchVersions, type Picks } from '../utils/versionChoice';
import { t, tp } from '../i18n';

/** "2.0L 4-cyl · CVT · FWD": what tells one version from another. */
function configOf(car: CarSpecs): string {
  const engine = formatEngineForDetail(car.engine);
  return [
    engine !== 'Not on file' ? engine : null,
    car.engine.fuelType !== 'gasoline' ? formatCarFuelLabel(car) : null,
    car.transmission ? formatTransmissionLabel(car.transmission) : null,
    car.driveType,
    ...displayConfigNotes(car),
  ]
    .filter(Boolean)
    .join(' · ');
}

function VersionRow({ car, current, edge }: { car: CarSpecs; current?: boolean; edge?: string }) {
  const efficiency = efficiencyOf(car);
  const body = (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 text-zinc-300">
          <span className="font-medium text-white">{displayModelLabel(car)}</span>
          {car.engine.horsepower ? (
            <span className="text-zinc-400 tabular-nums">
              {t(' · {hp} hp', { hp: car.engine.horsepower })}
            </span>
          ) : null}
          {current && <span className="text-accent font-medium">{t(' · this one')}</span>}
        </span>
        {efficiency && (
          <span className="shrink-0 text-xs text-zinc-400 tabular-nums">{efficiency.text}</span>
        )}
      </div>
      <p className="text-xs text-zinc-400 mt-0.5">{configOf(car)}</p>
      {edge && <p className="text-[13px] text-zinc-200 mt-1 leading-snug">{edge}</p>}
    </>
  );
  if (current) {
    return (
      <li aria-current="page" className="px-3 py-2.5 text-sm bg-zinc-950 border-l-2 border-accent">
        {body}
      </li>
    );
  }
  return (
    <li>
      <Link
        to={`/car/${car.id}`}
        className="block px-3 py-2.5 text-sm border-l-2 border-transparent hover:bg-zinc-950 focus-visible:bg-zinc-950"
      >
        {body}
      </Link>
    </li>
  );
}

/**
 * The model year's other versions, by the title: body, engine, gearbox and
 * drive, with how each differs from this one. EPA lists configurations, not
 * trim names. Opens from a search card's "15 versions" link (#versions).
 */
export default function VersionPicker({
  car,
  modelPath,
}: {
  car: CarSpecs;
  /** "/models/honda/civic" — when set, offers the year page above the list. */
  modelPath?: string;
}) {
  const { hash } = useLocation();
  const [siblings, setSiblings] = useState<CarSpecs[] | null>(null);
  const [open, setOpen] = useState(false);
  const [picks, setPicks] = useState<Picks>({});
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    let active = true;
    setSiblings(null);
    setOpen(false);
    setPicks({});
    api
      .getSiblingConfigs(car.id, 48)
      .then((rows) => {
        if (active) setSiblings(rows.filter((c) => c.id !== car.id));
      })
      .catch(() => {
        if (active) setSiblings([]);
      });
    return () => {
      active = false;
    };
  }, [car.id]);

  // Arriving from a search card's count opens the list.
  useEffect(() => {
    if (hash !== '#versions' || !siblings?.length) return;
    setOpen(true);
    requestAnimationFrame(() => ref.current?.scrollIntoView({ block: 'nearest' }));
  }, [hash, siblings]);

  const edges = useMemo(
    () => (siblings?.length ? differentiateVsAnchor(car, siblings) : {}),
    [car, siblings],
  );

  // Every version of the year, this one first; with many, picked down by what differs.
  const all = useMemo(() => [car, ...(siblings ?? [])], [car, siblings]);
  const visible = useMemo(() => matchVersions(all, picks), [all, picks]);

  // Grouped by body when the year has more than one: sedans, then coupes.
  const groups = useMemo(() => {
    const out = new Map<string, CarSpecs[]>();
    for (const version of visible) {
      const group = out.get(version.bodyStyle);
      if (group) group.push(version);
      else out.set(version.bodyStyle, [version]);
    }
    return [...out];
  }, [visible]);

  if (!siblings?.length) return null;
  const count = siblings.length + 1;

  return (
    <details
      ref={ref}
      id="versions"
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
      className="mt-4 scroll-mt-24 group/versions print:hidden"
    >
      <summary className="inline-flex items-center gap-2 min-h-[44px] px-3 border border-zinc-700 hover:border-zinc-400 text-sm text-zinc-200 hover:text-white cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
        <span>
          {tp(count, '{count} version in {year}', '{count} versions in {year}', { year: car.year })}
          <span className="text-zinc-400">{t(' · change version')}</span>
        </span>
        <Chevron className="w-3.5 h-3.5 group-open/versions:rotate-180" />
      </summary>
      <div className="mt-2 border border-zinc-800 bg-black max-w-2xl">
        <p className="px-3 pt-2.5 pb-2 text-xs text-zinc-400 leading-relaxed border-b border-zinc-900">
          {t(
            'EPA lists each engine, gearbox and drive, not trim names; each is named by what sets it apart.',
          )}
          {modelPath && (
            <>
              {' '}
              <Link
                to={`${modelPath}/${car.year}`}
                className="text-zinc-200 underline underline-offset-4 decoration-zinc-700 hover:decoration-zinc-400"
              >
                {t('See them all on one page')}
              </Link>
              .
            </>
          )}
        </p>
        {count >= 5 && (
          <div className="px-3 py-3 border-b border-zinc-900">
            <VersionChooser cars={all} picks={picks} onChange={setPicks} shown={visible.length} />
          </div>
        )}
        <div className="max-h-[22rem] overflow-y-auto overscroll-contain">
          {groups.map(([body, cars]) => (
            <div key={body}>
              {groups.length > 1 && (
                <p className="sticky top-0 z-10 bg-black px-3 pt-2.5 pb-1 eyebrow">
                  {bodyStyleLabel(body)}
                </p>
              )}
              <ul className="divide-y divide-zinc-900">
                {cars.map((c) => (
                  <VersionRow key={c.id} car={c} current={c.id === car.id} edge={edges[c.id]} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </details>
  );
}
