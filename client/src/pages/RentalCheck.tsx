import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { decodeVin, getCarDashboard, type VinDecodeResult } from '../services/api';
import { isHttpError } from '../services/http';
import type { CarDashboard, CarSpecs } from '../types/car.types';
import VinProgress from '../components/VinProgress';
import { useOnline } from '../hooks/useOnline';
import { useRegionStore } from '../stores/regionStore';
import { usePageMeta } from '../utils/pageMeta';
import { cleanVinInput } from '../utils/vin';
import { holdVinReader } from '../utils/vinReader';
import { complaintPart, recallHeadline } from '../utils/recalls';
import { rentalVerdict, type RentalRecall, type RentalVerdict } from '../utils/rentalVerdict';
import { locale, t, tp } from '../i18n';
import { rich } from '../i18n/rich';
import { fmtDate, fmtNumber } from '../i18n/format';

const VinScanner = lazy(() => import('../components/VinScanner'));

const CANADA_RECALLS = 'https://recalls-rappels.canada.ca/en';
const CANADA_RECALLS_FR = 'https://recalls-rappels.canada.ca/fr';

const linkClass =
  'text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700 hover:decoration-zinc-400';

type Check =
  | { step: 'idle' }
  | { step: 'checking'; vin: string }
  | {
      step: 'done';
      vin: string;
      decoded: VinDecodeResult;
      car?: CarSpecs;
      dashboard?: CarDashboard;
      verdict?: RentalVerdict;
    }
  | { step: 'failed'; vin: string; reason: 'offline' | 'unreachable' | 'unknown' };

const TONES = {
  stop: { frame: 'border-red-500/70 bg-red-950/30', head: 'text-red-300' },
  park: { frame: 'border-red-500/70 bg-red-950/30', head: 'text-red-300' },
  recalls: { frame: 'border-amber-400/60 bg-amber-500/[0.07]', head: 'text-amber-200' },
  clear: { frame: 'border-accent/60 bg-accent/[0.07]', head: 'text-accent' },
} as const;

/** A recall in a line: its system and fault, what it tells owners, how many it covers. */
function RecallLine({ entry }: { entry: RentalRecall }) {
  const { recall, warning } = entry;
  const headline = recallHeadline(recall.summary);
  return (
    <li className="py-3 border-t border-white/10">
      <p className="text-sm font-semibold text-white">{complaintPart(recall.system)}</p>
      {headline && <p className="mt-0.5 text-sm text-zinc-300 leading-snug">{headline}</p>}
      {warning && (
        <p className="mt-1.5 text-[13px] text-amber-200 leading-snug">
          {warning.conditional ? t('Watch for: ') : t('It tells owners: ')}
          <q>{warning.sentence}</q>
        </p>
      )}
      <p className="mt-1 text-xs tabular-nums text-zinc-500">
        {t('Recall {number}', { number: recall.number })} · {fmtDate(recall.date)}
        {recall.units != null &&
          ` · ${tp(recall.units, '{count} vehicle in Canada', '{count} vehicles in Canada', {
            count: fmtNumber(recall.units),
          })}`}
      </p>
    </li>
  );
}

/** The answer, large: the car, the colour, what to do, and the recalls behind it. */
function Verdict({
  check,
  onAgain,
}: {
  check: Extract<Check, { step: 'done' }>;
  onAgain: () => void;
}) {
  const { decoded, car, dashboard, verdict } = check;
  const [copied, setCopied] = useState(false);
  const name = car
    ? `${car.year} ${dashboard?.modelPage?.label ?? `${car.make} ${car.model}`}`
    : [decoded.year, decoded.make, decoded.model].filter(Boolean).join(' ');

  const copy = () => {
    void navigator.clipboard?.writeText(check.vin).then(() => setCopied(true));
  };

  if (!car || !dashboard || !verdict) {
    // A VIN the records have no car for: a motorcycle, a trailer, a model year not on file.
    return (
      <div className="border-l-4 border-zinc-600 bg-zinc-950 px-5 py-6">
        <p className="text-xs text-zinc-400">{name || check.vin}</p>
        <h2 className="mt-1 text-2xl sm:text-3xl font-bold text-white">
          {t('Not in CarInfo’s records')}
        </h2>
        <p className="mt-2 text-sm text-zinc-300 leading-relaxed max-w-2xl">
          {rich(
            t(
              'CarInfo has no recalls on file for this VIN’s model. Look it up on <0>Transport Canada’s recall site</0>, or ask the counter.',
            ),
            [
              (children) => (
                <a
                  href={locale() === 'fr' ? CANADA_RECALLS_FR : CANADA_RECALLS}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={linkClass}
                >
                  {children}
                </a>
              ),
            ],
          )}
        </p>
        {decoded.other && (
          <Link to={decoded.other.path} className="btn-secondary mt-4">
            {t('Its recalls in Canada')}
          </Link>
        )}
        <button type="button" onClick={onAgain} className="btn-primary mt-4 w-full sm:w-auto">
          {t('Check another car')}
        </button>
      </div>
    );
  }

  const tone = TONES[verdict.tone];
  const count =
    verdict.recalls.length + (verdict.tone === 'stop' || verdict.tone === 'park' ? 1 : 0);
  const headline =
    verdict.tone === 'stop' || verdict.tone === 'park'
      ? t('Ask before you take it')
      : verdict.tone === 'recalls'
        ? tp(count, '{count} recall on file', '{count} recalls on file', { count })
        : t('No recalls on file');
  const body =
    verdict.tone === 'stop'
      ? t(
          'A recall on the {name} tells owners not to drive it until it is repaired. Ask the counter whether this car’s repair was done.',
          { name },
        )
      : verdict.tone === 'park'
        ? t(
            'A recall on the {name} tells owners to park it outside, away from buildings, until it is repaired: a fire risk. Ask the counter whether this car’s repair was done.',
            { name },
          )
        : verdict.tone === 'recalls'
          ? t(
              'Recalls cover some cars of the {name}. Ask the counter whether this car’s were done, or look up its VIN with the maker.',
              { name },
            )
          : t('Transport Canada has no recalls on file for the {name}.', { name });

  return (
    <div className={`border-l-4 px-5 py-6 ${tone.frame}`}>
      <p className="text-xs text-zinc-300">{name}</p>
      <h2 className={`mt-1 text-3xl sm:text-4xl font-bold tracking-[-0.03em] ${tone.head}`}>
        {headline}
      </h2>
      <p className="mt-2 text-[15px] text-zinc-200 leading-relaxed max-w-2xl">{body}</p>

      {(verdict.tone === 'stop' || verdict.tone === 'park') && (
        <figure className="mt-4 border-l border-red-500/40 pl-4 max-w-2xl">
          <blockquote className="text-sm text-white leading-relaxed">
            <q>{verdict.lead.warning!.sentence}</q>
          </blockquote>
          <figcaption className="mt-1 text-xs tabular-nums text-zinc-400">
            {t('Recall {number}', { number: verdict.lead.recall.number })} ·{' '}
            {fmtDate(verdict.lead.recall.date)}
            {verdict.lead.recall.units != null &&
              ` · ${tp(
                verdict.lead.recall.units,
                '{count} vehicle in Canada',
                '{count} vehicles in Canada',
                { count: fmtNumber(verdict.lead.recall.units) },
              )}`}
          </figcaption>
        </figure>
      )}

      {verdict.recalls.length > 0 && (
        <div className="mt-5 max-w-2xl">
          {(verdict.tone === 'stop' || verdict.tone === 'park') && (
            <p className="text-xs font-semibold text-zinc-400">
              {tp(
                verdict.recalls.length,
                'And {count} more recall on file',
                'And {count} more recalls on file',
                { count: verdict.recalls.length },
              )}
            </p>
          )}
          <ul className="mt-1">
            {verdict.recalls.map((entry) => (
              <RecallLine key={entry.recall.number} entry={entry} />
            ))}
          </ul>
        </div>
      )}

      <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="text-zinc-400">{t('VIN')}</span>
        <span className="font-mono tracking-[0.08em] text-white">{check.vin}</span>
        <button
          type="button"
          onClick={copy}
          className="min-h-[36px] text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700"
        >
          {copied ? t('Copied') : t('Copy')}
        </button>
      </p>
      {dashboard.recordDates?.recalls && (
        <p className="mt-1 text-xs text-zinc-500">
          {t('Records as of {date}.', { date: fmtDate(dashboard.recordDates.recalls) })}
        </p>
      )}

      <div className="mt-5 flex flex-col sm:flex-row gap-2">
        <button type="button" onClick={onAgain} className="btn-primary">
          {t('Check another car')}
        </button>
        <Link
          to={`/car/${encodeURIComponent(car.id)}?vin=${encodeURIComponent(check.vin)}#recalls`}
          className="btn-secondary"
        >
          {t('This car’s full record')}
        </Link>
      </div>
    </div>
  );
}

/**
 * Rental check: the VIN of the car you are handed at the counter or a
 * car-share spot, scanned or typed, then one answer in seconds. Red where a
 * recall on its model year tells owners not to drive it, or to park it
 * outside, until repaired; amber where recalls are on file; green where none
 * are. Whether this car's were done is in the maker's records alone, so the
 * answer says what to ask.
 */
export default function RentalCheck() {
  usePageMeta(
    t('Rental check'),
    t(
      'Scan the VIN of a rental or car-share car: in seconds, whether recalls are on file for its model year, and whether one tells owners not to drive it until repaired.',
    ),
  );
  const [vin, setVin] = useState('');
  const [swapped, setSwapped] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [check, setCheck] = useState<Check>({ step: 'idle' });
  const region = useRegionStore((s) => s.region);
  const ownKm = useRegionStore((s) => s.annualKm);
  const online = useOnline();
  const answer = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);

  // The camera's text reader, loaded once the page has settled, as on the VIN page.
  useEffect(() => {
    const saveData = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saveData) return;
    let release: (() => void) | undefined;
    const idle = 'requestIdleCallback' in window;
    const begin = () => (release = holdVinReader());
    const handle = idle
      ? window.requestIdleCallback(begin, { timeout: 4000 })
      : window.setTimeout(begin, 2000);
    return () => {
      if (idle) window.cancelIdleCallback(handle);
      else window.clearTimeout(handle);
      release?.();
    };
  }, []);

  const enter = (raw: string) => {
    const cleaned = cleanVinInput(raw);
    setVin(cleaned.vin);
    setSwapped((was) => cleaned.vin !== '' && (was || cleaned.swapped));
  };

  const run = async (raw: string) => {
    const v = cleanVinInput(raw).vin;
    if (v.length !== 17) return;
    if (!navigator.onLine) return setCheck({ step: 'failed', vin: v, reason: 'offline' });
    setCheck({ step: 'checking', vin: v });
    try {
      const decoded = await decodeVin(v);
      const car = decoded.catalog?.cars[0];
      if (!car) return setCheck({ step: 'done', vin: v, decoded });
      const dashboard = await getCarDashboard(car.id, region, ownKm);
      const verdict = rentalVerdict(dashboard.recalls ?? [], {
        fuelType: car.engine.fuelType,
        mildHybrid: car.engine.mildHybrid,
      });
      setCheck({ step: 'done', vin: v, decoded, car, dashboard, verdict });
    } catch (error: unknown) {
      // No answer at all, or NHTSA's decoder down: worth trying again; else the VIN.
      const unreachable = !isHttpError(error) || error.status === 0 || error.status >= 500;
      setCheck({
        step: 'failed',
        vin: v,
        reason: !navigator.onLine ? 'offline' : unreachable ? 'unreachable' : 'unknown',
      });
    }
  };

  // The answer in view, and where a screen reader is.
  useEffect(() => {
    if (check.step !== 'done' && check.step !== 'failed') return;
    const el = answer.current;
    if (!el) return;
    // Only when it is not already in sight: on a phone it lands below the field.
    const { top, bottom } = el.getBoundingClientRect();
    if (top < 0 || bottom > window.innerHeight) el.scrollIntoView({ block: 'start' });
    el.focus({ preventScroll: true });
  }, [check.step]);

  const again = () => {
    setVin('');
    setSwapped(false);
    setCheck({ step: 'idle' });
    // On a phone, straight to the camera for the next car.
    if (window.matchMedia?.('(max-width: 639px)').matches) setScanning(true);
    else field.current?.focus();
  };

  return (
    <div className="page-wrap section-y">
      <p className="text-xs text-zinc-400 mb-3">{t('Tools')}</p>
      <h1 className="page-title mb-3">{t('Rental check')}</h1>
      <p className="text-sm text-zinc-300 leading-relaxed max-w-2xl mb-6">
        {t(
          'Picking up a rental or a car-share car? Scan its VIN: in seconds, whether recalls are on file for its model year, and whether one tells owners not to drive it until it is repaired.',
        )}
      </p>

      {!online && (
        <p
          role="status"
          className="mb-3 max-w-2xl border border-amber-900/60 bg-zinc-950 px-4 py-2.5 text-sm text-amber-200"
        >
          {t('No connection: the check needs one. Try again once you are back online.')}
        </p>
      )}

      <button
        type="button"
        onClick={() => setScanning(true)}
        className="btn-primary w-full sm:w-auto mb-3"
      >
        {t('Scan the VIN with the camera')}
      </button>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run(vin);
        }}
        className="flex border border-zinc-700 focus-within:border-zinc-300 transition-colors max-w-2xl min-w-0"
      >
        <input
          ref={field}
          value={vin}
          onChange={(e) => enter(e.target.value)}
          aria-label={t('Vehicle identification number (VIN)')}
          aria-describedby="vin-progress"
          placeholder={t('Or type its 17 characters')}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          className="w-full min-w-0 h-14 bg-zinc-950 border-0 pl-3 sm:pl-4 text-lg font-mono tracking-[0.1em] text-white placeholder:text-zinc-500 placeholder:tracking-normal placeholder:font-sans placeholder:text-base focus:outline-hidden rounded-none"
        />
        <button
          type="submit"
          disabled={vin.length !== 17 || check.step === 'checking'}
          className="shrink-0 h-14 px-5 bg-white text-black font-semibold disabled:bg-zinc-800 disabled:text-zinc-500"
        >
          {t('Check')}
        </button>
      </form>
      <VinProgress vin={vin} swapped={swapped} />

      {scanning && (
        <Suspense fallback={null}>
          <VinScanner
            onDetected={(scanned) => {
              setScanning(false);
              enter(scanned);
              void run(scanned);
            }}
            onClose={() => setScanning(false)}
          />
        </Suspense>
      )}

      <div ref={answer} tabIndex={-1} className="mt-8 max-w-3xl scroll-mt-24 focus:outline-hidden">
        {check.step === 'checking' ? (
          <p role="status" className="border-l-4 border-zinc-700 bg-zinc-950 px-5 py-6 text-sm">
            <span className="text-zinc-300">{t('Checking {vin}…', { vin: check.vin })}</span>
          </p>
        ) : check.step === 'failed' ? (
          <p role="alert" className="border-l-4 border-amber-400/60 bg-zinc-950 px-5 py-6 text-sm">
            <span className="text-amber-200">
              {check.reason === 'offline'
                ? t('No connection: the check needs one. Try again once you are back online.')
                : check.reason === 'unreachable'
                  ? t('The check could not be reached. Try again in a moment.')
                  : t('That VIN could not be looked up. Check its 17 characters against the car.')}
            </span>
          </p>
        ) : check.step === 'done' ? (
          <Verdict check={check} onAgain={again} />
        ) : (
          <section aria-labelledby="where" className="max-w-2xl">
            <h2 id="where" className="text-base font-semibold text-white">
              {t('Where the VIN is')}
            </h2>
            <ul className="mt-2 space-y-1.5 text-sm text-zinc-300 leading-relaxed list-disc pl-5 marker:text-zinc-600">
              <li>
                {t('At the bottom of the windshield on the driver’s side, seen from outside.')}
              </li>
              <li>{t('On the sticker in the driver’s door frame.')}</li>
              <li>{t('On the rental agreement or in the car-share app.')}</li>
            </ul>
          </section>
        )}
      </div>

      <p className="mt-10 text-xs text-zinc-500 leading-relaxed max-w-2xl">
        {t(
          'From Transport Canada’s recall records for the car’s model year. A recall covers only some cars of a model year, and whether this car’s repair was done is in the maker’s records, by VIN: the rental company can look it up.',
        )}{' '}
        <Link to="/vin" className={linkClass}>
          {t('Full VIN lookup')}
        </Link>
      </p>
    </div>
  );
}
