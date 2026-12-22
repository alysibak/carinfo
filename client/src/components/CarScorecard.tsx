import { Link } from 'react-router-dom';
import type { CarDashboard } from '../types/car.types';
import { buildKeyFigures, type KeyFigure } from '../utils/keyFigures';
import { beforeYouBuy } from '../utils/beforeYouBuy';
import { complaintPart } from '../utils/recalls';
import { litres, luggageLabel } from '../utils/space';
import { volumeVsClass } from '../utils/size';
import { splitRecalls } from '@carinfo/shared/recall-scope';
import { areaOfPart } from '@carinfo/shared/problem-areas';
import RatingStars from './RatingStars';
import Gauge, { SegmentMeter, type GaugeTone } from './Gauge';
import { fmtNumber } from '../i18n/format';
import { t, tp } from '../i18n';

type Tone = 'good' | 'bad' | 'even';

interface Cell {
  key: string;
  label: string;
  value: string;
  unit?: string;
  stars?: number;
  /** The verdict, in a word or three and a colour: what a reader takes away. */
  grade?: { word: string; tone: Tone };
  detail?: string;
  /** Where the page says more. */
  href: string;
  /** Who measured it: "EPA", "NHTSA", or an estimate. */
  source?: string;
  /** A dial: the car's figure against its class's middle. */
  dial?: { car: number; typical: number; tone: GaugeTone; label: string };
  /** A bar meter: the model year's place among its years. */
  meter?: { position: number; of: number; tone: GaugeTone; label: string };
  /** One mark a recall. */
  pips?: number;
}

/** "9.3", "182": a class's middle as the figure beside it is written. */
const typicalFigure = (n: number) => (Number.isInteger(n) ? fmtNumber(n) : n.toFixed(1));

function dialFor(
  scale: { car: number; typical: number } | undefined,
  tone: GaugeTone,
  car: string,
  unit: string | undefined,
): Cell['dial'] {
  if (!scale || !(scale.typical > 0)) return undefined;
  return {
    car: scale.car,
    typical: scale.typical,
    tone,
    label: t('Against its class: {car}, typical {typical}', {
      car: [car, unit].filter(Boolean).join(' '),
      typical: [typicalFigure(scale.typical), unit].filter(Boolean).join(' '),
    }),
  };
}

const TONE: Record<Tone, string> = {
  good: 'text-accent',
  bad: 'text-amber-300',
  even: 'text-zinc-300',
};

const SOURCE: Partial<Record<NonNullable<KeyFigure['source']>, string>> = {
  epa: 'EPA',
  nrcan: 'NRCan',
  nhtsa: 'NHTSA',
  estimated: 'est.',
};

/** Shorter names for the parts owners complain of, in a line. */
const SHORT_PARTS: Record<string, string> = {
  'transmission and drivetrain': 'transmission',
  'engine and cooling': 'engine',
  'fuel and propulsion system': 'fuel system',
  'body and frame': 'body',
};

function figureCell(figure: KeyFigure, href: string): Cell {
  const tone = figure.comparison?.tone;
  // Fuel use is better or worse; power and the rest are facts, in grey.
  const graded = figure.id === 'fuel' || figure.id === 'energy';
  const dialTone: GaugeTone =
    graded && tone ? (tone === 'better' ? 'good' : tone === 'worse' ? 'bad' : 'even') : 'neutral';
  return {
    dial: dialFor(figure.scale, dialTone, figure.value, figure.unit),
    key: figure.id,
    label: figure.label,
    value: figure.value,
    unit: figure.unit,
    stars: figure.stars,
    grade:
      graded && tone
        ? tone === 'better'
          ? { word: t('Better than average'), tone: 'good' }
          : tone === 'worse'
            ? { word: t('Worse than average'), tone: 'bad' }
            : { word: t('About average'), tone: 'even' }
        : undefined,
    detail: figure.comparison?.text ?? figure.detail,
    href,
    source: figure.source ? SOURCE[figure.source] : undefined,
  };
}

/** The crash rating as a verdict: five stars is the top; three or fewer, below most cars. */
function safetyCell(figure: KeyFigure): Cell {
  const stars = figure.stars;
  return {
    ...figureCell(figure, '#safety'),
    label: t('Crash rating'),
    unit: stars ? undefined : figure.unit,
    value: stars ? String(stars) : figure.value,
    grade: figure.missing
      ? undefined
      : stars! >= 5
        ? { word: t('Top rating'), tone: 'good' }
        : stars! >= 4
          ? { word: t('One star short of the top'), tone: 'even' }
          : { word: t('Below most cars'), tone: 'bad' },
  };
}

function complaintsCell(dashboard: CarDashboard): Cell | null {
  const { complaints, complaintRank, car, yearStanding: standing } = dashboard;
  if (!complaints) return null;
  const count = complaints.complaints;
  const parts = complaints.parts
    .slice(0, 2)
    .map(([part]) => complaintPart(part).toLowerCase())
    .map((part) => SHORT_PARTS[part] ?? part);
  const recent = car.year >= new Date().getFullYear() - 2;
  let grade: Cell['grade'];
  if (count === 0) grade = { word: t('None on file'), tone: 'good' };
  // The model page's verdict first, so the two pages say the same of a year.
  else if (standing === 'avoid') grade = { word: t('A year to watch out for'), tone: 'bad' };
  else if (standing === 'best') grade = { word: t('One of its best bets'), tone: 'good' };
  else if (standing === 'too-new') grade = { word: t('Too soon to tell'), tone: 'even' };
  else if (complaintRank && complaintRank.of >= 4) {
    const { position, of } = complaintRank;
    const worst = position <= Math.max(1, Math.round(of * 0.2));
    // Near the top of the count but not one the verdict warns of: said evenly.
    if (worst && standing) grade = { word: t('More than most years'), tone: 'even' };
    else if (worst)
      grade = {
        word: position === 1 ? t('Its model’s worst year') : t('Among its model’s worst years'),
        tone: 'bad',
      };
    else if (recent) grade = { word: t('Too soon to tell'), tone: 'even' };
    else if (position > of * 0.6) grade = { word: t('Fewer than most years'), tone: 'good' };
    else grade = { word: t('About average for the model'), tone: 'even' };
  }
  const mostAbout =
    count > 0 && parts.length
      ? t('Most about the {parts}', {
          parts:
            parts.length > 1
              ? t('{head} and {tail}', { head: parts[0], tail: parts[1] })
              : parts[0],
        })
      : null;
  // Its engine or gearbox new that year (EPA's listings), beside complaints
  // mostly about that part: as the model page says it of the year.
  const area = complaints.parts[0] ? areaOfPart(complaints.parts[0][0])?.slug : undefined;
  const fresh = dashboard.newThisYear ?? [];
  const firstYear =
    area === 'engine' && fresh.includes('engine')
      ? t('first year of this engine')
      : area === 'transmission' && fresh.includes('gearbox')
        ? t('first year of this gearbox')
        : null;
  return {
    key: 'complaints',
    label: t('Owner complaints'),
    value: fmtNumber(count),
    grade,
    detail: [mostAbout, firstYear].filter(Boolean).join(' · ') || undefined,
    href: '#complaints',
    source: 'NHTSA',
    meter:
      complaintRank && complaintRank.of >= 4 && count > 0
        ? {
            // Twenty segments at most: a long-lived model's years squeezed to fit.
            position: Math.max(
              1,
              Math.ceil(
                (complaintRank.position * Math.min(complaintRank.of, 20)) / complaintRank.of,
              ),
            ),
            of: Math.min(complaintRank.of, 20),
            tone: grade?.tone ?? 'even',
            label: t('Year {position} of {of} by owner complaints, most first', {
              position: complaintRank.position,
              of: complaintRank.of,
            }),
          }
        : undefined,
  };
}

function spaceCell(dashboard: CarDashboard): Cell | null {
  const { car, classComparison: cls } = dashboard;
  const luggage = cls?.luggage;
  if (!luggage || !cls) return null;
  const trunk = luggageLabel(car.bodyStyle) === t('Trunk');
  const ratio = luggage.car / luggage.median;
  return {
    key: 'space',
    label: trunk ? t('Trunk') : t('Cargo space'),
    value: fmtNumber(litres(luggage.car)),
    unit: 'L',
    grade:
      ratio >= 1.1
        ? { word: t('Bigger than average'), tone: 'good' }
        : ratio <= 0.9
          ? { word: t('Smaller than average'), tone: 'bad' }
          : { word: t('About average'), tone: 'even' },
    detail: volumeVsClass(trunk ? 'trunk' : 'cargo', luggage, cls.className),
    href: '#size',
    source: 'EPA',
    dial: dialFor(
      { car: litres(luggage.car), typical: litres(luggage.median) },
      ratio >= 1.1 ? 'good' : ratio <= 0.9 ? 'bad' : 'even',
      fmtNumber(litres(luggage.car)),
      'L',
    ),
  };
}

function recallsCell(dashboard: CarDashboard): Cell | null {
  const { car, recalls } = dashboard;
  if (!recalls) return null;
  const { applies } = splitRecalls(recalls, {
    fuelType: car.engine.fuelType,
    mildHybrid: car.engine.mildHybrid,
  });
  return {
    key: 'recalls',
    label: t('Recalls in Canada'),
    value: fmtNumber(applies.length),
    grade: applies.length
      ? { word: t('Check they were done'), tone: 'even' }
      : { word: t('None on file'), tone: 'good' },
    detail: applies.length
      ? tp(
          applies.length,
          'Ask for proof it was fixed, or check the VIN with the maker.{elsewhere}',
          'Ask for proof they were fixed, or check the VIN with the maker.{elsewhere}',
          { elsewhere: '' },
        )
      : undefined,
    href: '#recalls',
    source: 'Transport Canada',
    pips: applies.length,
  };
}

/** The last cell takes the rest of its row, on a phone's two columns and a desktop's four. */
function spanClass(index: number, count: number): string {
  if (index !== count - 1) return '';
  const phone = count % 2 === 1 ? 'col-span-2' : '';
  const rest = count % 4;
  const desk =
    rest === 1 ? 'lg:col-span-4' : rest === 2 ? 'lg:col-span-3' : rest === 3 ? 'lg:col-span-2' : '';
  return `${phone} ${desk || 'lg:col-span-1'}`;
}

/**
 * What a car is like, first: what it uses and costs a year, how it crashed,
 * what owners complain of, its power and room, and its recalls, each with a
 * verdict against its class in plain words and a link to the detail. Then
 * what is worth checking before buying: an open investigation, a maker's
 * free repair, a place on the most-stolen list.
 */
export default function CarScorecard({
  dashboard,
  fuelCost,
}: {
  dashboard: CarDashboard;
  fuelCost?: Parameters<typeof buildKeyFigures>[1];
}) {
  const figures = buildKeyFigures(dashboard, fuelCost, 9);
  const byId = (id: KeyFigure['id']) => figures.find((figure) => figure.id === id);
  const cls = dashboard.classComparison;

  const cells: Cell[] = [];
  const add = (cell: Cell | null | undefined) => {
    if (cell) cells.push(cell);
  };
  const range = byId('range');
  if (range) add(figureCell(range, '#costs'));
  const use = byId('fuel') ?? byId('energy');
  if (use) add(figureCell(use, '#costs'));
  const cost = byId('fuelCost');
  if (cost) add(figureCell(cost, '#costs'));
  const safety = byId('safety');
  if (safety) add(safetyCell(safety));
  add(complaintsCell(dashboard));
  const power = byId('power');
  if (power) add(figureCell(power, '#size'));
  add(spaceCell(dashboard));
  // A family's next questions, where the maker says: seats, and what it tows.
  const towing = byId('towing');
  if (towing) add(figureCell(towing, '#size'));
  const seats = byId('seats');
  if (seats && cells.length < 7) add(figureCell(seats, '#size'));
  add(recallsCell(dashboard));

  const checks = beforeYouBuy(dashboard).filter(
    (item) => item.key === 'investigation' || item.key === 'fixes' || item.key === 'theft',
  );
  if (!cells.length) return null;

  return (
    <section aria-labelledby="car-scorecard">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 mb-3">
        <h2 id="car-scorecard" className="eyebrow">
          {t('At a glance')}
        </h2>
        {cls && (cls.fuel || cls.horsepower) && (
          <p className="text-xs text-zinc-500">
            {t('Against {count} other {class} models, {min}–{max}', {
              count: cls.models,
              class: cls.className.charAt(0).toLowerCase() + cls.className.slice(1),
              min: cls.years.min,
              max: cls.years.max,
            })}
          </p>
        )}
      </div>

      <ul className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-white/[0.08] border border-white/10 shadow-[0_30px_60px_-30px_rgb(0_0_0/0.9)]">
        {cells.map((cell, index) => (
          <li key={cell.key} className={`min-w-0 ${spanClass(index, cells.length)}`}>
            <a
              href={cell.href}
              className="group flex flex-col h-full min-w-0 bg-black/80 backdrop-blur-md px-4 py-4 sm:px-5 sm:py-5 hover:bg-zinc-950 transition-colors focus:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/60"
            >
              {/* The source drops under the label where both don't fit: it
                  squeezed "Recalls in Canada" to a word a line on a phone. */}
              <span className="flex flex-wrap items-baseline justify-between gap-x-2">
                <span className="grow text-[13px] text-zinc-300 leading-snug">{cell.label}</span>
                {cell.source && <span className="text-xs text-zinc-500">{cell.source}</span>}
              </span>
              <span className="mt-2 flex flex-wrap items-end justify-between gap-x-3 gap-y-2 min-w-0">
                <span className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1 min-w-0">
                  <span
                    className={`font-semibold tabular-nums tracking-[-0.03em] leading-none wrap-break-word ${
                      cell.value.length > 8
                        ? 'text-xl sm:text-2xl text-zinc-200'
                        : 'text-[1.9rem] sm:text-[2.4rem] text-white'
                    }`}
                  >
                    {cell.value}
                  </span>
                  {cell.unit && <span className="text-sm text-zinc-400">{cell.unit}</span>}
                  {cell.stars != null && (
                    <RatingStars
                      stars={cell.stars}
                      className="w-3.5 h-3.5 sm:w-4 sm:h-4 self-center"
                    />
                  )}
                </span>
                {cell.dial && (
                  <Gauge
                    car={cell.dial.car}
                    typical={cell.dial.typical}
                    tone={cell.dial.tone}
                    label={cell.dial.label}
                    className="w-[4.5rem] sm:w-[5.5rem] shrink-0 -mb-0.5"
                  />
                )}
              </span>
              {cell.meter && (
                <SegmentMeter
                  position={cell.meter.position}
                  of={cell.meter.of}
                  tone={cell.meter.tone}
                  label={cell.meter.label}
                  className="mt-3"
                />
              )}
              {cell.pips ? (
                <span aria-hidden className="mt-3 flex flex-wrap items-center gap-1">
                  {Array.from({ length: Math.min(cell.pips, 12) }, (_, i) => (
                    <span key={i} className="w-2 h-2 bg-zinc-300" />
                  ))}
                  {cell.pips > 12 && (
                    <span className="ml-0.5 text-xs text-zinc-500 tabular-nums">
                      +{cell.pips - 12}
                    </span>
                  )}
                </span>
              ) : null}
              {cell.grade && (
                <span
                  className={`mt-2.5 inline-flex items-center gap-1.5 text-[13px] font-semibold leading-snug ${TONE[cell.grade.tone]}`}
                >
                  <span aria-hidden className="w-1.5 h-1.5 shrink-0 bg-current" />
                  {cell.grade.word}
                </span>
              )}
              {cell.detail && (
                <span className="mt-1 text-xs text-zinc-500 group-hover:text-zinc-400 leading-snug">
                  {cell.detail}
                </span>
              )}
            </a>
          </li>
        ))}
      </ul>

      {checks.length > 0 && (
        <div className="mt-4">
          <h3 className="text-[13px] font-semibold text-amber-300 mb-2">{t('Worth checking')}</h3>
          <ul
            className={`grid grid-cols-1 gap-2 ${checks.length > 1 ? 'md:grid-cols-2' : ''} ${checks.length > 2 ? 'lg:grid-cols-3' : ''}`}
          >
            {checks.map((item) => (
              <li key={item.key} className="min-w-0">
                <a
                  href={item.href}
                  className="group flex items-start gap-3 h-full p-3.5 border border-amber-400/20 bg-amber-400/[0.04] hover:border-amber-400/40 hover:bg-amber-400/[0.08] transition-colors focus:outline-hidden focus-visible:ring-2 focus-visible:ring-accent/60"
                >
                  <span
                    aria-hidden
                    className="mt-0.5 w-5 h-5 shrink-0 border border-amber-400/40 text-amber-300 flex items-center justify-center text-xs font-bold"
                  >
                    !
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-white leading-snug">
                      {item.headline}
                    </span>
                    <span className="block mt-0.5 text-[13px] text-zinc-400 group-hover:text-zinc-300 leading-snug">
                      {item.detail}
                    </span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="mt-3 flex flex-wrap gap-x-5">
        <Link
          to={`/car/${encodeURIComponent(dashboard.car.id)}/checklist`}
          className="inline-flex items-center min-h-[40px] text-[13px] text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700 hover:decoration-zinc-500"
        >
          {t('Checklist to take to the car')}
        </Link>
        <Link
          to={`/car/${encodeURIComponent(dashboard.car.id)}/window-card`}
          className="inline-flex items-center min-h-[40px] text-[13px] text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700 hover:decoration-zinc-500"
        >
          {t('Selling one? Print a window card')}
        </Link>
      </p>
    </section>
  );
}
