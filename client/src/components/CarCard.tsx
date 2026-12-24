import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { CarSpecs } from '../types/car.types';
import { useCarStore } from '../stores/carStore';
import {
  displayConfigSubtitle,
  displayModelLabel,
  displayVehicleTitle,
  formatTransmissionLabel,
} from '../utils/trimLabel';
import { formatEngineDetailForCard, formatPriceShort } from '../utils/dataValue';
import { efficiencyOf, rangeKm } from '../utils/efficiency';
import { formatCarFuelLabel } from '../utils/fuelDisplay';
import VehiclePlaceholder from './VehiclePlaceholder';
import { StatusToast } from './ui';
import RatingStars from './RatingStars';
import { bodyStyleLabel } from '../utils/bodyStyleLabel';
import { estimateAnnualEnergyCost } from '@carinfo/shared/energy-cost';
import type { RegionId } from '@carinfo/config/regional-assumptions';
import { costAssumptions } from '../utils/costAssumptions';
import { regionName, useRegionStore } from '../stores/regionStore';
import { t, tp } from '../i18n';
import { fmtMoney } from '../i18n/format';

export type CarCardLayout = 'grid' | 'list';

interface CarCardProps {
  car: CarSpecs;
  showCompare?: boolean;
  layout?: CarCardLayout;
  /** Why the car is in these results, from utils/matchReasons.ts. */
  reasons?: string[];
  /** Offers a "Remove" button beside Compare, as the garage does. */
  onRemove?: () => void;
  /**
   * The estimated value, shown only where the search is about price (a price
   * limit or the cheapest-first order). Most are drawn from the car's size
   * class rather than its own price, so a card does not lead with one.
   */
  showValue?: boolean;
  /** How many versions the card's model year has, when it stands for them. */
  versions?: number;
  /**
   * "/models/honda/civic" when the results are one model with a page: the
   * versions link then opens that year's landing page instead of #versions.
   */
  modelPath?: string;
  /**
   * In a grid whose rows the cards share (see CARD_GRID): the name, the
   * figures and the buttons line up across a row though one name wraps.
   */
  aligned?: boolean;
  /**
   * More about the car under its figures, such as the garage's recalls and
   * theft note: inside the card, so a note of any length moves nothing else.
   */
  notes?: ReactNode;
  /**
   * The engine in the line under the name: on a model year's page, where the
   * versions share a name and the engine is most often what tells them apart.
   */
  withEngine?: boolean;
  /**
   * An automatic's gears in that line too: on a model year's page whose
   * automatics differ in them, where the gear count can be all that tells two
   * versions apart (the 2022 Silverado's 5.3L V8 with six, eight or ten).
   */
  withGearbox?: boolean;
}

/** A results grid whose cards share row heights; pair with <CarCard aligned />. */
export const CARD_GRID = 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4';

interface Figure {
  label: string;
  value: string;
  unit?: string;
  /** NHTSA's stars, drawn under the rating. */
  stars?: number;
}

/**
 * The figures a result is chosen on, from the records: what it burns (or, for
 * an EV, how far it goes), its power, and its NHTSA crash rating.
 */
function figuresFor(car: CarSpecs): Figure[] {
  const figures: Figure[] = [];
  const isEv = car.engine.fuelType === 'electric';
  if (isEv && car.epa?.rangeMiles) {
    const label = car.provenance?.['epa.rangeMiles'] === 'nrcan' ? t('Range') : t('EPA range');
    figures.push({ label, value: String(rangeKm(car.epa.rangeMiles)), unit: 'km' });
  } else {
    const efficiency = efficiencyOf(car);
    figures.push({
      label:
        efficiency?.label === 'Gas-mode fuel use'
          ? t('Gas mode')
          : t(efficiency?.label ?? 'Fuel use'),
      value: efficiency?.figure ?? '—',
      unit: efficiency?.unit,
    });
  }
  figures.push({
    label: t('Power'),
    value: car.engine.horsepower ? String(car.engine.horsepower) : '—',
    unit: car.engine.horsepower ? t('hp') : undefined,
  });
  const stars = car.safetyRating?.overall;
  figures.push({
    label: 'NHTSA',
    value: stars && stars > 0 ? String(stars) : '—',
    unit: stars && stars > 0 ? t('/5 stars') : t('none on file'),
    stars: stars && stars > 0 ? stars : undefined,
  });
  return figures;
}

/**
 * "~$1,900/yr fuel in Ontario (est.)": what the car burns at the visitor's
 * region's prices and yearly distance, the figure most people compare on.
 */
function energyLine(car: CarSpecs, region: RegionId, ownKm: number | null): string | null {
  const energy = estimateAnnualEnergyCost(car, {}, costAssumptions(region, ownKm));
  if (!energy || !(energy.annualCad > 0)) return null;
  const vars = {
    amount: fmtMoney(Math.round(energy.annualCad / 10) * 10),
    region: regionName(region),
  };
  return car.engine.fuelType === 'electric'
    ? t('~{amount}/yr charging in {region} (est.)', vars)
    : t('~{amount}/yr fuel in {region} (est.)', vars);
}

/** "Est. value ~$35k", or nothing for a car the site does not value. */
function estimatedValue(car: CarSpecs): string | null {
  const price = formatPriceShort(car.price?.msrp, false);
  if (price === 'Not on file') return null;
  return t('Est. value ~{price}', { price });
}

function CompareToggle({
  car,
  compact = false,
  onToast,
}: {
  car: CarSpecs;
  compact?: boolean;
  onToast: (message: string) => void;
}) {
  const { comparedCars, addOrReplaceOldestInComparison, removeCarFromComparison } = useCarStore();
  const isInComparison = comparedCars.some((c) => c.id === car.id);

  const toggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isInComparison) {
      removeCarFromComparison(car.id);
      onToast(t('Removed from compare'));
      return;
    }
    const res = addOrReplaceOldestInComparison(car);
    if (!res.ok) {
      onToast(res.message);
      return;
    }
    onToast(
      res.swappedOut
        ? t('Replaced {year} {make} {model}', {
            year: res.swappedOut.year,
            make: res.swappedOut.make,
            model: displayModelLabel(res.swappedOut),
          })
        : t('Added to compare'),
    );
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={isInComparison}
      aria-label={t('Compare the {title}', { title: displayVehicleTitle(car) })}
      className={`relative z-10 inline-flex shrink-0 border transition-colors focus:outline-hidden focus-visible:ring-2 focus-visible:ring-accent/60 ${
        compact
          ? 'flex-col items-center justify-center gap-1 min-h-[52px] min-w-[64px] px-1.5 text-xs'
          : 'items-center gap-2 min-h-[40px] px-2.5 text-[13px]'
      } ${
        isInComparison
          ? 'border-accent/70 bg-accent/10 text-accent'
          : 'border-zinc-700 text-zinc-300 hover:border-zinc-400 hover:text-white'
      }`}
    >
      <span
        aria-hidden
        className={`inline-flex items-center justify-center w-4 h-4 border ${
          isInComparison ? 'border-accent bg-accent text-accent-ink' : 'border-zinc-500'
        }`}
      >
        {isInComparison && (
          <svg viewBox="0 0 16 16" className="w-3 h-3" fill="none" stroke="currentColor">
            <path
              d="M3 8.5l3 3 7-7"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </span>
      <span>{compact && isInComparison ? t('Added') : t('Compare')}</span>
    </button>
  );
}

/** Search/browse result: a card in the grid, a row in the list. */
export default function CarCard({
  car,
  showCompare = true,
  layout = 'grid',
  reasons = [],
  onRemove,
  showValue = false,
  versions,
  modelPath,
  aligned = false,
  notes,
  withEngine = false,
  withGearbox = false,
}: CarCardProps) {
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(timer);
  }, [toast]);

  const title = displayVehicleTitle(car);
  // A manual or a CVT is worth a word; "8-Speed Automatic" on every card was
  // not. The configuration line falls back to the gearbox where EPA names no trim.
  const shiftsItself =
    !!car.transmission?.type && !['manual', 'cvt'].includes(car.transmission.type);
  const automatic = shiftsItself ? formatTransmissionLabel(car.transmission) : null;
  const config =
    displayConfigSubtitle(car)
      ?.split(' · ')
      .filter((part) => part !== automatic)
      .join(' · ') || null;
  const transmission = shiftsItself
    ? null
    : car.transmission?.type
      ? formatTransmissionLabel(car.transmission)
      : null;
  const engine =
    withEngine && car.engine.displacement && !['electric', 'hydrogen'].includes(car.engine.fuelType)
      ? formatEngineDetailForCard(car.engine)
      : null;
  const subtitle = [
    car.bodyStyle ? bodyStyleLabel(car.bodyStyle) : null,
    engine,
    config ?? transmission,
    withGearbox ? automatic : null,
    car.driveType,
    car.engine.fuelType && car.engine.fuelType !== 'gasoline' ? formatCarFuelLabel(car) : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const figures = figuresFor(car);
  const region = useRegionStore((state) => state.region);
  const ownKm = useRegionStore((state) => state.annualKm);
  const energy = energyLine(car, region, ownKm);
  const estValue = showValue ? estimatedValue(car) : null;

  const titleLink = (
    <Link
      to={`/car/${car.id}`}
      className="after:absolute after:inset-0 focus:outline-hidden focus-visible:underline hover:underline underline-offset-2 decoration-zinc-600"
    >
      {title}
    </Link>
  );

  // The year's other versions: the model-year page when we know the family path,
  // otherwise the car page's version list.
  const versionsLink = versions && versions > 1 && (
    <Link
      to={modelPath ? `${modelPath}/${car.year}` : `/car/${car.id}#versions`}
      className="relative z-10 inline-flex items-center min-h-[40px] text-[13px] text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700 hover:decoration-zinc-500"
    >
      {tp(versions, '{count} version in {year}', '{count} versions in {year}', { year: car.year })}
    </Link>
  );

  const reasonLine = reasons.length > 0 && (
    <p className="flex items-start gap-1.5 text-xs text-accent leading-snug">
      <svg
        viewBox="0 0 16 16"
        className="w-3.5 h-3.5 mt-px shrink-0"
        fill="none"
        stroke="currentColor"
        aria-hidden
      >
        <path d="M3 8.5l3 3 7-7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>
        <span className="sr-only">{t('Matches: ')}</span>
        {reasons.join(' · ')}
      </span>
    </p>
  );

  if (layout === 'list') {
    const listStats = [
      figures[1].value !== '—' ? t('{n} hp', { n: figures[1].value }) : null,
      // Only a rating on file is stated: "No NHTSA rating" on most cards
      // read as NHTSA never testing cars it may well have.
      // "stars" wrapped to a line of its own on a phone.
      figures[2].value !== '—' ? `NHTSA ${figures[2].value}/5` : null,
    ].filter(Boolean);
    return (
      <article className="group relative flex gap-3 px-3 py-3 border-b border-zinc-900 hover:bg-zinc-950 focus-within:bg-zinc-950">
        <StatusToast message={toast} />
        {/* On a phone the outline took a fifth of the row to say "sedan" again. */}
        <div className="hidden sm:block w-20 h-12 shrink-0 overflow-hidden mt-0.5" aria-hidden>
          <VehiclePlaceholder car={car} compact hideCaption />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-[15px] font-semibold text-white leading-snug min-w-0">
              {titleLink}
            </h3>
            {figures[0].value !== '—' && (
              <p className="hidden sm:block text-[15px] font-bold tabular-nums text-white shrink-0">
                {figures[0].value}
                {figures[0].unit && (
                  <span className="text-xs font-normal text-zinc-400"> {figures[0].unit}</span>
                )}
              </p>
            )}
          </div>
          {subtitle && (
            <p
              className={`text-xs text-zinc-400 mt-0.5 ${withEngine ? 'line-clamp-2' : 'line-clamp-1'}`}
            >
              {subtitle}
            </p>
          )}
          <p className="text-[13px] text-zinc-300 tabular-nums mt-1">
            {/* On a phone the efficiency moves here, so the title keeps its width. */}
            {figures[0].value !== '—' && (
              <span className="sm:hidden text-white font-semibold">
                {figures[0].value}
                {figures[0].unit ? ` ${figures[0].unit}` : ''}
                {listStats.length ? ' · ' : ''}
              </span>
            )}
            {listStats.join(' · ')}
            {estValue && <span className="text-zinc-500"> · {estValue.toLowerCase()}</span>}
            {energy && <span className="text-zinc-500"> · {energy}</span>}
          </p>
          {reasonLine && <div className="mt-1">{reasonLine}</div>}
          {versionsLink && <div className="-mb-2">{versionsLink}</div>}
        </div>
        {showCompare && (
          <div className="self-center">
            <CompareToggle car={car} compact onToast={setToast} />
          </div>
        )}
      </article>
    );
  }

  return (
    <article
      className={`surface-card-hover group relative overflow-hidden focus-within:border-zinc-400 ${
        aligned ? 'grid grid-rows-subgrid row-span-3 gap-0' : 'flex flex-col h-full'
      }`}
    >
      <StatusToast message={toast} />

      {/* Results show the body's outline, alike for every car: community
          photos of every angle and backdrop, and none for a third of cars,
          made the grid look like classified ads. The car's page has its photo. */}
      <div className="flex items-center gap-3 p-3 pb-2.5">
        <div className="w-16 h-10 shrink-0 overflow-hidden" aria-hidden>
          <VehiclePlaceholder car={car} compact hideCaption />
        </div>
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold text-white leading-snug line-clamp-2">
            {titleLink}
          </h3>
          {subtitle && (
            <p
              className={`text-xs text-zinc-400 mt-0.5 ${withEngine ? 'line-clamp-2' : 'line-clamp-1'}`}
            >
              {subtitle}
            </p>
          )}
        </div>
      </div>

      <dl className="grid grid-cols-3 border-y border-zinc-900 divide-x divide-zinc-900">
        {figures.map((figure) => (
          <div key={figure.label} className="px-3 py-2 min-w-0">
            <dt className="text-xs text-zinc-500">{figure.label}</dt>
            <dd className="mt-0.5">
              <span
                className={`block text-lg font-bold tabular-nums leading-tight ${
                  figure.value === '—' ? 'text-zinc-500' : 'text-white'
                }`}
              >
                {figure.value}
              </span>
              {/* Under the figure: beside it, "L/100 km" ran into the next column. */}
              {figure.stars ? (
                // The stars drawn, and said in words to a screen reader.
                <span className="flex items-center h-4">
                  <span className="sr-only">{figure.unit}</span>
                  <RatingStars stars={figure.stars} className="w-2.5 h-2.5" />
                </span>
              ) : (
                <span className="block text-xs text-zinc-500 whitespace-nowrap">
                  {figure.unit ?? '\u00a0'}
                </span>
              )}
            </dd>
          </div>
        ))}
      </dl>

      <div className="p-3 pt-2.5 flex flex-col gap-2 flex-1">
        {estValue && <p className="text-xs text-zinc-500">{estValue}</p>}
        {energy && <p className="text-xs text-zinc-500">{energy}</p>}
        {reasonLine}
        {/* Above the link stretched over the card, so its own links work. */}
        {notes && <div className="relative z-10">{notes}</div>}
        {(showCompare || onRemove) && (
          <div className="mt-auto pt-1 flex items-center justify-between gap-2">
            {versionsLink || (
              <span className="text-[13px] text-zinc-400 group-hover:text-white transition-colors">
                {t('Details →')}
              </span>
            )}
            <div className="flex items-center gap-1">
              {onRemove && (
                <button
                  type="button"
                  onClick={onRemove}
                  aria-label={t('Remove the {title}', { title })}
                  className="relative z-10 min-h-[40px] px-2.5 text-[13px] text-zinc-400 hover:text-red-400 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-accent/60"
                >
                  {t('Remove')}
                </button>
              )}
              {showCompare && <CompareToggle car={car} onToast={setToast} />}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
