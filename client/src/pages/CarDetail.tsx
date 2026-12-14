import { useLocation, useParams, useSearchParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import * as api from '../services/api';
import { isHttpError } from '../services/http';
import NotFound from './NotFound';
import { searchFromCarId } from '../utils/carIdSearch';
import type { CarDashboard, CarSpecs } from '../types/car.types';
import { displayConfigSubtitle, displayModelLabel, displayVehicleTitle } from '../utils/trimLabel';
import { hasNumericValue } from '../utils/dataValue';
import { currencySectionNote } from '../utils/currency';
import { formatMoney, formatMoneyRange } from '../utils/money';
import { getRegionalAssumptions, monthLabel } from '@carinfo/config/regional-assumptions';
import { PUMP_PRICES } from '@carinfo/config/pump-prices';
import { useCarStore } from '../stores/carStore';
import { useGarageStore } from '../stores/garageStore';
import { regionName, useRegionStore } from '../stores/regionStore';
import TCOCalculator from '../components/TCOCalculator';
import { Chevron, ErrorState, StatusToast, foldSummaryClass } from '../components/ui';
import ValuationLinks from '../components/ValuationLinks';
import VehiclePlaceholder from '../components/VehiclePlaceholder';
import CarPhotoFigure from '../components/CarPhotoFigure';
import PhotoGlow from '../components/PhotoGlow';
import { carPhotoSources } from '../utils/carImages';
import CarScorecard from '../components/CarScorecard';
import RegionSelect from '../components/RegionSelect';
import TripCost from '../components/TripCost';
import { makePath } from '@carinfo/shared/make-path';
import PinnedCarBar from '../components/PinnedCarBar';
import KeySpecs from '../components/KeySpecs';
import SimilarCars from '../components/SimilarCars';
import YourCarVsThis from '../components/YourCarVsThis';
import VersionPicker from '../components/VersionPicker';
import HybridPayback from '../components/HybridPayback';
import DataTrustPanel from '../components/DataTrustPanel';
import { DataRow } from '../components/DataValue';
import { buildKeyFigures, buildSpecLine } from '../utils/keyFigures';
import { efficiencyOf, type Efficiency } from '../utils/efficiency';
import { formatCarFuelLabel } from '../utils/fuelDisplay';
import { formatKwhPer100KmFromMi } from '../utils/fuelEconomyUnits';
import { formatTransmissionLabel } from '../utils/trimLabel';
import { phevModes, type PhevModes } from '../utils/epaContent';
import type { AnnualCostBreakdown } from '../types/car.types';
import { TIER_HELPER } from '../utils/visualTiers';
import { usePageMeta } from '../utils/pageMeta';
import { bodyStyleLabel } from '../utils/bodyStyleLabel';
import SafetyRecords from '../components/SafetyRecords';
import CrashTests from '../components/CrashTests';
import RivalFigures from '../components/AgainstRivals';
import TheftRecord from '../components/TheftRecord';
import SizeAndSpace from '../components/SizeAndSpace';
import OnThisPage from '../components/OnThisPage';
import PageChapter from '../components/PageChapter';
import KnownFixes from '../components/KnownFixes';
import { usePageSections } from '../hooks/usePageSections';
import { useMediaQuery } from '../hooks/useMediaQuery';
import RecentlyViewed from '../components/RecentlyViewed';
import CarPageSkeleton from '../components/CarPageSkeleton';
import { recentEntry, useRecentStore } from '../stores/recentStore';
import { dashboardKey, takePrefetched } from '../utils/prefetch';
import { costAssumptions } from '../utils/costAssumptions';
import { msg, t } from '../i18n';
import Breadcrumbs from '../components/Breadcrumbs';
import NearPrice from '../components/NearPrice';
import { fmtNumber } from '../i18n/format';

function Subheading({ children }: { children: React.ReactNode }) {
  return <p className="text-sm font-semibold text-zinc-200 pt-3 pb-1">{children}</p>;
}

/**
 * Bar scales, so city and highway bars compare across every dossier. The bar
 * is fuel used, so a longer bar is a thirstier car, like the number beside it.
 */
const FUEL_BAR_SCALE: Record<Efficiency['unit'], number> = {
  'L/100 km': 20,
  'kWh/100 km': 40,
  'kg/100 km': 2,
};

const ANNUAL_COST_SEGMENTS: {
  key: keyof Pick<
    AnnualCostBreakdown,
    'energy' | 'insurance' | 'maintenance' | 'tires' | 'registration'
  >;
  label: string;
  color: string;
}[] = [
  { key: 'energy', label: msg('Fuel / energy'), color: 'bg-zinc-300' },
  { key: 'insurance', label: msg('Insurance'), color: 'bg-zinc-400' },
  { key: 'maintenance', label: msg('Maintenance'), color: 'bg-zinc-500' },
  { key: 'tires', label: msg('Tires'), color: 'bg-zinc-600' },
  { key: 'registration', label: msg('Registration'), color: 'bg-zinc-700' },
];

function AnnualCostStackBar({ annualCost }: { annualCost: AnnualCostBreakdown }) {
  const total = annualCost.total;
  if (total == null || total <= 0) return null;

  const segments = ANNUAL_COST_SEGMENTS.flatMap(({ key, label, color }) => {
    const value = annualCost[key];
    if (value == null || value <= 0) return [];
    return [{ key, label, color, value }];
  });

  if (segments.length === 0) return null;

  return (
    <div className="max-w-md mt-2 mb-1">
      <div className="flex h-2 w-full overflow-hidden rounded-xs bg-zinc-900" aria-hidden>
        {segments.map((seg) => (
          <div
            key={seg.key}
            className={`${seg.color} min-w-0`}
            style={{ width: `${(seg.value / total) * 100}%` }}
            title={`${t(seg.label)}: ${seg.value}`}
          />
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-3 gap-y-1 mt-2">
        {segments.map((seg) => (
          <li key={seg.key} className="flex items-center gap-1.5">
            <span className={`inline-block w-2 h-2 shrink-0 ${seg.color}`} aria-hidden />
            <span className={TIER_HELPER}>
              {t(seg.label)} {Math.round((seg.value / total) * 100)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function FuelBar({ label, efficiency }: { label: string; efficiency: Efficiency | null }) {
  if (!efficiency) return null;
  const pct = Math.min(100, (efficiency.value / FUEL_BAR_SCALE[efficiency.unit]) * 100);
  return (
    <div className="py-2 border-b border-zinc-900 last:border-b-0">
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[13px] text-zinc-400">{label}</span>
        <div className="text-right">
          <span className="text-xl font-bold tabular-nums text-white">
            {efficiency.value.toFixed(efficiency.unit === 'kg/100 km' ? 2 : 1)}
          </span>
          <span className="text-sm text-zinc-400"> {efficiency.unit}</span>
        </div>
      </div>
      <div className="meter-track">
        <div className="meter-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/** Plug-in hybrids run in two modes — show both rather than a confusing blended figure. */
function PhevDualModeBlock({ modes }: { modes: PhevModes }) {
  return (
    <div className="py-1 space-y-3">
      {hasNumericValue(modes.electricMpge) && (
        <div>
          <div className="flex items-baseline justify-between gap-4">
            <span className="text-xs text-zinc-300">{t('Electric mode')}</span>
            <span className="text-sm font-bold text-white">
              {t('{mpge} MPGe', { mpge: modes.electricMpge! })}
              {hasNumericValue(modes.electricRangeMi)
                ? t(' · {mi} mi', { mi: modes.electricRangeMi! })
                : ''}
            </span>
          </div>
          <p className="text-xs text-zinc-400 leading-relaxed mt-1">
            {hasNumericValue(modes.electricRangeMi)
              ? t(
                  'Drives on battery power for about {mi} miles after a full charge, like an EV, then switches to gas automatically.',
                  { mi: modes.electricRangeMi! },
                )
              : t(
                  'Drives on battery power after a full charge, like an EV, then switches to gas automatically.',
                )}
          </p>
        </div>
      )}
      {hasNumericValue(modes.gasMpg) && (
        <div>
          <div className="flex items-baseline justify-between gap-4">
            <span className="text-xs text-zinc-300">{t('Gas mode')}</span>
            <span className="text-sm font-bold text-white">
              {t('{mpg} MPG', { mpg: modes.gasMpg! })}
            </span>
          </div>
          <p className="text-xs text-zinc-400 leading-relaxed mt-1">
            {t(
              'Once the battery is used up it runs like a regular hybrid on gasoline. No plugging in required.',
            )}
          </p>
        </div>
      )}
      {hasNumericValue(modes.chargeL2Hours) && (
        <p className="text-xs text-zinc-400 leading-relaxed">
          {t('Recharges in about {hours} h on a 240V Level 2 charger.', {
            hours: modes.chargeL2Hours!,
          })}
        </p>
      )}
    </div>
  );
}

function hasFuelEconomyData(car: CarSpecs): boolean {
  return (
    hasNumericValue(car.fuelEconomy.city) ||
    hasNumericValue(car.fuelEconomy.highway) ||
    hasNumericValue(car.fuelEconomy.combined)
  );
}

export default function CarDetail() {
  const { id } = useParams<{ id: string }>();
  const [dashboard, setDashboard] = useState<CarDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [showTCO, setShowTCO] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [pinned, setPinned] = useState(false);
  // Two columns at the head of the page, the name and its actions beside the
  // photo; one column below this width, where the actions wait for the figures.
  const twoColumns = useMediaQuery('(min-width: 1024px)');
  const [vinParams] = useSearchParams();
  const fromVin = /^[A-HJ-NPR-Z0-9]{11,17}$/i.test(vinParams.get('vin') ?? '')
    ? vinParams.get('vin')!.toUpperCase()
    : null;
  // The chapter links under the verdict, as mounted now: a callback ref, since
  // the block can be replaced while the page loads, and a watcher on the old
  // one never fired.
  const [chaptersEl, setChaptersEl] = useState<HTMLDivElement | null>(null);
  const { addOrReplaceOldestInComparison, comparedCars } = useCarStore();
  const addToGarage = useGarageStore((s) => s.add);
  // Saved or not, as the compare button says whether it is in compare: the
  // button read "Save to garage" after the save, and a second tap said
  // "Already in garage".
  const savedId = dashboard?.car.id ?? id;
  const inGarage = useGarageStore((s) => !!savedId && s.cars.some((saved) => saved.id === savedId));
  const region = useRegionStore((s) => s.region);
  const ownKm = useRegionStore((s) => s.annualKm);
  // The page's sections as they appear, for the links under the figures and in the pinned bar.
  const sections = usePageSections(id ?? '');
  const { hash } = useLocation();
  const recordView = useRecentStore((s) => s.record);

  useEffect(() => {
    if (!id) return;
    setDashboard(null);
    setError(null);
    setLoading(true);
    const { region, annualKm } = useRegionStore.getState();
    (
      takePrefetched<CarDashboard>(dashboardKey(id, region, annualKm)) ??
      api.getCarDashboard(id, region, annualKm)
    )
      .then(setDashboard)
      .catch((err) => {
        if (isHttpError(err) && err.status === 404) {
          setError('not-found');
        } else {
          setError('load-failed');
        }
      })
      .finally(() => setLoading(false));
  }, [id, region, ownKm, attempt]);

  // On this device's recent list, for picking up where they left off.
  useEffect(() => {
    if (dashboard) recordView(recentEntry(dashboard.car));
  }, [dashboard, recordView]);

  // A link to a section ("#recalls" from a search for a car's problems) once
  // the page under it has loaded.
  useEffect(() => {
    if (!dashboard || hash.length < 2) return;
    document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView();
  }, [dashboard, hash]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  // Pin the car's name and actions under the header once the chapter links
  // scroll away: the bar carries the same links, and pinned any sooner it
  // showed a second row of them over the first.
  useEffect(() => {
    if (!chaptersEl || typeof IntersectionObserver === 'undefined') return;
    // The watched area runs far below the screen, so the links count as "in"
    // until they pass its top edge: a jump past them (a link to a section, a
    // restored scroll) pins the bar too, not only a scroll through them.
    const observer = new IntersectionObserver(
      ([entry]) => setPinned(!entry.isIntersecting && entry.boundingClientRect.top < 0),
      { threshold: 0, rootMargin: '0px 0px 100000px 0px' },
    );
    observer.observe(chaptersEl);
    return () => observer.disconnect();
  }, [chaptersEl]);

  // The page's name is the one in its heading: the tab said "Civic 4Dr" while
  // the page said "Civic Si".
  const pageTitle = dashboard ? displayVehicleTitle(dashboard.car) : undefined;
  usePageMeta(
    pageTitle,
    pageTitle
      ? t(
          'The {name}: fuel use, crash ratings, recalls in Canada and owners’ complaints from the public records, and running costs, marked as estimates.',
          { name: pageTitle },
        )
      : undefined,
  );

  if (loading) return <CarPageSkeleton />;

  if (!dashboard) {
    return error === 'not-found' ? (
      // The search there and then, started from the make, model and year the
      // address names: the page offered a button to an empty search.
      <NotFound
        title={t('Car not found')}
        message={t(
          'No car with that address is on file. It may have been renamed: search for it by make, model and year.',
        )}
        query={searchFromCarId(id ?? '')}
      />
    ) : (
      <ErrorState
        title={t('Could not load this car')}
        message={t('The page did not load. Check your connection and try again.')}
        onRetry={() => setAttempt((n) => n + 1)}
        backTo="/home"
        backLabel={t('Search cars')}
      />
    );
  }

  const { car, ownership, evCharge } = dashboard;
  const {
    marketValue,
    annualCost,
    resaleImpact,
    derivedComparison,
    assumptions,
    warnings,
    practicalityNote,
  } = ownership;
  const isHydrogen = car.engine.fuelType === 'hydrogen';
  const hydrogenPrice = getRegionalAssumptions(region).hydrogenCadPerKg;
  // How the yearly fuel figure was reached, in a line: EPA's rating, the
  // pump or plug price where the viewer is, and the distance.
  const fuelCostNote = (() => {
    const regional = costAssumptions(region, ownKm);
    const { place, from, through } = regional.pumpPrices;
    const city = place.split(',')[0];
    const distance = t('{km} km a year', { km: fmtNumber(regional.annualKm) });
    const fromMonth = monthLabel(from);
    const throughMonth = monthLabel(through);
    const pump = (price: number, kind: string) =>
      t('${price}/L {kind}, {city}’s average from {from} to {through} (Statistics Canada)', {
        price: price.toFixed(2),
        kind,
        city,
        from: fromMonth,
        through: throughMonth,
      });
    const fuel = car.engine.fuelType;
    if (fuel === 'hydrogen' && hydrogenPrice != null) {
      return t('From EPA’s rating, at ${price}/kg of hydrogen and {distance}.', {
        price: hydrogenPrice.toFixed(2),
        distance,
      });
    }
    if (fuel === 'natural gas') {
      return t('From EPA’s yearly fuel cost, in Canadian dollars, for {distance}.', {
        distance,
      });
    }
    if (fuel === 'electric') {
      return t('From EPA’s rating, at ${rate}/kWh charged at home and {distance}.', {
        rate: regional.electricityRateCadPerKwh.toFixed(3),
        distance,
      });
    }
    if (fuel === 'diesel')
      return t('From EPA’s rating, at {pump}, and {distance}.', {
        pump: pump(regional.dieselPriceCadPerL, t('diesel')),
        distance,
      });
    const premium = car.epa?.premiumFuel === true;
    const price = regional.gasPriceCadPerL + (premium ? regional.premiumOverRegularCadPerL : 0);
    const plug =
      fuel === 'plug-in hybrid'
        ? t(', partly charged at ${rate}/kWh', {
            rate: regional.electricityRateCadPerKwh.toFixed(3),
          })
        : '';
    return t('From EPA’s rating, at {pump}{plug}, and {distance}.', {
      pump: pump(price, premium ? t('premium') : t('regular')),
      plug,
      distance,
    });
  })();
  // The same in a few words, under the yearly figure at the top of the page.
  const fuelCostFigure = (() => {
    if (annualCost.energy == null || ownership.unvalued) return undefined;
    const regional = costAssumptions(region, ownKm);
    const distance = t('{km} km a year', { km: fmtNumber(regional.annualKm) });
    const fuel = car.engine.fuelType;
    const premium = car.epa?.premiumFuel === true;
    const basis =
      fuel === 'electric'
        ? t('At ${rate}/kWh and {distance}', {
            rate: regional.electricityRateCadPerKwh.toFixed(3),
            distance,
          })
        : fuel === 'hydrogen' && hydrogenPrice != null
          ? t('At ${price}/kg and {distance}', {
              price: hydrogenPrice.toFixed(2),
              distance,
            })
          : fuel === 'diesel'
            ? t('At ${price}/L diesel and {distance}', {
                price: regional.dieselPriceCadPerL.toFixed(2),
                distance,
              })
            : fuel === 'plug-in hybrid'
              ? t('Gas and home charging, {distance}', { distance })
              : fuel === 'natural gas'
                ? t('EPA’s yearly cost, {distance}', { distance })
                : premium
                  ? t('At ${price}/L premium and {distance}', {
                      price: (
                        regional.gasPriceCadPerL + regional.premiumOverRegularCadPerL
                      ).toFixed(2),
                      distance,
                    })
                  : t('At ${price}/L and {distance}', {
                      price: regional.gasPriceCadPerL.toFixed(2),
                      distance,
                    });
    // Pump prices are a year's average to a month: say which, beside the price.
    const pumpPriced =
      fuel !== 'electric' &&
      fuel !== 'hydrogen' &&
      fuel !== 'plug-in hybrid' &&
      fuel !== 'natural gas';
    const dated = pumpPriced
      ? `${basis}${t(' (pump prices to {month})', { month: monthLabel(PUMP_PRICES.through) })}`
      : basis;
    return { amount: annualCost.energy, basis: dated, electric: fuel === 'electric' };
  })();
  const isInCompare = comparedCars.some((c) => c.id === car.id);
  const title = displayVehicleTitle(car);
  // The year and the name apart, for the head of the page.
  const titleYear = title.startsWith(`${car.year} `) ? String(car.year) : null;
  const titleName = titleYear ? title.slice(titleYear.length + 1) : title;
  // A photo on Commons leads the page; without one, the small body illustration.
  const hasPhoto = carPhotoSources(car.photo).length > 0;
  const transmissionLabel = car.transmission?.type
    ? formatTransmissionLabel(car.transmission)
    : null;
  // The line under the title names the configuration; the gearbox is in the spec line.
  const trimLabel = displayConfigSubtitle(car);
  const configLabel = trimLabel && trimLabel !== transmissionLabel ? trimLabel : null;

  const isPhev = car.engine.fuelType === 'plug-in hybrid';
  const phev = phevModes(car);
  const hasFuelData = hasFuelEconomyData(car);
  const hasEconomics = annualCost.total != null;
  const hasMarketValue = hasNumericValue(marketValue.low) && hasNumericValue(marketValue.high);

  const keyFigures = buildKeyFigures(dashboard, fuelCostFigure);
  const recordName = `${car.year} ${dashboard.modelPage?.label ?? `${car.make} ${car.model}`}`;
  // The engine under the title where the figures above leave it out.
  const specLine = buildSpecLine(dashboard, !keyFigures.some((figure) => figure.id === 'engine'));
  const hasCityHwy =
    hasNumericValue(car.fuelEconomy.city) || hasNumericValue(car.fuelEconomy.highway);
  const hasEvExtras =
    hasNumericValue(evCharge?.kWhPer100Mi) ||
    hasNumericValue(evCharge?.charge240Hours) ||
    hasNumericValue(evCharge?.charge120Hours ?? car.epa?.charge120Hours);
  const showEnergySection =
    (hasFuelData && hasCityHwy && !isPhev) || Boolean(isPhev && phev) || hasEvExtras;
  // A collector car's or never-sold car's figures are computed but not shown
  // (see the server's utils/unvalued.ts): its price follows auctions, or it
  // has no used market at all.
  const unvalued = ownership.unvalued;
  const showOwnership =
    !unvalued &&
    (hasEconomics ||
      Boolean(marketValue.batteryHealth) ||
      (marketValue.conditionBands?.length ?? 0) > 0 ||
      hasMarketValue);

  const specOmitKeys = [
    'mpgCity',
    'mpgHighway',
    'mpgCombined',
    'phevElectricMpge',
    'phevRange',
    'phevGas',
    'phevBlended',
    'phevCharge',
    'epaRange',
    'kwh',
    'charge240',
    'charge120',
    'annualFuel',
    'safetyOverall',
    'safetyFrontal',
    'safetySide',
    'safetyRollover',
    'msrp',
    'valueConfidence',
    'barrels',
    'fuelSav5',
    // In Size and space.
    'luggage',
    'passenger',
    'body',
    'trim',
    'fuel',
    'drivetrain',
    // In the header's spec line or figures.
    'horsepower',
    'engine',
    'displacement',
    'cylinders',
    'configuration',
    'transmission',
    'zeroToSixty',
  ];

  const handleAddToComparison = () => {
    const res = addOrReplaceOldestInComparison(car);
    if (!res.ok) {
      setToast(res.message);
      return;
    }
    if (res.swappedOut) {
      setToast(
        t('Replaced {name}', {
          name: `${res.swappedOut.year} ${res.swappedOut.make} ${displayModelLabel(res.swappedOut)}`,
        }),
      );
      return;
    }
    setToast(t('Added to compare'));
  };

  const handleAddToGarage = async () => {
    const res = await Promise.resolve(addToGarage(car));
    if (!res.ok && res.reason === 'duplicate') {
      setToast(t('Already in garage'));
      return;
    }
    if (!res.ok && res.reason === 'limit') {
      setToast(res.message ?? t('Garage limit reached. Upgrade to Pro.'));
      return;
    }
    setToast(t('Added to garage'));
  };

  // Compare, save, and the year's other versions: once on the page, under the
  // name in two columns or after the figures in one.
  const actions = (
    <>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleAddToComparison}
          className={isInCompare ? 'btn-secondary' : 'btn-primary'}
        >
          {isInCompare ? t('In compare') : t('Add to compare')}
        </button>
        <button
          type="button"
          onClick={handleAddToGarage}
          aria-pressed={inGarage}
          className={`btn-secondary ${inGarage ? 'text-accent!' : ''}`}
        >
          {inGarage ? t('✓ In your garage') : t('Save to garage')}
        </button>
      </div>
      <VersionPicker car={car} modelPath={dashboard.modelPage?.path} />
    </>
  );

  return (
    <div className="bg-black text-white reveal-sections">
      <StatusToast message={toast} />

      {isHydrogen && (
        <div className="border-b border-amber-900/50 bg-amber-950/20">
          <div className="page-wrap py-4 text-sm text-amber-200/90 leading-relaxed">
            <strong className="text-amber-100">{t('Hydrogen fuel cell (FCEV).')}</strong>{' '}
            {t('EPA’s MPGe reads as miles per kilogram of hydrogen.')}{' '}
            {hydrogenPrice != null
              ? t(
                  'Fuel cost uses {region}’s posted pump price, about ${price}/kg; public stations are few, so check the one you would use.',
                  { region: regionName(region), price: hydrogenPrice.toFixed(2) },
                )
              : region === 'ontario'
                ? t(
                    '{region} has no posted retail hydrogen price (its one public station is at Toronto Pearson), so fuel is left out of the yearly cost.',
                    { region: regionName(region) },
                  )
                : t(
                    '{region} has no posted retail hydrogen price, so fuel is left out of the yearly cost.',
                    { region: regionName(region) },
                  )}
          </div>
        </div>
      )}

      <section
        className={`relative isolate border-b border-zinc-900 overflow-x-clip ${hasPhoto ? 'theme-dark bg-black text-white' : ''}`}
      >
        {/* The car's colours flooding the head of its page: its own photo,
            blurred to light, dark behind the name and fading to black below. */}
        {hasPhoto && (
          <div aria-hidden className="absolute inset-0 -z-10 pointer-events-none">
            <PhotoGlow
              photo={car.photo}
              className="absolute inset-0 opacity-75"
              imageClassName="scale-125 blur-[80px] saturate-150"
            />
            <div className="absolute inset-0 bg-[linear-gradient(90deg,rgb(12_12_14/0.85)_0%,rgb(12_12_14/0.45)_45%,rgb(12_12_14/0.15)_100%)]" />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_45%,#0c0c0e_100%)]" />
          </div>
        )}
        <div className="page-wrap-wide pt-3 pb-6 sm:pb-8">
          {fromVin && (
            <p className="mb-2 text-xs text-zinc-300 leading-relaxed max-w-2xl border-l-2 border-accent/60 pl-3">
              {t(
                'Matched from VIN {vin}. Check the badge and the window sticker against this version; the VIN does not always say which trim it is.',
                { vin: fromVin },
              )}
            </p>
          )}
          {dashboard.modelPage && (
            <Breadcrumbs
              className="mb-1"
              items={[
                { label: car.make, to: makePath(car.make) },
                {
                  label: dashboard.modelPage.label.replace(new RegExp(`^${car.make}\\s+`, 'i'), ''),
                  to: dashboard.modelPage.path,
                },
                { label: String(car.year), to: `${dashboard.modelPage.path}/${car.year}` },
              ]}
            />
          )}

          {/* A stage: the name large on the left, the car larger on the right,
              what to do under the name. In one column (a phone, a tablet): the
              name, the car, what it is like, and only then what to do. */}
          <div
            className={`mt-1 grid min-w-0 ${
              hasPhoto
                ? 'grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-y-5 gap-x-12 lg:min-h-[30rem]'
                : 'grid-cols-[5.5rem_1fr] sm:grid-cols-[9rem_1fr] gap-x-4 sm:gap-x-6 gap-y-4 items-center sm:items-start'
            }`}
          >
            <div
              className={
                hasPhoto
                  ? 'min-w-0 lg:col-start-1 lg:row-start-1 lg:self-end'
                  : 'min-w-0 col-start-2 row-start-1'
              }
            >
              <p className="text-sm font-medium text-zinc-400">
                {(() => {
                  // "Electric SUV" already says SUV and electric: no "SUV · Electric SUV · Electric".
                  const cls = dashboard.competitiveClass?.toLowerCase() ?? '';
                  const body = car.bodyStyle ? bodyStyleLabel(car.bodyStyle) : null;
                  const fuel = car.engine.fuelType ? formatCarFuelLabel(car) : null;
                  return [
                    configLabel,
                    body && !cls.includes(body.toLowerCase()) ? body : null,
                    dashboard.competitiveClass,
                    fuel && !cls.includes(fuel.toLowerCase()) ? fuel : null,
                  ]
                    .filter(Boolean)
                    .join(' · ');
                })()}
              </p>
              <h1 className="display-text text-[2.75rem] sm:text-6xl xl:text-[5.25rem] leading-[0.98] pb-2 mt-3 wrap-break-word">
                {/* The year set small over the name, read as one: "2022 Toyota RAV4". */}
                {titleYear && (
                  <span className="block text-[0.4em] leading-tight tracking-[-0.01em] text-zinc-400 mb-1">
                    {titleYear}
                  </span>
                )}
                {titleYear ? ' ' : ''}
                {titleName}
              </h1>
              {specLine.length > 0 && (
                <p className="text-sm text-zinc-400 mt-2 tabular-nums">{specLine.join(' · ')}</p>
              )}
            </div>
            {hasPhoto ? (
              <div className="-mx-4 sm:mx-0 min-w-0 lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:self-center">
                <CarPhotoFigure car={car} glow stage />
              </div>
            ) : (
              <div className="h-14 sm:h-20 overflow-hidden col-start-1 row-start-1">
                <VehiclePlaceholder car={car} compact hideCaption />
              </div>
            )}
            {twoColumns && (
              <div
                className={
                  hasPhoto
                    ? 'min-w-0 lg:col-start-1 lg:row-start-2 lg:self-start'
                    : 'min-w-0 col-start-2'
                }
              >
                {actions}
              </div>
            )}
          </div>

          {/* What it is like, first: each figure with a verdict, and what to check. */}
          <div className="mt-6 sm:mt-8">
            <CarScorecard dashboard={dashboard} fuelCost={fuelCostFigure} />
          </div>
          {!twoColumns && <div className="mt-5">{actions}</div>}
        </div>
      </section>

      {pinned && (
        <PinnedCarBar
          sections={sections}
          title={title}
          figures={
            keyFigures
              .filter(
                (figure) =>
                  !figure.missing &&
                  figure.id !== 'engine' &&
                  figure.id !== 'fuelCost' &&
                  figure.id !== 'seats' &&
                  figure.id !== 'towing',
              )
              .map((figure) =>
                figure.id === 'safety'
                  ? t('NHTSA {value}/5', { value: figure.value })
                  : `${figure.value}${figure.unit ? ` ${figure.unit}` : ''}`,
              )
              .join(' · ') || null
          }
          inCompare={isInCompare}
          inGarage={inGarage}
          onCompare={handleAddToComparison}
          onGarage={handleAddToGarage}
          shareUrl={`${window.location.origin}/car/${encodeURIComponent(car.id)}`}
          checklistPath={`/car/${encodeURIComponent(car.id)}/checklist`}
        />
      )}

      {/* The page's chapters, a tap away under the verdict. */}
      <div ref={setChaptersEl} className="page-wrap-wide pb-2">
        <OnThisPage sections={sections} />
      </div>

      <PageChapter id="chapter-costs" label={t('Costs')}>
        {showEnergySection && (
          <section className="border-b border-zinc-900">
            <div className="page-wrap-wide section-y-tight">
              <div className="max-w-xl">
                <div className="min-w-0">
                  <h2 className="block-title mb-1">
                    {isPhev
                      ? t('Electric and gas modes')
                      : hasEvExtras && hasCityHwy
                        ? t('Energy use')
                        : hasEvExtras
                          ? t('Charging')
                          : t('City and highway')}
                  </h2>
                  {isPhev && (
                    <p className="text-[13px] text-zinc-400 mb-3">
                      {t('The figure above is gas mode, not a blend.')}
                    </p>
                  )}
                  {isPhev && phev ? (
                    <PhevDualModeBlock modes={phev} />
                  ) : (
                    <>
                      <FuelBar label={t('City')} efficiency={efficiencyOf(car, 'city')} />
                      <FuelBar label={t('Highway')} efficiency={efficiencyOf(car, 'highway')} />
                    </>
                  )}
                  {hasEvExtras && (
                    <>
                      {hasNumericValue(evCharge?.kWhPer100Mi) && (
                        <DataRow
                          label={t('Consumption')}
                          value={formatKwhPer100KmFromMi(evCharge!.kWhPer100Mi!)}
                          glossaryKey="kwhPer100mi"
                        />
                      )}
                      {hasNumericValue(evCharge?.charge240Hours) && (
                        <DataRow
                          label={t('Home charge (240V)')}
                          value={`~${evCharge!.charge240Hours} h`}
                          glossaryKey="charge240"
                        />
                      )}
                      {hasNumericValue(evCharge?.charge120Hours ?? car.epa?.charge120Hours) && (
                        <DataRow
                          label={t('Home charge (120V)')}
                          value={`~${evCharge?.charge120Hours ?? car.epa!.charge120Hours} h`}
                          glossaryKey="charge120"
                        />
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {showOwnership && (
          <section id="costs" className="border-b border-zinc-900 scroll-mt-32">
            <div className="page-wrap-wide section-y-tight">
              <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-4">
                <div className="min-w-0">
                  <h2 className="block-title mb-1">{t('Running costs')}</h2>
                  <p className="text-xs text-zinc-500 leading-relaxed max-w-2xl">
                    {t('In Canadian dollars.')}
                  </p>
                </div>
                <RegionSelect />
              </div>

              {annualCost.energy != null ? (
                <div className="max-w-xl">
                  <DataRow
                    label={
                      car.engine.fuelType === 'electric'
                        ? t('Electricity a year')
                        : t('Fuel a year')
                    }
                    value={formatMoney(annualCost.energy)}
                    valueTier={1}
                    pairLayout
                  />
                  <p className="text-xs text-zinc-500 leading-relaxed mt-1">{fuelCostNote}</p>
                  <TripCost car={car} />
                </div>
              ) : (
                isHydrogen && (
                  <p className="text-sm text-zinc-400">
                    {t('Fuel is left out: there is no posted hydrogen price for {region}.', {
                      region: regionName(region),
                    })}
                  </p>
                )
              )}

              <details className="mt-5 border-t border-zinc-900 pt-1 group/est">
                <summary
                  className={`${foldSummaryClass} py-3 text-sm text-zinc-200 hover:text-white`}
                >
                  {t('Value, insurance, upkeep and resale: rougher estimates')}
                  <Chevron className="w-3.5 h-3.5 text-zinc-500 group-open/est:rotate-180" />
                </summary>
                <div className="pt-2">
                  <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2 mb-4">
                    <p className="text-xs text-zinc-500 leading-relaxed max-w-2xl">
                      {currencySectionNote(regionName(region))}
                    </p>
                    <ValuationLinks
                      compact
                      assumptions={assumptions}
                      derivedComparison={derivedComparison}
                      warnings={warnings}
                      practicalityNote={practicalityNote}
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 md:gap-x-10 gap-y-5 md:gap-y-6">
                    <div className="min-w-0">
                      {hasMarketValue && (
                        <DataRow
                          label={t('Est. value range')}
                          value={formatMoneyRange(marketValue.low, marketValue.high)}
                          valueTier={1}
                          pairLayout
                        />
                      )}
                      {marketValue.batteryHealth && (
                        <>
                          <DataRow
                            label={t('Battery health')}
                            value={marketValue.batteryHealth.label}
                            valueTier={2}
                            pairLayout
                          />
                          <DataRow
                            label={t('Pack note')}
                            value={marketValue.batteryHealth.chemistryNote}
                            valueTier={2}
                            pairLayout
                          />
                        </>
                      )}
                      {marketValue.conditionBands?.map((band) => (
                        <DataRow
                          key={band.label}
                          label={band.label}
                          value={formatMoneyRange(band.low, band.high)}
                          valueTier={2}
                          pairLayout
                        />
                      ))}

                      {hasEconomics ? (
                        <>
                          <Subheading>{t('Yearly cost')}</Subheading>
                          {annualCost.energy != null ? (
                            <DataRow
                              label={t('Fuel / energy')}
                              value={formatMoney(annualCost.energy)}
                              valueTier={2}
                              pairLayout
                            />
                          ) : (
                            isHydrogen && (
                              <DataRow
                                label={t('Fuel / energy')}
                                value={t('Not included (no posted hydrogen price)')}
                                valueTier={2}
                                pairLayout
                              />
                            )
                          )}
                          <DataRow
                            label={t('Insurance')}
                            value={formatMoney(annualCost.insurance)}
                            valueTier={2}
                            pairLayout
                          />
                          <DataRow
                            label={t('Maintenance')}
                            value={formatMoney(annualCost.maintenance)}
                            valueTier={2}
                            pairLayout
                          />
                          <DataRow
                            label={t('Tires')}
                            value={formatMoney(annualCost.tires)}
                            valueTier={2}
                            pairLayout
                          />
                          <DataRow
                            label={t('Registration')}
                            value={
                              annualCost.registration === 0
                                ? t('No renewal fee')
                                : formatMoney(annualCost.registration)
                            }
                            valueTier={2}
                            pairLayout
                          />
                          <DataRow
                            label={t('Total per year')}
                            value={
                              annualCost.totalLow != null && annualCost.totalHigh != null
                                ? formatMoneyRange(annualCost.totalLow, annualCost.totalHigh)
                                : formatMoney(annualCost.total!)
                            }
                            valueTier={1}
                            pairLayout
                            total
                          />
                          <AnnualCostStackBar annualCost={annualCost} />
                        </>
                      ) : (
                        <p className="text-sm text-zinc-500 leading-relaxed">
                          {isHydrogen
                            ? t(
                                'Running-cost breakdown is not modeled for this configuration (hydrogen fuel costs vary too widely).',
                              )
                            : t('Running-cost breakdown is not modeled for this configuration.')}
                        </p>
                      )}
                    </div>

                    {hasEconomics && (
                      <div className="min-w-0">
                        <Subheading>{t('After five years')}</Subheading>
                        <p className="text-xs text-zinc-500 leading-relaxed py-1 mb-1">
                          {resaleImpact.note}
                        </p>
                        <DataRow
                          label={t('Projected resale')}
                          value={formatMoneyRange(
                            resaleImpact.projectedResale5Year.low,
                            resaleImpact.projectedResale5Year.high,
                          )}
                          valueTier={2}
                          pairLayout
                        />
                        <DataRow
                          label={t('Value lost')}
                          value={formatMoneyRange(
                            resaleImpact.estimatedLoss5Year.low,
                            resaleImpact.estimatedLoss5Year.high,
                          )}
                          valueTier={2}
                          pairLayout
                        />
                        {ownership.tco5Year && (
                          <DataRow
                            label={
                              ownership.tco5Year.mode === 'operating'
                                ? t('Annual running cost')
                                : t('5-year total')
                            }
                            value={formatMoneyRange(
                              ownership.tco5Year.low,
                              ownership.tco5Year.high,
                            )}
                            valueTier={2}
                            pairLayout
                          />
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </details>

              <button type="button" onClick={() => setShowTCO(true)} className="btn-secondary mt-4">
                {t('Work out my own costs')}
              </button>
              <HybridPayback car={car} />
            </div>
          </section>
        )}

        {unvalued && (
          <section className="border-b border-zinc-900">
            <div className="page-wrap-wide section-y-tight">
              <h2 className="block-title mb-1">{t('Value and costs')}</h2>
              <p className="text-sm text-zinc-400 leading-relaxed max-w-2xl">{unvalued.note}</p>
            </div>
          </section>
        )}
      </PageChapter>

      {/* What goes wrong: owners' complaints and NHTSA's investigations, the
          makers' own fixes, thefts. Complaints are the model year's, not this
          configuration's. */}
      <PageChapter id="chapter-problems" label={t('Problems')}>
        <SafetyRecords dashboard={dashboard} name={recordName} part="complaints" />

        <KnownFixes dashboard={dashboard} />

        {dashboard.theft && <TheftRecord theft={dashboard.theft} />}
      </PageChapter>

      {/* How it crashed, then its recalls: whether the work was done is a safety matter. */}
      <PageChapter id="chapter-safety" label={t('Safety')}>
        <CrashTests dashboard={dashboard} car={car} />

        <SafetyRecords dashboard={dashboard} name={recordName} part="recalls" />
      </PageChapter>

      <PageChapter id="chapter-specs" label={t('Size and specs')}>
        <SizeAndSpace dashboard={dashboard} />

        <KeySpecs dashboard={dashboard} omitKeys={specOmitKeys} heading={t('More specs')} />

        <DataTrustPanel dashboard={dashboard} />
      </PageChapter>

      <PageChapter id="chapter-alternatives" label={t('Alternatives')}>
        <YourCarVsThis dashboard={dashboard} />
        <SimilarCars car={car} />
        <NearPrice car={car} />
        <RivalFigures dashboard={dashboard} />
      </PageChapter>

      <div className="page-wrap-wide">
        <RecentlyViewed exclude={car.id} className="section-y-tight border-t border-zinc-900" />
      </div>

      {showTCO && (
        <TCOCalculator
          car={car}
          ownership={dashboard?.ownership}
          region={region}
          onClose={() => setShowTCO(false)}
        />
      )}
    </div>
  );
}
