import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { useCarStore } from '../stores/carStore';
import type { CarDashboard, CarSpecs, Matchup, VsPage } from '../types/car.types';
import * as api from '../services/api';
import { formatEngineForDetail, UNAVAILABLE_LABEL } from '../utils/dataValue';
import { formatCarFuelLabel } from '../utils/fuelDisplay';
import {
  displayListingSubtitle,
  displayModelLabel,
  formatTransmissionLabel,
} from '../utils/trimLabel';
import { efficiencyOf, rangeKm } from '../utils/efficiency';
import { formatMoneyRange, formatMoneyShort } from '../utils/money';
import { summarizeComparison } from '../utils/compareSummary';
import { fuelSavingBetween } from '../utils/payback';
import { costAssumptions } from '../utils/costAssumptions';
import { savingSentence } from '../utils/paybackText';
import { fieldProvenanceSource } from '../utils/dataTrust';
import CarImage from '../components/CarImage';
import CarPhotoButton from '../components/CarPhotoButton';
import { LoadFailed, LoadingScreen, StatusToast } from '../components/ui';
import { usePageMeta } from '../utils/pageMeta';
import { formatCompareIds, MAX_COMPARE, parseCompareIds } from '../utils/compareIds';
import { differentiateCars } from '../utils/differentiateCars';
import { regionName, useRegionStore } from '../stores/regionStore';
import Matchups from '../components/Matchups';
import AddCarSearch from '../components/AddCarSearch';
import CompareSuggestions from '../components/CompareSuggestions';
import RegionSelect from '../components/RegionSelect';
import CompareNamesBar from '../components/CompareNamesBar';
import RatingStars from '../components/RatingStars';
import CompareDials from '../components/CompareDials';
import { formatVolume, luggageLabel } from '../utils/space';
import { formatFeet, formatKg, formatLb, formatMetres } from '../utils/size';
import { availabilityLabel, rolloverRiskText } from '../utils/safetyTech';
import { complaintPart } from '../utils/recalls';
import { ordinal } from '@carinfo/shared/theft';
import { splitRecalls } from '@carinfo/shared/recall-scope';
import { vsTitle } from '@carinfo/shared/vs-path';
import { vsDescription } from '@carinfo/shared/vs-differences';
import { locale, msg, t, tp } from '../i18n';
import { fmtDecimal, fmtMoney, fmtNumber } from '../i18n/format';
import { rich } from '../i18n/rich';
import { wording } from '../i18n/wording';

function isUnavailable(value: string | number): boolean {
  return value === UNAVAILABLE_LABEL;
}

interface SpecRow {
  key: string;
  label: string;
  /** A second line under the label: "CAD", "combined". */
  hint?: string;
  provenanceKey?: string;
  isEstimatedRow?: boolean;
  getValue: (car: CarSpecs, dash: CarDashboard) => string | number;
  /** A small line under the value: the EPA figure beside a converted one. */
  getSub?: (car: CarSpecs, dash: CarDashboard) => string | null;
  getNumeric?: (car: CarSpecs, dash: CarDashboard) => number | null;
  higherIsBetter?: boolean;
  /** Numbers only compare in one unit: litres against kilowatt-hours crowns nobody. */
  unitOf?: (car: CarSpecs) => string | undefined;
  /** A bar under each car's figure, its length the figure's share of the largest. */
  bar?: boolean;
}

/**
 * The table's rows under a few headings, so a long table reads as parts: what
 * it burns, how it crashed, its record, its size, the car itself.
 */
const ROW_GROUP: Record<string, string> = {
  fuelUse: msg('Fuel'),
  fuelCity: msg('Fuel'),
  fuelHighway: msg('Fuel'),
  range: msg('Fuel'),
  co2: msg('Fuel'),
  safety: msg('Safety'),
  rolloverRisk: msg('Safety'),
  fcw: msg('Safety'),
  ldw: msg('Safety'),
  recalls: msg('Recalls, complaints and theft'),
  complaints: msg('Recalls, complaints and theft'),
  complaintPart: msg('Recalls, complaints and theft'),
  theft: msg('Recalls, complaints and theft'),
  length: msg('Size and space'),
  width: msg('Size and space'),
  height: msg('Size and space'),
  weight: msg('Size and space'),
  luggage: msg('Size and space'),
  passenger: msg('Size and space'),
  seats: msg('Size and space'),
};
const groupOf = (key: string) =>
  ESTIMATE_ROWS.has(key) ? msg('Estimates') : (ROW_GROUP[key] ?? msg('The car'));

/**
 * Rows from the records first, then the estimates as a group of their own:
 * the table used to open with estimated value and costs, above what EPA and
 * NHTSA measured.
 */
const ESTIMATE_ROWS = new Set(['price', 'running', 'energy', 'fiveYear', 'zeroToSixty']);
const ROW_ORDER = [
  'fuelUse',
  'fuelCity',
  'fuelHighway',
  'range',
  'co2',
  'safety',
  'rolloverRisk',
  'fcw',
  'ldw',
  'recalls',
  'complaints',
  'complaintPart',
  'theft',
  'length',
  'width',
  'height',
  'weight',
  'luggage',
  'passenger',
  'seats',
  'horsepower',
  'torque',
  'towing',
  'engine',
  'transmission',
  'driveType',
  'fuelType',
  'bodyStyle',
  'country',
  'price',
  'running',
  'energy',
  'fiveYear',
  'zeroToSixty',
];
/** A row left out of ROW_ORDER goes last, not first. */
const rowRank = (key: string) => {
  const i = ROW_ORDER.indexOf(key);
  return i === -1 ? ROW_ORDER.length : i;
};

const bodyLabel = (style: string) =>
  style === 'suv'
    ? t('SUV')
    : style === 'truck'
      ? t('Pickup')
      : style.charAt(0).toUpperCase() + style.slice(1);

function efficiencyRow(
  key: string,
  label: string,
  basis: 'combined' | 'city' | 'highway',
): SpecRow {
  return {
    key,
    label,
    provenanceKey: 'fuelEconomy.combined',
    getValue: (car) => efficiencyOf(car, basis)?.text ?? UNAVAILABLE_LABEL,
    getNumeric: (car) => efficiencyOf(car, basis)?.value ?? null,
    higherIsBetter: false,
    unitOf: (car) => efficiencyOf(car, basis)?.unit,
    bar: basis === 'combined',
  };
}

/**
 * Rows in the order a decision is made: what it costs to buy and to keep,
 * what it burns, how safe it is, then what it is. Values are in CAD and
 * litres; the EPA's US-dollar fuel cost and its miles per gallon, the two
 * figures a Canadian shopper cannot use, are gone or demoted to a sub-line.
 */
const ALL_SPECS: SpecRow[] = [
  {
    key: 'price',
    label: msg('Est. value'),
    provenanceKey: 'price.msrp',
    getValue: (car, dash) => {
      if (dash.ownership.unvalued)
        return t('{label}: not valued', { label: t(dash.ownership.unvalued.label) });
      const { low, high, mid } = dash.ownership.marketValue;
      if (low > 0 && high > 0) return formatMoneyRange(low, high);
      if (mid > 0) return formatMoneyShort(mid);
      return car.price?.msrp ? formatMoneyShort(car.price.msrp) : UNAVAILABLE_LABEL;
    },
    getNumeric: (car, dash) =>
      dash.ownership.unvalued ? null : dash.ownership.marketValue.mid || car.price?.msrp || null,
    higherIsBetter: false,
  },
  {
    key: 'running',
    label: msg('Yearly cost'),
    hint: msg('Fuel, insurance, upkeep'),
    provenanceKey: 'analytics.annualCost',
    getValue: (_car, dash) =>
      dash.annualRunningCost && !dash.ownership.unvalued
        ? formatMoneyRange(dash.annualRunningCost.low, dash.annualRunningCost.high)
        : UNAVAILABLE_LABEL,
    getNumeric: (_car, dash) =>
      dash.ownership.unvalued ? null : (dash.annualRunningCost?.mid ?? null),
    higherIsBetter: false,
  },
  {
    key: 'energy',
    label: msg('Fuel a year'),
    provenanceKey: 'analytics.annualCost',
    getValue: (_car, dash) =>
      dash.ownership.annualCost.energy != null && !dash.ownership.unvalued
        ? fmtMoney(dash.ownership.annualCost.energy)
        : UNAVAILABLE_LABEL,
    getNumeric: (_car, dash) =>
      dash.ownership.unvalued ? null : (dash.ownership.annualCost.energy ?? null),
    higherIsBetter: false,
  },
  {
    key: 'fiveYear',
    label: msg('5-year cost'),
    hint: msg('Running costs and value lost'),
    provenanceKey: 'analytics.tco5Year',
    getValue: (_car, dash) =>
      dash.tco5Year && !dash.ownership.unvalued
        ? formatMoneyRange(dash.tco5Year.low, dash.tco5Year.high)
        : UNAVAILABLE_LABEL,
    getNumeric: (_car, dash) => (dash.ownership.unvalued ? null : (dash.tco5Year?.mid ?? null)),
    higherIsBetter: false,
  },
  efficiencyRow('fuelUse', msg('Fuel use'), 'combined'),
  efficiencyRow('fuelCity', msg('City'), 'city'),
  efficiencyRow('fuelHighway', msg('Highway'), 'highway'),
  {
    key: 'range',
    label: msg('Range'),
    provenanceKey: 'epa.rangeMiles',
    getValue: (car) =>
      car.epa?.rangeMiles ? `${rangeKm(car.epa.rangeMiles)} km` : UNAVAILABLE_LABEL,
    getSub: (car) => (car.epa?.rangeMiles ? `${Math.round(car.epa.rangeMiles)} mi` : null),
    getNumeric: (car) => car.epa?.rangeMiles ?? null,
    higherIsBetter: true,
    bar: true,
  },
  {
    key: 'safety',
    label: msg('NHTSA rating'),
    provenanceKey: 'safetyRating.overall',
    getValue: (car) =>
      car.safetyRating?.overall != null && car.safetyRating.overall > 0
        ? `${car.safetyRating.overall}/5`
        : UNAVAILABLE_LABEL,
    getNumeric: (car) => car.safetyRating?.overall ?? null,
    higherIsBetter: true,
  },
  {
    key: 'rolloverRisk',
    label: msg('Rollover risk'),
    hint: msg('NHTSA, single-vehicle crash'),
    getValue: (car) =>
      car.safetyRating?.rolloverRisk != null
        ? rolloverRiskText(car.safetyRating.rolloverRisk)
        : UNAVAILABLE_LABEL,
    getNumeric: (car) => car.safetyRating?.rolloverRisk ?? null,
    higherIsBetter: false,
  },
  {
    key: 'fcw',
    label: msg('Collision warning'),
    hint: msg('As NHTSA lists it'),
    // "Not listed" only of a car NHTSA lists at all.
    getValue: (car) =>
      car.safetyRating?.nhtsaIds?.length
        ? availabilityLabel(car.safetyTech?.fcw)
        : UNAVAILABLE_LABEL,
  },
  {
    key: 'ldw',
    label: msg('Lane departure warning'),
    hint: msg('As NHTSA lists it'),
    getValue: (car) =>
      car.safetyRating?.nhtsaIds?.length
        ? availabilityLabel(car.safetyTech?.ldw)
        : UNAVAILABLE_LABEL,
  },
  {
    key: 'length',
    label: msg('Length'),
    hint: msg('Transport Canada'),
    getValue: (car) => (car.size ? formatMetres(car.size.lengthCm) : UNAVAILABLE_LABEL),
    getSub: (car) => (car.size ? formatFeet(car.size.lengthCm) : null),
  },
  {
    key: 'width',
    label: msg('Width'),
    hint: msg('Transport Canada, without mirrors'),
    getValue: (car) => (car.size ? formatMetres(car.size.widthCm) : UNAVAILABLE_LABEL),
    getSub: (car) => (car.size ? formatFeet(car.size.widthCm) : null),
  },
  {
    key: 'height',
    label: msg('Height'),
    hint: msg('Transport Canada'),
    getValue: (car) => (car.size ? formatMetres(car.size.heightCm) : UNAVAILABLE_LABEL),
    getSub: (car) => (car.size ? formatFeet(car.size.heightCm) : null),
  },
  {
    key: 'weight',
    label: msg('Weight'),
    hint: msg('Transport Canada, empty'),
    getValue: (car) => (car.size ? formatKg(car.size.curbWeightKg) : UNAVAILABLE_LABEL),
    getSub: (car) => (car.size ? formatLb(car.size.curbWeightKg) : null),
  },
  {
    key: 'luggage',
    label: msg('Trunk or cargo'),
    hint: msg('EPA, every seat up'),
    getValue: (car) =>
      car.epa?.luggageVolumeCuFt ? formatVolume(car.epa.luggageVolumeCuFt) : UNAVAILABLE_LABEL,
    getNumeric: (car) => car.epa?.luggageVolumeCuFt ?? null,
    higherIsBetter: true,
    // EPA measures a trunk to its lid and a hatchback's cargo space to the
    // roof: a hatchback's bigger number is not a bigger trunk.
    unitOf: (car) => luggageLabel(car.bodyStyle),
  },
  {
    key: 'passenger',
    label: msg('Room for passengers'),
    hint: msg('EPA'),
    getValue: (car) =>
      car.epa?.passengerVolumeCuFt ? formatVolume(car.epa.passengerVolumeCuFt) : UNAVAILABLE_LABEL,
    getNumeric: (car) => car.epa?.passengerVolumeCuFt ?? null,
    higherIsBetter: true,
  },
  {
    key: 'seats',
    label: msg('Seats'),
    hint: msg('Maker'),
    provenanceKey: 'seats',
    getValue: (car) => {
      if (car.seats == null) return UNAVAILABLE_LABEL;
      if (car.seatsMax != null && car.seatsMax !== car.seats) {
        return `${car.seats}–${car.seatsMax}`;
      }
      return String(car.seats);
    },
    getNumeric: (car) => car.seatsMax ?? car.seats ?? null,
    higherIsBetter: true,
  },
  {
    key: 'towing',
    label: msg('Max towing'),
    hint: msg('Maker, properly equipped'),
    provenanceKey: 'towingCapacityLb',
    getValue: (car) =>
      car.towingCapacityLb != null
        ? t('{lb} lb', { lb: fmtNumber(car.towingCapacityLb) })
        : UNAVAILABLE_LABEL,
    getNumeric: (car) => car.towingCapacityLb ?? null,
    higherIsBetter: true,
  },
  {
    key: 'horsepower',
    label: msg('Power'),
    provenanceKey: 'engine.horsepower',
    getValue: (car) =>
      car.engine.horsepower != null
        ? t('{hp} hp', { hp: car.engine.horsepower })
        : UNAVAILABLE_LABEL,
    getNumeric: (car) => car.engine.horsepower ?? null,
    higherIsBetter: true,
    bar: true,
  },
  {
    key: 'torque',
    label: msg('Torque'),
    provenanceKey: 'engine.torque',
    getValue: (car) =>
      car.engine.torque != null
        ? t('{torque} lb-ft', { torque: car.engine.torque })
        : UNAVAILABLE_LABEL,
    getNumeric: (car) => car.engine.torque ?? null,
    higherIsBetter: true,
  },
  {
    key: 'zeroToSixty',
    label: msg('0–60 mph'),
    provenanceKey: 'performance.zeroToSixty',
    getValue: (car, dash) => {
      if (dash.zeroToSixty) return `~${fmtDecimal(dash.zeroToSixty.value, 1)} s`;
      if (car.performance?.zeroToSixty) return `${fmtDecimal(car.performance.zeroToSixty, 1)} s`;
      return UNAVAILABLE_LABEL;
    },
    getNumeric: (car, dash) => dash.zeroToSixty?.value ?? car.performance?.zeroToSixty ?? null,
    higherIsBetter: false,
    isEstimatedRow: true,
  },
  {
    key: 'engine',
    label: msg('Engine'),
    getValue: (car) => formatEngineForDetail(car.engine),
  },
  {
    key: 'transmission',
    label: msg('Gearbox'),
    getValue: (car) => formatTransmissionLabel(car.transmission),
  },
  { key: 'driveType', label: msg('Drive'), getValue: (car) => car.driveType },
  { key: 'fuelType', label: msg('Fuel'), getValue: (car) => formatCarFuelLabel(car) },
  { key: 'bodyStyle', label: msg('Body'), getValue: (car) => bodyLabel(car.bodyStyle) },
  // Counts for the model year, not this configuration; not ranked, as a
  // count unadjusted for sales says little about one car against another.
  {
    key: 'recalls',
    label: msg('Recalls in Canada'),
    hint: msg('Transport Canada, model year'),
    getValue: (car, dash) =>
      dash.recalls
        ? String(
            splitRecalls(dash.recalls, {
              fuelType: car.engine.fuelType,
              mildHybrid: car.engine.mildHybrid,
            }).applies.length,
          )
        : UNAVAILABLE_LABEL,
    getSub: (car, dash) => {
      if (!dash.recalls) return null;
      const { other } = splitRecalls(dash.recalls, {
        fuelType: car.engine.fuelType,
        mildHybrid: car.engine.mildHybrid,
      });
      return other.length ? t('+{n} for other versions', { n: other.length }) : null;
    },
  },
  {
    key: 'complaints',
    label: msg('Owner complaints'),
    hint: msg('NHTSA, model year'),
    getValue: (_car, dash) =>
      dash.complaints ? fmtNumber(dash.complaints.complaints) : UNAVAILABLE_LABEL,
  },
  {
    key: 'complaintPart',
    label: msg('Complained of most'),
    hint: msg('NHTSA, by part'),
    getValue: (_car, dash) => {
      const top = dash.complaints?.parts[0];
      return top ? `${complaintPart(top[0])} (${fmtNumber(top[1])})` : UNAVAILABLE_LABEL;
    },
  },
  {
    key: 'theft',
    label: msg('Most stolen in Canada'),
    hint: msg('Équité Association, top 10'),
    getValue: (_car, dash) =>
      dash.theft
        ? t('{rank} in {year}', { rank: ordinal(dash.theft.rank, wording), year: dash.theft.year })
        : t('Not in the top 10'),
  },
  {
    key: 'co2',
    label: msg('CO₂'),
    provenanceKey: 'epa.co2',
    getValue: (car) =>
      car.epa?.co2 != null ? `${Math.round(car.epa.co2 / 1.609344)} g/km` : UNAVAILABLE_LABEL,
    getNumeric: (car) => car.epa?.co2 ?? null,
    higherIsBetter: false,
  },
  {
    key: 'country',
    // The make's home, not where this car was built: a Canadian RAV4 or
    // CR-V comes from Ontario.
    label: msg('Brand origin'),
    hint: msg('Where the make is from, not where it was built'),
    getValue: (car) => car.countryOfOrigin || UNAVAILABLE_LABEL,
  },
];

/** The table's columns, which the names bar over it repeats. */
const LABEL_COL = 'w-23 sm:w-40';
const CAR_COL = 'w-34 sm:w-auto';

export default function Compare() {
  // "/compare/toyota-rav4-vs-honda-cr-v": two models head to head.
  const { pair } = useParams<{ pair?: string }>();
  const navigate = useNavigate();
  const [loadedVs, setVs] = useState<VsPage | null>(null);
  const vs = pair ? loadedVs : null;
  const loadedPair = useRef<string | null>(null);
  const vsLine = vs
    ? t(
        '{first} and {second} side by side: fuel use, NHTSA crash ratings, recalls in Canada, owner complaints and running costs, from public records.',
        {
          first: `${vs.cars[0].year} ${vs.cars[0].label}`,
          second: `${vs.cars[1].year} ${vs.cars[1].label}`,
        },
      )
    : '';
  usePageMeta(
    vs ? vsTitle(vs) : t('Compare'),
    vs
      ? // In English, the differences that lead, as the server rendered them for search engines.
        locale() === 'en'
        ? vsDescription([vs.cars[0], vs.cars[1]], vsLine)
        : vsLine
      : t(
          'Up to five cars side by side: fuel use, crash ratings, recalls in Canada, complaints and theft, from the public records.',
        ),
  );
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    comparedCars,
    removeCarFromComparison,
    clearComparison,
    replaceComparison,
    addCarToComparison,
  } = useCarStore();
  const [dashboards, setDashboards] = useState<CarDashboard[]>([]);
  const [loading, setLoading] = useState(false);
  // What went wrong, and what Try again asks for again: the cars an address
  // names, or the records of the cars here.
  const [loadError, setLoadError] = useState<{
    message: string;
    retry?: 'link' | 'records';
  } | null>(null);
  const [linkAttempt, setLinkAttempt] = useState(0);
  const [recordsAttempt, setRecordsAttempt] = useState(0);
  // The list on hand when a link's cars did not come. Till it changes, the
  // link's address stays: written over, a reload or a retry had nothing left.
  const linkFailedWith = useRef<string | null>(null);
  const [urlHydrated, setUrlHydrated] = useState(false);
  const [picking, setPicking] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [onlyDifferences, setOnlyDifferences] = useState(false);
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const tableHeadRef = useRef<HTMLTableSectionElement>(null);
  const region = useRegionStore((s) => s.region);
  const ownKm = useRegionStore((s) => s.annualKm);

  const comparedIds = useMemo(() => comparedCars.map((c) => c.id).join(','), [comparedCars]);

  useEffect(() => {
    let cancelled = false;
    if (pair) {
      if (loadedPair.current === pair.toLowerCase()) return;
      setUrlHydrated(false);
      setLoadError(null);
      api
        .getVsPage(pair)
        .then(async (page) => {
          const cars = await api.compareCars(page.cars.map((car) => car.carId));
          if (cancelled) return;
          loadedPair.current = page.path.slice('/compare/'.length);
          setVs(page);
          replaceComparison(cars);
          // One address per pair: the match-up's own order.
          if (page.path !== `/compare/${pair}`) navigate(page.path, { replace: true });
        })
        .catch(() => {
          if (!cancelled)
            setLoadError({ message: t('Could not load these two models.'), retry: 'link' });
        })
        .finally(() => {
          if (!cancelled) setUrlHydrated(true);
        });
      return () => {
        cancelled = true;
      };
    }
    // Leaving a match-up for its edited list: the cars are already here.
    const fromVs = loadedPair.current != null;
    loadedPair.current = null;
    const urlIds = parseCompareIds(searchParams.get('cars'));
    if (urlIds.length === 0 || (fromVs && formatCompareIds(urlIds) === comparedIds)) {
      setUrlHydrated(true);
      return;
    }
    api
      .compareCars(urlIds)
      .then((cars) => {
        if (!cancelled) replaceComparison(cars);
      })
      .catch(() => {
        if (cancelled) return;
        linkFailedWith.current = formatCompareIds(comparedCars.map((c) => c.id));
        setLoadError({
          message: t('Could not load the cars in this compare link.'),
          retry: 'link',
        });
      })
      .finally(() => {
        if (!cancelled) setUrlHydrated(true);
      });
    return () => {
      cancelled = true;
    };
    // Hydrate from the URL once per mount, or per match-up. Store changes
    // write back below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pair, linkAttempt]);

  useEffect(() => {
    if (!urlHydrated) return;
    const next = formatCompareIds(comparedCars.map((c) => c.id));
    if (linkFailedWith.current !== null) {
      if (next === linkFailedWith.current) return;
      linkFailedWith.current = null;
    }
    if (pair) {
      // A car added to or taken from a match-up makes it a list of one's own.
      if (!vs || next === formatCompareIds(vs.cars.map((car) => car.carId))) return;
      navigate(next ? `/compare?cars=${next}` : '/compare', { replace: true });
      return;
    }
    const current = searchParams.get('cars') || '';
    if (next === current) return;
    setSearchParams(next ? { cars: next } : {}, { replace: true });
  }, [comparedCars, urlHydrated, searchParams, setSearchParams, pair, vs, navigate]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2000);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (comparedCars.length === 0) {
      setDashboards([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    Promise.all(comparedCars.map((c) => api.getCarDashboard(c.id, region, ownKm)))
      .then((rows) => {
        if (!cancelled) setDashboards(rows);
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError({ message: t('Could not load full comparison data.'), retry: 'records' });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [comparedIds, comparedCars, region, ownKm, recordsAttempt]);

  const dashboardById = useMemo(() => {
    const map = new Map<string, CarDashboard>();
    for (const d of dashboards) map.set(d.car.id, d);
    return map;
  }, [dashboards]);

  const urlHasCars = parseCompareIds(searchParams.get('cars')).length > 0;

  // A car found by name, into the comparison; the URL follows.
  const addFound = (car: CarSpecs) => {
    const result = addCarToComparison(car);
    if (!result.ok) setToast(result.message);
    else setAdding(false);
  };

  // A match-up's cars, straight into the comparison; the URL follows.
  const pickMatchup = async (matchup: Matchup) => {
    setLoadError(null);
    setPicking(matchup.label);
    try {
      replaceComparison(await api.compareCars(matchup.cars.map((car) => car.carId)));
    } catch {
      setLoadError({ message: t('Could not load those cars. Try again.') });
    } finally {
      setPicking(null);
    }
  };

  const retryLoad = () => {
    if (loadError?.retry === 'link') {
      setUrlHydrated(false);
      setLinkAttempt((n) => n + 1);
    } else {
      setRecordsAttempt((n) => n + 1);
    }
    setLoadError(null);
  };

  // Must run before any early return — Rules of Hooks.
  const diff = useMemo(() => differentiateCars(comparedCars), [comparedCars]);

  if (!urlHydrated && (urlHasCars || pair)) {
    return <LoadingScreen label={t('Loading comparison')} />;
  }

  if (comparedCars.length === 0) {
    return (
      <div className="bg-black text-white">
        <div className="page-wrap section-y max-w-3xl">
          <h1 className="page-title mb-3">{t('Compare')}</h1>
          <p className="text-[15px] text-zinc-300 mb-8 max-w-xl leading-relaxed">
            {t(
              'Put up to five cars side by side: what each costs to buy and to run, what it burns, and how NHTSA rated it. Add cars from any search result or car page.',
            )}
          </p>
          {loadError?.retry && (
            <div className="mb-8 max-w-xl">
              <LoadFailed message={loadError.message} onRetry={retryLoad} />
            </div>
          )}
          <div className="mb-8 max-w-xl">
            <AddCarSearch label={t('Start with a name')} onAdd={addFound} />
          </div>
          <h2 className="eyebrow mb-3">{t('Or a popular match-up')}</h2>
          {loadError && !loadError.retry && (
            <p role="alert" className="text-sm text-red-300 mb-3">
              {loadError.message}
            </p>
          )}
          <div className="mb-8">
            <Matchups onPick={(matchup) => void pickMatchup(matchup)} picking={picking} />
          </div>
        </div>
      </div>
    );
  }

  const pairs = comparedCars.map((car) => ({
    car,
    dashboard: dashboardById.get(car.id),
  }));

  const shownSpecs = [...ALL_SPECS]
    .sort((a, b) => rowRank(a.key) - rowRank(b.key))
    .filter((spec) =>
      pairs.some(
        ({ car, dashboard }) => dashboard && !isUnavailable(spec.getValue(car, dashboard)),
      ),
    );
  // Rows where every car reads the same say nothing about choosing between them.
  const differs = (spec: SpecRow) =>
    new Set(
      pairs.map(({ car, dashboard }) =>
        dashboard ? String(spec.getValue(car, dashboard)).trim().toLowerCase() : '…',
      ),
    ).size > 1;
  const sameCount = pairs.length > 1 ? shownSpecs.filter((spec) => !differs(spec)).length : 0;
  const specs = onlyDifferences && sameCount > 0 ? shownSpecs.filter(differs) : shownSpecs;

  const bestByRow = new Map<string, number>();
  const barMaxByRow = new Map<string, number>();
  if (pairs.length > 1 && !loading) {
    for (const spec of specs) {
      // "Best" is for what was measured, not for the cheapest estimate.
      if (!spec.getNumeric || ESTIMATE_ROWS.has(spec.key)) continue;
      const loaded = pairs.filter((p) => p.dashboard);
      // Units of the cars with a figure: a pickup with no trunk on file does
      // not stop two sedans' trunks from being compared.
      const units = loaded
        .filter((p) => spec.getNumeric!(p.car, p.dashboard!) != null)
        .map((p) => spec.unitOf?.(p.car));
      if (spec.unitOf && new Set(units).size > 1) continue;
      const values = loaded
        .map((p) => spec.getNumeric!(p.car, p.dashboard!))
        .filter((v): v is number => v != null);
      if (values.length < 2) continue;
      if (spec.bar) barMaxByRow.set(spec.key, Math.max(...values));
      const sorted = [...values].sort((a, b) => (spec.higherIsBetter ? b - a : a - b));
      const [best, next] = sorted;
      // "Best" only where it is ahead by enough to matter: 203 hp against 200,
      // or 7.6 L/100 km against 7.8, crowned a winner nobody would notice.
      if (best !== next && Math.abs(best - next) / Math.abs(next || 1) >= 0.05) {
        bestByRow.set(spec.key, best);
      }
    }
  }

  const summary = loading ? [] : summarizeComparison(pairs);
  // Two cars: what the thriftier one saves in fuel, a year and over five.
  const saving =
    !loading && pairs.length === 2
      ? fuelSavingBetween(pairs[0].car, pairs[1].car, costAssumptions(region, ownKm))
      : null;

  function resolveProvenance(dashboard: CarDashboard, spec: SpecRow) {
    if (!spec.provenanceKey) return null;
    if (spec.provenanceKey === 'performance.zeroToSixty' && dashboard.zeroToSixty) {
      return dashboard.zeroToSixty.method === 'actual' ? 'curated' : 'estimated';
    }
    if (spec.provenanceKey === 'epa.co2' || spec.provenanceKey === 'epa.rangeMiles') {
      return fieldProvenanceSource(dashboard, spec.provenanceKey) ?? 'epa';
    }
    return fieldProvenanceSource(dashboard, spec.provenanceKey);
  }

  return (
    <div className="bg-black text-white">
      <StatusToast message={toast} />
      <div className="border-b border-zinc-900">
        <div className="page-wrap py-4 sm:py-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h1
                className={`display-text pb-1 ${vs ? 'text-3xl sm:text-5xl' : 'text-4xl sm:text-5xl'}`}
              >
                {vs ? vs.label : t('Compare')}
              </h1>
              <p className="text-sm text-zinc-400 mt-0.5">
                {vs?.year
                  ? t('The {year} models, side by side', { year: vs.year })
                  : tp(comparedCars.length, '{count} car', '{count} cars')}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {comparedCars.length < MAX_COMPARE && (
                <button
                  type="button"
                  aria-expanded={adding}
                  onClick={() => setAdding((open) => !open)}
                  className="btn-primary min-h-[40px]! py-2!"
                >
                  {t('+ Add a car')}
                </button>
              )}
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(window.location.href);
                    setToast(t('Compare link copied'));
                  } catch {
                    setToast(t('Copy the URL from the address bar'));
                  }
                }}
                className="btn-secondary min-h-[40px]! py-2!"
              >
                {t('Copy link')}
              </button>
              <button
                type="button"
                onClick={clearComparison}
                className="btn-ghost min-h-[40px] hover:text-red-300!"
              >
                {t('Clear all')}
              </button>
            </div>
          </div>
          {loadError?.retry ? (
            <div className="mt-4">
              <LoadFailed message={loadError.message} onRetry={retryLoad} />
            </div>
          ) : (
            loadError && <p className="text-sm text-amber-300/90 mt-3">{loadError.message}</p>
          )}
          {adding && comparedCars.length < MAX_COMPARE && (
            <div className="mt-4 max-w-xl">
              <AddCarSearch
                autoFocus
                onAdd={addFound}
                addedIds={comparedCars.map((car) => car.id)}
              />
            </div>
          )}
        </div>
      </div>

      <div className="page-wrap section-y-tight pb-12 sm:pb-16">
        {loading ? (
          <LoadingScreen label={t('Loading comparison')} />
        ) : (
          <div className="max-w-7xl mx-auto min-w-0">
            {comparedCars.length === 1 && (
              <CompareSuggestions
                car={comparedCars[0]}
                onAdd={addFound}
                onSearch={() => {
                  setAdding(true);
                  window.scrollTo({ top: 0 });
                }}
              />
            )}
            {summary.length > 0 && (
              <section className="mb-6 sm:mb-8 pb-5 sm:pb-6 border-b border-zinc-800">
                <h2 className="eyebrow mb-3">{t('In short')}</h2>
                {/* A card a car, side by side as the cars are below. */}
                <ul
                  className={`grid grid-cols-1 gap-2 ${summary.length >= 3 ? 'md:grid-cols-3' : summary.length === 2 ? 'md:grid-cols-2' : ''}`}
                >
                  {summary.map((line) => (
                    <li
                      key={line.carId}
                      className="spotlight border border-white/10 bg-zinc-950/70 p-4 leading-snug"
                    >
                      <p className="font-semibold text-white text-[15px]">{line.name}</p>
                      <p className="text-zinc-300 text-sm mt-1">{line.sentence}</p>
                      {line.watch && (
                        <p className="text-[13px] text-amber-300/90 mt-2 pt-2 border-t border-white/5">
                          {t('Watch for: {watch}', { watch: line.watch })}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
                {diff.axes.length > 0 && (
                  <p className="text-[13px] text-zinc-400 mt-4">{diff.axes.join(' · ')}</p>
                )}
                {saving && (
                  <p className="text-sm text-zinc-300 mt-3 leading-relaxed max-w-3xl">
                    {savingSentence(saving, regionName(region), null)}
                  </p>
                )}
              </section>
            )}
            <CompareDials cars={pairs.map(({ car }) => car)} />
            {/* A phone shows the label column and two cars at once; more scroll sideways
                with the labels pinned. It used to cut the second car off mid-word. */}
            {sameCount > 0 && (
              <div className="flex flex-wrap items-center gap-3 mb-3">
                <button
                  type="button"
                  aria-pressed={onlyDifferences}
                  onClick={() => setOnlyDifferences((v) => !v)}
                  className={`chip ${onlyDifferences ? 'chip-on' : ''}`}
                >
                  {t('Only what differs')}
                </button>
                <span className="text-xs text-zinc-500">
                  {onlyDifferences
                    ? tp(
                        sameCount,
                        '{count} row that reads the same is hidden.',
                        '{count} rows that read the same are hidden.',
                        { count: sameCount },
                      )
                    : tp(
                        sameCount,
                        '{count} row reads the same for every car.',
                        '{count} rows read the same for every car.',
                        { count: sameCount },
                      )}
                </span>
              </div>
            )}
            <CompareNamesBar
              cars={pairs.map(({ car }) => car)}
              headRef={tableHeadRef}
              scrollRef={tableScrollRef}
              labelColClass={LABEL_COL}
              carColClass={CAR_COL}
            />
            <div
              ref={tableScrollRef}
              className="overflow-x-auto -mx-4 sm:mx-0 overscroll-x-contain"
            >
              <table className="w-full border-collapse table-fixed min-w-full">
                <colgroup>
                  <col className={LABEL_COL} />
                  {pairs.map(({ car }) => (
                    <col key={car.id} className={CAR_COL} />
                  ))}
                </colgroup>
                <thead ref={tableHeadRef}>
                  <tr className="border-b border-zinc-700">
                    <th className="sticky left-0 z-10 bg-black px-3 sm:px-4 py-3 text-left align-bottom">
                      <span className="sr-only">{t('Spec')}</span>
                    </th>
                    {pairs.map(({ car }) => (
                      <th
                        key={car.id}
                        className="px-2 sm:px-4 py-3 border-l border-zinc-800 align-top text-left sm:text-center font-normal"
                      >
                        <Link to={`/car/${car.id}`} className="block group/col">
                          <div className="aspect-video mb-3 overflow-hidden max-w-[140px] sm:max-w-[240px] sm:mx-auto border border-white/10 shadow-[0_24px_48px_-24px_rgb(0_0_0/0.95)]">
                            <CarImage car={car} compact sizes="240px" />
                          </div>
                          <h2 className="text-sm sm:text-base font-semibold text-white leading-snug group-hover/col:underline underline-offset-4 decoration-zinc-600 wrap-break-word">
                            {car.year} {car.make} {displayModelLabel(car)}
                          </h2>
                          {displayListingSubtitle(car) && (
                            <p className="text-xs text-zinc-400 mt-0.5 line-clamp-2">
                              {displayListingSubtitle(car)}
                            </p>
                          )}
                        </Link>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 sm:justify-center">
                          <CarPhotoButton
                            car={car}
                            label={t('Photo')}
                            className="min-h-[36px] text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => removeCarFromComparison(car.id)}
                            className="min-h-[36px] text-xs text-zinc-400 hover:text-red-300 transition-colors"
                            aria-label={t('Remove the {year} {make} {model}', {
                              year: car.year,
                              make: car.make,
                              model: displayModelLabel(car),
                            })}
                          >
                            {t('Remove')}
                          </button>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {specs.map((spec, index) => {
                    const estimate = ESTIMATE_ROWS.has(spec.key);
                    const group = groupOf(spec.key);
                    const startsGroup = index === 0 || groupOf(specs[index - 1].key) !== group;
                    return (
                      <Fragment key={spec.key}>
                        {startsGroup && (
                          // On paper, a group's name goes to the page with its rows.
                          <tr className="border-b border-zinc-800 print:break-after-avoid">
                            <th
                              colSpan={pairs.length + 1}
                              scope="colgroup"
                              className="sticky left-0 bg-black px-3 sm:px-4 pt-6 pb-2.5 text-left font-normal"
                            >
                              <span className="flex flex-wrap items-center gap-x-4 gap-y-2">
                                <span className="eyebrow">{t(group)}</span>
                                {estimate && (
                                  <>
                                    <span className="text-xs text-zinc-500">
                                      {t('Model figures in CAD, not quotes')}
                                    </span>
                                    <RegionSelect />
                                  </>
                                )}
                              </span>
                            </th>
                          </tr>
                        )}
                        <tr className="border-b border-zinc-900">
                          <th
                            scope="row"
                            className="sticky left-0 z-10 bg-black border-r border-zinc-800 px-3 sm:px-4 py-3 text-left font-normal align-top"
                          >
                            <span className="block text-[13px] text-zinc-300 leading-snug">
                              {t(spec.label)}
                            </span>
                            {spec.hint && (
                              <span className="hidden sm:block text-xs text-zinc-500 mt-0.5">
                                {t(spec.hint)}
                              </span>
                            )}
                          </th>
                          {pairs.map(({ car, dashboard }) => {
                            if (!dashboard) {
                              return (
                                <td
                                  key={car.id}
                                  className="px-2 sm:px-4 py-3 border-l border-zinc-800 text-zinc-400 text-xs"
                                >
                                  …
                                </td>
                              );
                            }
                            const best = bestByRow.get(spec.key);
                            const numeric = spec.getNumeric?.(car, dashboard) ?? null;
                            const isBest = best != null && numeric != null && numeric === best;
                            const raw = spec.getValue(car, dashboard);
                            const missing = isUnavailable(raw);
                            const sub = missing ? null : spec.getSub?.(car, dashboard);
                            const prov = resolveProvenance(dashboard, spec);
                            return (
                              <td
                                key={car.id}
                                className={`px-2 sm:px-4 py-3 border-l border-zinc-800 align-top sm:text-center ${
                                  isBest && !missing ? 'compare-win' : ''
                                }`}
                              >
                                {missing ? (
                                  <span className="text-xs text-zinc-500 italic">
                                    {t('Not on file')}
                                  </span>
                                ) : (
                                  <>
                                    <span
                                      className={`text-sm sm:text-[15px] tabular-nums wrap-break-word ${
                                        isBest ? 'font-bold text-white' : 'text-zinc-100'
                                      }`}
                                    >
                                      {raw}
                                    </span>
                                    {isBest && (
                                      <span className="ml-1.5 inline-block text-xs font-semibold text-accent align-middle">
                                        {t('Best')}
                                      </span>
                                    )}
                                    {spec.key === 'safety' && numeric != null && (
                                      <span className="block mt-1">
                                        <RatingStars stars={numeric} className="w-3 h-3" />
                                      </span>
                                    )}
                                    {sub && (
                                      <span className="block text-xs text-zinc-500 mt-0.5">
                                        {sub}
                                      </span>
                                    )}
                                    {numeric != null && barMaxByRow.get(spec.key) ? (
                                      // The figure's length against the others', for the eye:
                                      // the figures above say it in numbers.
                                      <span
                                        aria-hidden
                                        className="block h-1 mt-2 bg-zinc-900 sm:max-w-40 sm:mx-auto"
                                      >
                                        <span
                                          className={`block h-full ${
                                            isBest ? 'bg-accent' : 'bg-zinc-500'
                                          }`}
                                          style={{
                                            width: `${(numeric / barMaxByRow.get(spec.key)!) * 100}%`,
                                          }}
                                        />
                                      </span>
                                    ) : null}
                                    {prov === 'estimated' &&
                                      !ESTIMATE_ROWS.has(spec.key) &&
                                      !spec.isEstimatedRow && (
                                        <span className="block text-xs text-zinc-500 mt-0.5">
                                          {t('est.')}
                                        </span>
                                      )}
                                  </>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-zinc-500 mt-4 leading-relaxed">
              {rich(
                t(
                  'Values and costs are estimates in CAD for {region}; fuel use and CO₂ are EPA ratings, converted to litres and grams per kilometre. <0>How we estimate</0>',
                  { region: regionName(region) },
                ),
                [
                  (c) => (
                    <Link
                      to="/methodology"
                      className="underline underline-offset-2 hover:text-zinc-300"
                    >
                      {c}
                    </Link>
                  ),
                ],
              )}
            </p>
          </div>
        )}
        {vs && vs.related.length > 0 && (
          <nav aria-labelledby="more-matchups" className="mt-10">
            <h2 id="more-matchups" className="eyebrow mb-3">
              {t('More match-ups')}
            </h2>
            <ul className="flex flex-wrap gap-2">
              {vs.related.map((other) => (
                <li key={other.path}>
                  <Link to={other.path} className="chip inline-flex">
                    {other.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
    </div>
  );
}
