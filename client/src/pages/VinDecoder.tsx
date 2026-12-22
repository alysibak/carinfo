import { useState, useEffect, lazy, Suspense, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiErrorMessage, decodeVin, type VinDecodeResult } from '../services/api';
import { isHttpError } from '../services/http';
import { searchQueryToParams } from '../utils/searchParams';
import { usePageMeta } from '../utils/pageMeta';
import VinCatalogMatch from '../components/VinCatalogMatch';
import PrivateSaleChecks from '../components/PrivateSaleChecks';
import ShareResult from '../components/ShareResult';
import OfflineVinCard from '../components/OfflineVinCard';
import { useOnline } from '../hooks/useOnline';
import { cleanVinInput } from '../utils/vin';
import VinProgress from '../components/VinProgress';
import { holdVinReader } from '../utils/vinReader';
import { keepVinPageOffline } from '../utils/keepOffline';
import { recentVinEntry, useRecentVinStore } from '../stores/recentVinStore';
import { formatCompareIds, MAX_COMPARE } from '../utils/compareIds';
import { msg, t } from '../i18n';

const VinScanner = lazy(() => import('../components/VinScanner'));
// The other way in, for an ad with no VIN: its reader is the ad check's own.
const AdCheck = lazy(() => import('../components/AdCheck'));

/** One of the two ways in, as a tab: the one open is underlined in the accent. */
const way = (on: boolean) =>
  `-mb-px inline-flex items-center min-h-[44px] px-4 border-b-2 text-sm font-semibold transition-colors ${
    on ? 'border-accent text-white' : 'border-transparent text-zinc-400 hover:text-white'
  }`;

const SAMPLE_VIN = '1HGCM82633A004352'; // 2003 Honda Accord EX-V6

/** No answer about the VIN: no connection, none in time, or NHTSA's decoder down (502). */
function unreachable(error: unknown): boolean {
  return !isHttpError(error) || error.status === 0 || error.status >= 500;
}

/**
 * The VINs looked up on this device, a tap away: someone walking a lot,
 * scanning one car after another, goes back to any of them. Nothing shows
 * until one has been looked up.
 */
/** A VIN looked up before: a tap opens it again, a swipe left or the × forgets it. */
function RecentVinRow({
  entry,
  onPick,
  onRemove,
}: {
  entry: { vin: string; title: string | null; pending?: boolean };
  onPick: () => void;
  onRemove: () => void;
}) {
  const [shift, setShift] = useState(0);
  const start = useRef<number | null>(null);
  const moved = useRef(false);
  const end = () => {
    if (shift < -80) onRemove();
    setShift(0);
    start.current = null;
  };
  return (
    <li
      className="flex items-stretch touch-pan-y"
      style={shift ? { transform: `translateX(${shift}px)` } : undefined}
      onPointerDown={(e) => {
        if (e.pointerType === 'mouse') return;
        start.current = e.clientX;
        moved.current = false;
      }}
      onPointerMove={(e) => {
        if (start.current == null) return;
        const dx = Math.min(0, e.clientX - start.current);
        if (dx < -8) moved.current = true;
        setShift(dx);
      }}
      onPointerUp={end}
      onPointerCancel={() => {
        setShift(0);
        start.current = null;
      }}
    >
      <button
        type="button"
        onClick={() => {
          if (!moved.current) onPick();
        }}
        className="flex-1 min-w-0 min-h-11 px-1 py-2.5 text-left hover:bg-zinc-950 active:bg-zinc-900 transition-colors"
      >
        <span className="block text-[13px] font-semibold text-white truncate">
          {entry.pending
            ? t('Waiting for a connection to look it up')
            : (entry.title ?? t('Not named by the decoder'))}
        </span>
        <span className="block font-mono text-xs tracking-wider text-zinc-400">{entry.vin}</span>
      </button>
      <button
        type="button"
        onClick={onRemove}
        aria-label={t('Forget {vin}', { vin: entry.vin })}
        className="shrink-0 min-w-11 min-h-11 inline-flex items-center justify-center text-zinc-500 hover:text-white active:bg-zinc-900"
      >
        <span aria-hidden>×</span>
      </button>
    </li>
  );
}

function RecentVins({ exclude, onPick }: { exclude?: string; onPick: (vin: string) => void }) {
  const vins = useRecentVinStore((state) => state.vins);
  const clear = useRecentVinStore((state) => state.clear);
  const remove = useRecentVinStore((state) => state.remove);
  const shown = vins.filter((entry) => entry.vin !== exclude);
  // The cars these VINs matched, newest first and each once: walking a lot,
  // the ones looked at go side by side. The one on screen counts too.
  const carIds = [...new Set(vins.flatMap((entry) => (entry.carId ? [entry.carId] : [])))];
  if (shown.length === 0) return null;
  return (
    <section aria-labelledby="recent-vins" className="mt-6 max-w-2xl">
      <div className="flex items-center justify-between gap-4 mb-2">
        <h2 id="recent-vins" className="text-xs text-zinc-400">
          {t('Looked up on this device')}
        </h2>
        <button
          type="button"
          onClick={clear}
          className="inline-flex items-center min-h-[44px] min-w-[44px] justify-end -my-3 text-xs text-zinc-500 hover:text-white underline underline-offset-4 decoration-zinc-700"
        >
          {t('Clear')}
        </button>
      </div>
      <ul className="divide-y divide-zinc-900 border-y border-zinc-900">
        {shown.map((entry) => (
          <RecentVinRow
            key={entry.vin}
            entry={entry}
            onPick={() => onPick(entry.vin)}
            onRemove={() => remove(entry.vin)}
          />
        ))}
      </ul>
      {carIds.length > 1 && (
        <Link
          to={`/compare?cars=${formatCompareIds(carIds)}`}
          className="btn-secondary mt-3 text-sm inline-flex"
        >
          {t('Compare these {count} cars side by side', {
            count: Math.min(carIds.length, MAX_COMPARE),
          })}
        </Link>
      )}
    </section>
  );
}

function Row({ label, value }: { label: string; value: string | number | undefined }) {
  if (value == null || value === '') return null;
  return (
    <div className="flex items-center justify-between py-3 border-b border-zinc-900 last:border-b-0 gap-4">
      <span className="text-xs text-zinc-400">{label}</span>
      <span className="text-sm font-bold text-white text-right">{value}</span>
    </div>
  );
}

const VIN_GIVES = [
  {
    title: msg('What it was built as'),
    body: msg('Its year, model, engine, drive and the plant it came from, from NHTSA’s decoder.'),
  },
  {
    title: msg('Its model year’s record'),
    body: msg('Recalls in Canada, owners’ complaints and the crash rating, on its page here.'),
  },
  {
    title: msg('A check on the ad'),
    body: msg('Whether the year, engine and drive the seller gives match what the VIN says.'),
  },
] as const;

/**
 * Check a car: by its VIN, scanned or typed (what it was built as, a recall
 * that says not to drive it, then its model year's record), or, for an ad
 * with no VIN, from a screenshot of the ad (?by=ad).
 */
export default function VinDecoder() {
  usePageMeta(
    t('Check a car'),
    t(
      'Check a car by its VIN or a screenshot of its ad: what it was built as, whether a recall says not to drive it, and its model year’s recalls, complaints and crash rating.',
    ),
  );
  const [searchParams] = useSearchParams();
  const byAd = searchParams.get('by') === 'ad';
  const [vin, setVin] = useState('');
  const [result, setResult] = useState<VinDecodeResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [swapped, setSwapped] = useState(false);
  const recordVin = useRecentVinStore((state) => state.record);
  const keepVin = useRecentVinStore((state) => state.keep);
  const settleVin = useRecentVinStore((state) => state.settle);
  const online = useOnline();
  // A VIN the lookup could not be reached for, kept on this phone meanwhile.
  const [savedVin, setSavedVin] = useState<string | null>(null);
  const savedTitle = useRecentVinStore(
    (state) => state.vins.find((entry) => entry.vin === savedVin)?.title ?? null,
  );

  // The camera's text reader, loaded once the page has settled, so the first
  // scan reads print at once instead of waiting on 7 MB. Not where the phone
  // has asked to save data: there it loads when the camera opens.
  useEffect(() => {
    const saveData = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saveData) return;
    let release: (() => void) | undefined;
    const begin = () => {
      release = holdVinReader();
      // Its code too, so a phone that opened it once reads VINs with no signal.
      keepVinPageOffline();
    };
    const idle = 'requestIdleCallback' in window;
    const handle = idle
      ? window.requestIdleCallback(begin, { timeout: 4000 })
      : window.setTimeout(begin, 2000);
    return () => {
      if (idle) window.cancelIdleCallback(handle);
      else window.clearTimeout(handle);
      release?.();
    };
  }, []);

  const vinInput = useRef<HTMLInputElement>(null);
  const enter = (raw: string) => {
    const cleaned = cleanVinInput(raw);
    setVin(cleaned.vin);
    // Said until the field is cleared: a 0 that appeared unasked needs saying once.
    setSwapped((was) => cleaned.vin !== '' && (was || cleaned.swapped));
  };

  const saveForLater = (v: string) => {
    keepVin(v);
    setSavedVin(v);
  };

  // What a lookup came to, brought into view: on a phone it landed under the
  // help text, below the screen, and a tap on Decode seemed to do nothing.
  const outcome = useRef<HTMLDivElement>(null);
  const showOutcome = useRef(false);

  const run = async (raw: string, show = true) => {
    const v = raw.trim().toUpperCase();
    if (!v) return;
    showOutcome.current = show;
    setError(null);
    setResult(null);
    setSavedVin(null);
    // No connection, as on a lot with no signal: kept to look up once there is one.
    if (!navigator.onLine) return saveForLater(v);
    setLoading(true);
    try {
      const data = await decodeVin(v);
      setResult(data);
      if (data.vin) recordVin(recentVinEntry(data));
    } catch (e: unknown) {
      if (unreachable(e)) return saveForLater(v);
      // The decoder answered: it has nothing for this VIN.
      settleVin(v, null);
      setError(
        apiErrorMessage(e) ??
          t('VIN not found in NHTSA records. Check the 17-character code and try again.'),
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const el = outcome.current;
    if (!showOutcome.current || !el || !(result || error || savedVin)) return;
    showOutcome.current = false;
    const { top, bottom } = el.getBoundingClientRect();
    // Only when it is not already in sight.
    if (top < 0 || bottom > window.innerHeight) {
      const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' });
    }
    // And for a screen reader, the place the answer is.
    el.focus({ preventScroll: true });
  }, [result, error, savedVin]);

  // On opening, and when the connection comes back: the VIN on screen in full,
  // then each VIN saved meanwhile, quietly, one at a time.
  useEffect(() => {
    if (!online) return;
    let stopped = false;
    void (async () => {
      // Quietly: the page has just opened, or the signal came back.
      if (savedVin) await run(savedVin, false);
      for (const entry of useRecentVinStore.getState().vins) {
        if (stopped) return;
        if (!entry.pending || entry.vin === savedVin) continue;
        try {
          settleVin(entry.vin, recentVinEntry(await decodeVin(entry.vin)));
        } catch (e: unknown) {
          // Still no answer: next time.
          if (unreachable(e)) return;
          settleVin(entry.vin, null);
        }
      }
    })();
    return () => {
      stopped = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- on opening, and each time the connection returns
  }, [online]);

  useEffect(() => {
    const fromUrl = cleanVinInput(searchParams.get('vin') ?? '').vin;
    if (fromUrl.length >= 11) {
      setVin(fromUrl);
      run(fromUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once when ?vin= is present
  }, []);

  const eng = result?.engine;
  const fuelLabel =
    eng?.electrification && /bev|phev|hev/i.test(eng.electrification)
      ? `${eng.fuelPrimary ?? ''} · ${eng.electrification}`.replace(/^ · /, '')
      : eng?.fuelPrimary;
  const displ = eng?.displacementL ? `${eng.displacementL.toFixed(1)}L` : undefined;
  const engineSummary = [
    displ,
    eng?.cylinders ? `${eng.cylinders}-cyl` : undefined,
    eng?.configuration,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="bg-black text-white">
      <div className="page-wrap section-y">
        <p className="text-xs text-zinc-400 mb-3">{t('Tools')}</p>
        <h1 className="page-title mb-3">{t('Check a car')}</h1>
        <p className="text-sm text-zinc-300 leading-relaxed max-w-2xl mb-5">
          {t(
            'Scan or type a car’s VIN to see what it was built as and whether a recall says not to drive it, then its model year’s record. No VIN in the ad? Use a screenshot of it.',
          )}
        </p>

        <nav
          aria-label={t('How to check')}
          className="mb-6 flex max-w-2xl border-b border-zinc-800"
        >
          <Link to="/vin" aria-current={byAd ? undefined : 'page'} className={way(!byAd)}>
            {t('VIN')}
          </Link>
          <Link to="/vin?by=ad" aria-current={byAd ? 'page' : undefined} className={way(byAd)}>
            {t('Ad screenshot')}
          </Link>
        </nav>

        {byAd ? (
          <Suspense fallback={<div aria-hidden className="min-h-48" />}>
            <AdCheck />
          </Suspense>
        ) : (
          <>
            <p className="text-xs text-zinc-400 leading-relaxed max-w-2xl mb-6">
              {t(
                'NHTSA’s decoder covers cars sold in the U.S., and most sold in Canada. A field it leaves out is not on file, not missing from the car.',
              )}
            </p>

            {!online && (
              <p
                role="status"
                className="mb-3 max-w-2xl border border-amber-900/60 bg-zinc-950 px-4 py-2.5 text-sm text-amber-200"
              >
                {t(
                  'No connection. The camera still reads VINs, and each one is kept on this phone to look up once you are back online.',
                )}
              </p>
            )}

            {/* On a phone the camera comes first: the VIN is on the car in front of you. */}
            <button
              type="button"
              onClick={() => setScanning(true)}
              className="sm:hidden btn-primary w-full mb-2"
            >
              {t('Scan the VIN with the camera')}
            </button>
            <p className="sm:hidden text-xs text-zinc-400 mb-2">{t('Or type it:')}</p>

            {/* The input drops its own outline, so the frame shows where focus is. */}
            <div className="flex flex-col sm:flex-row border border-zinc-700 focus-within:border-zinc-300 transition-colors rounded-none max-w-2xl min-w-0">
              {/* Large and spaced: a VIN is checked a character at a time against the car. */}
              <div className="relative flex sm:flex-1 min-w-0">
                <input
                  ref={vinInput}
                  value={vin}
                  onChange={(e) => enter(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && run(vin)}
                  aria-label={t('Vehicle identification number (VIN)')}
                  aria-describedby="vin-progress"
                  placeholder={t('17 characters')}
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  className="w-full min-w-0 h-14 bg-zinc-950 border-0 pl-3 sm:pl-4 pr-11 text-lg sm:text-xl font-mono tracking-[0.12em] text-white placeholder:text-zinc-500 placeholder:tracking-normal placeholder:font-sans placeholder:text-base focus:outline-hidden rounded-none"
                />
                {vin && (
                  <button
                    type="button"
                    onClick={() => {
                      enter('');
                      vinInput.current?.focus();
                    }}
                    aria-label={t('Clear the VIN')}
                    className="absolute inset-y-0 right-0 w-11 inline-flex items-center justify-center text-lg text-zinc-500 hover:text-white"
                  >
                    <span aria-hidden>×</span>
                  </button>
                )}
              </div>
              <div className="flex border-t sm:border-t-0 sm:border-l border-zinc-700 shrink-0">
                <button
                  type="button"
                  onClick={() => setScanning(true)}
                  aria-label={t('Scan the VIN with the camera')}
                  className="hidden sm:flex h-12 sm:h-14 px-4 items-center gap-2 bg-zinc-950 text-[15px] font-semibold text-zinc-200 hover:text-white hover:bg-zinc-900 rounded-none transition-colors"
                >
                  <svg
                    className="w-6 h-6"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.5}
                    viewBox="0 0 24 24"
                    aria-hidden
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0z"
                    />
                  </svg>
                  {t('Scan')}
                </button>
                <button
                  onClick={() => run(vin)}
                  disabled={loading || vin.trim().length < 11}
                  className="flex-1 sm:flex-none h-12 sm:h-14 px-5 sm:px-8 bg-accent text-accent-ink text-[15px] font-semibold hover:bg-accent-hover disabled:opacity-40 border-l border-zinc-700 rounded-none transition-colors"
                >
                  {loading ? '…' : t('Decode')}
                </button>
              </div>
            </div>

            <VinProgress vin={vin} swapped={swapped} />

            {/* As wide as the field above it: a line the width of the page was hard to read. */}
            <div className="flex flex-wrap sm:flex-nowrap items-start gap-x-3 gap-y-2 mt-3 text-xs text-zinc-400 max-w-2xl">
              <button
                type="button"
                onClick={() => {
                  enter(SAMPLE_VIN);
                  run(SAMPLE_VIN);
                }}
                className="chip shrink-0"
              >
                {t('Sample VIN')}
              </button>
              <span className="min-w-0 leading-relaxed sm:pt-1">
                {t(
                  'The VIN is on the dashboard, read through the windshield, on the label in the driver’s door frame, and on the ownership papers. Or scan it: the camera reads the barcode or the printed VIN.',
                )}
              </span>
            </div>

            <RecentVins
              exclude={result?.vin ?? savedVin ?? undefined}
              onPick={(picked) => {
                enter(picked);
                run(picked);
              }}
            />

            {scanning && (
              <Suspense fallback={null}>
                <VinScanner
                  onDetected={(scanned) => {
                    setScanning(false);
                    enter(scanned);
                    run(scanned);
                  }}
                  onClose={() => setScanning(false)}
                />
              </Suspense>
            )}

            {!result && !error && !loading && !savedVin && (
              // What a VIN gives, before one is entered: the page was a lone field.
              <ol className="mt-12 max-w-2xl grid gap-px bg-zinc-900 border border-zinc-900 sm:grid-cols-3">
                {VIN_GIVES.map((item, index) => (
                  <li key={t(item.title)} className="bg-black p-4">
                    <p className="text-xs text-zinc-500 tabular-nums">{index + 1}</p>
                    <p className="mt-2 text-sm font-semibold text-white">{t(item.title)}</p>
                    <p className="mt-1 text-xs text-zinc-400 leading-relaxed">{t(item.body)}</p>
                  </li>
                ))}
              </ol>
            )}

            <div ref={outcome} tabIndex={-1} className="scroll-mt-24 focus:outline-hidden">
              {error && (
                <div className="mt-8 max-w-2xl border border-zinc-800 bg-zinc-950 px-5 py-4 text-sm text-zinc-300">
                  {error}
                </div>
              )}

              {savedVin && (
                <OfflineVinCard
                  vin={savedVin}
                  title={savedTitle}
                  online={online}
                  onRetry={() => run(savedVin)}
                />
              )}

              {result && (
                <div className="mt-10 max-w-2xl">
                  {result.make ? (
                    <>
                      <div className="border-b border-zinc-900 pb-5 mb-1">
                        <p className="text-xs text-zinc-400 mb-1">{t('From the VIN')}</p>
                        <h2 className="text-2xl md:text-3xl font-bold tracking-tight">
                          {result.year} {result.make} {result.model}
                        </h2>
                        {(result.trim || result.series || result.bodyClass) && (
                          <p className="text-sm text-zinc-400 mt-1">
                            {[result.trim || result.series, result.bodyClass]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        )}
                        <p className="font-mono text-xs text-zinc-400 mt-2">{result.vin}</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <ShareResult
                            vin={result.vin}
                            title={`${result.year} ${result.make} ${result.model}`}
                          />
                          {/* A misread is one tap from a second try. */}
                          <button
                            type="button"
                            onClick={() => setScanning(true)}
                            className="btn-secondary text-sm"
                          >
                            {t('Scan again')}
                          </button>
                        </div>
                      </div>

                      {!result.decodedClean && (
                        <p className="text-xs text-amber-300/80 leading-relaxed py-3">
                          {t(
                            'NHTSA flagged a checksum issue on this VIN ({error}). The decode below may be partial. Double-check the VIN for typos.',
                            { error: result.errorText ?? '' },
                          )}
                        </p>
                      )}

                      <VinCatalogMatch decoded={result} />

                      <PrivateSaleChecks />

                      <details className="group">
                        <summary className="cursor-pointer list-none flex items-center justify-between gap-3 text-xs text-zinc-400 pt-5 pb-2 border-b border-zinc-900">
                          <span>{t('As built, by NHTSA’s decoder')}</span>
                          <span className="text-zinc-500">
                            <span className="group-open:hidden">{t('Show')}</span>
                            <span className="hidden group-open:inline">{t('Hide')}</span>
                          </span>
                        </summary>
                        <Row label={t('Engine')} value={engineSummary || undefined} />
                        <Row
                          label={t('Power')}
                          value={
                            eng?.hp != null
                              ? t('{hp} hp{kw}{fromKw}', {
                                  hp: eng.hp,
                                  kw: eng.kw != null ? t(' ({kw} kW)', { kw: eng.kw }) : '',
                                  fromKw: eng.hpFromKw ? t(', from NHTSA’s kW figure') : '',
                                })
                              : undefined
                          }
                        />
                        <Row
                          label={t('Turbo')}
                          value={eng?.turbo == null ? undefined : eng.turbo ? t('Yes') : t('No')}
                        />
                        <Row label={t('Fuel')} value={fuelLabel} />
                        <Row label={t('Engine model')} value={eng?.model} />
                        <Row label={t('Drive type')} value={result.driveType} />
                        <Row
                          label={t('Transmission')}
                          value={
                            [
                              result.transmission,
                              result.transmissionSpeeds ? `${result.transmissionSpeeds}-spd` : '',
                            ]
                              .filter(Boolean)
                              .join(' ') || undefined
                          }
                        />

                        <Row label={t('Body class')} value={result.bodyClass} />
                        <Row label={t('Vehicle type')} value={result.vehicleType} />
                        <Row label={t('Doors')} value={result.doors} />
                        <Row label={t('Manufacturer')} value={result.manufacturer} />
                        <Row
                          label={t('Assembled in')}
                          value={
                            [result.plantCity, result.plantCountry].filter(Boolean).join(', ') ||
                            undefined
                          }
                        />

                        <p className="text-xs text-zinc-400 leading-relaxed pt-5 mt-2 border-t border-zinc-900">
                          {t(
                            'Source: NHTSA’s VIN decoder (vPIC), read live. A field is shown only where NHTSA has it on record.',
                          )}
                        </p>
                      </details>
                    </>
                  ) : (
                    <div className="border border-zinc-800 bg-zinc-950 px-5 py-4 text-sm text-zinc-300 leading-relaxed">
                      {result.errorText
                        ? t(
                            'NHTSA couldn’t identify a vehicle from that VIN ({error}). Double-check the 17 characters and try again.',
                            { error: result.errorText },
                          )
                        : t(
                            'NHTSA couldn’t identify a vehicle from that VIN. Double-check the 17 characters and try again.',
                          )}
                    </div>
                  )}

                  {result.make && (
                    <div className="mt-6 border border-zinc-800 bg-zinc-950 px-5 py-4 space-y-3">
                      <p className="text-sm text-zinc-300">
                        {t('Not the version you expected? See them all.')}
                      </p>
                      <div className="flex flex-wrap gap-3">
                        <Link
                          to={`/search?${searchQueryToParams(
                            {
                              query: [result.year, result.make, result.model]
                                .filter(Boolean)
                                .join(' '),
                              sort: { field: 'relevance', order: 'desc' },
                            },
                            1,
                          ).toString()}`}
                          className="px-4 py-2 bg-accent text-accent-ink text-xs font-semibold hover:bg-accent-hover"
                        >
                          {t('Search the {year} {model}', {
                            year: result.year ?? '',
                            model: result.model ?? '',
                          })}
                        </Link>
                        {result.make && result.model && (
                          <Link
                            to={`/search?${searchQueryToParams(
                              {
                                filters: {
                                  make: [result.make],
                                  model: [result.model],
                                  ...(result.year
                                    ? { year: { min: result.year, max: result.year } }
                                    : {}),
                                },
                                sort: { field: 'year', order: 'desc' },
                                collapseByModel: true,
                              },
                              1,
                            ).toString()}`}
                            className="px-4 py-2 border border-zinc-600 text-xs font-semibold text-zinc-200 hover:border-zinc-400"
                          >
                            {t('Every year of the {make} {model}', {
                              make: result.make,
                              model: result.model,
                            })}
                          </Link>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
