import { useEffect, useId, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import * as api from '../services/api';
import { isHttpError } from '../services/http';
import type { CarDashboard, CarSpecs } from '../types/car.types';
import { ErrorState, LoadingScreen } from '../components/ui';
import ToolPageHeader from '../components/ToolPageHeader';
import PageShell, { PageBody } from '../components/PageShell';
import QrCode from '../components/QrCode';
import { usePageMeta } from '../utils/pageMeta';
import { efficiencyOf } from '../utils/efficiency';
import { cleanVinInput } from '../utils/vin';
import { displayConfigSubtitle, displayVehicleTitle } from '@carinfo/shared/vehicle-labels';
import { splitRecalls } from '@carinfo/shared/recall-scope';
import { t } from '../i18n';
import { fmtDate, fmtMoney, fmtNumber } from '../i18n/format';

type Status = 'loading' | 'ready' | 'missing' | 'error';

/** What a seller fills in; kept on the page alone, never sent anywhere. */
interface Fields {
  price: string;
  km: string;
  contact: string;
  note: string;
  vin: string;
}

const digits = (text: string) => text.replace(/\D/g, '').slice(0, 9);

/** "2.5 L 4-cylinder · AWD", or "Electric · AWD": what a buyer reads off a card. */
function versionLine(car: CarSpecs): string {
  const engine =
    car.engine.fuelType === 'electric'
      ? t('Electric')
      : [
          car.engine.displacement
            ? `${fmtNumber(car.engine.displacement, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} L`
            : null,
          car.engine.cylinders ? t('{count}-cylinder', { count: car.engine.cylinders }) : null,
        ]
          .filter(Boolean)
          .join(' ');
  return [displayConfigSubtitle(car), engine, car.driveType].filter(Boolean).join(' · ');
}

/** A line to write on, where the seller left a field blank. */
function Blank({ width }: { width: string }) {
  return (
    <span
      aria-hidden
      className="inline-block align-baseline border-b-[0.3cqw] border-zinc-400"
      style={{ width }}
    >
      &nbsp;
    </span>
  );
}

/** The sheet, as it prints: scaled to its width, so the preview is the paper. */
function Sheet({
  dashboard,
  fields,
  link,
}: {
  dashboard: CarDashboard;
  fields: Fields;
  link: string;
}) {
  const { car } = dashboard;
  const name = displayVehicleTitle(car);
  const version = versionLine(car);
  const efficiency = efficiencyOf(car);
  const recalls = splitRecalls(dashboard.recalls ?? [], {
    fuelType: car.engine.fuelType,
    mildHybrid: car.engine.mildHybrid,
  }).applies.length;
  const stars = car.safetyRating?.overall;
  const facts: Array<[string, string]> = [
    ...(stars
      ? [[t('Crash rating'), t('{count} of 5 stars, NHTSA', { count: stars })] as [string, string]]
      : []),
    ...(efficiency
      ? [[t(efficiency.label), `${efficiency.text}, ${t('combined')}`] as [string, string]]
      : []),
    [
      t('Recalls in Canada'),
      recalls
        ? t('{count} on file for the model year', { count: recalls })
        : t('None on file for the model year'),
    ],
    ...(fields.vin.length === 17 ? [[t('VIN'), fields.vin] as [string, string]] : []),
  ];

  return (
    <div className="@container">
      <article
        aria-label={t('The card, as it prints')}
        className="aspect-[8.5/11] overflow-hidden bg-white text-black p-[5cqw] flex flex-col print:aspect-auto print:h-[9.2in] print:p-0"
      >
        <p className="text-[3cqw] font-bold uppercase tracking-[0.3em]">{t('For sale')}</p>
        <h2 className="mt-[1.5cqw] text-[7.5cqw] font-bold leading-[1.05] tracking-[-0.02em]">
          {name}
        </h2>
        {version && <p className="mt-[1cqw] text-[3cqw] leading-snug">{version}</p>}

        <div className="mt-[5cqw] flex flex-wrap items-baseline gap-x-[5cqw] gap-y-[1cqw]">
          <p className="text-[13cqw] font-bold tabular-nums leading-none">
            {fields.price ? fmtMoney(Number(fields.price)) : <Blank width="34cqw" />}
          </p>
          <p className="text-[5.5cqw] tabular-nums leading-none">
            {fields.km ? fmtNumber(Number(fields.km)) : <Blank width="18cqw" />} km
          </p>
        </div>
        <p className="mt-[4cqw] text-[5cqw] font-semibold leading-tight break-words">
          {fields.contact || (
            <>
              {t('Call or text')} <Blank width="40cqw" />
            </>
          )}
        </p>
        {fields.note && (
          <p className="mt-[1.5cqw] text-[3.3cqw] leading-snug break-words">{fields.note}</p>
        )}

        {/* The rest of the page between them, and never less than a gap. */}
        <div className="flex-1 min-h-[3cqw]" />
        <div className="pt-[5cqw] border-t-[0.3cqw] border-black grid grid-cols-[minmax(0,1fr)_auto] gap-[5cqw] items-end">
          <dl className="grid gap-[2cqw] text-[2.6cqw] leading-snug">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt className="text-[2cqw] font-bold uppercase tracking-[0.14em]">{label}</dt>
                <dd className={label === t('VIN') ? 'font-mono tracking-[0.06em]' : ''}>{value}</dd>
              </div>
            ))}
          </dl>
          <figure className="w-[34cqw]">
            <QrCode
              text={link}
              label={t('A code to scan for this car’s public record')}
              className="print-keep block w-full h-auto"
            />
            <figcaption className="mt-[1cqw] text-[1.9cqw] leading-snug">
              {t('Scan for its public record: recalls, owners’ complaints, crash ratings.')}
            </figcaption>
          </figure>
        </div>
        <p className="mt-[3cqw] text-[2.2cqw] font-semibold break-all">
          {link.replace(/^https?:\/\//, '')}
        </p>
        <p className="mt-[0.8cqw] text-[1.6cqw] leading-snug">
          {t(
            'From Transport Canada, NHTSA and EPA records, on CarInfo{asOf}. Not an inspection or a vehicle history report.',
            {
              asOf: dashboard.recordDates?.recalls
                ? t(', as of {date}', { date: fmtDate(dashboard.recordDates.recalls) })
                : '',
            },
          )}
        </p>
      </article>
    </div>
  );
}

/**
 * A card for the window of a car for sale: what the seller asks, its
 * kilometres and how to reach them, then the model year's facts from the
 * public records and a code buyers scan for the car's full record on its
 * page. Printed from the browser; what the seller types stays on the page.
 */
export default function WindowCard() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const [dashboard, setDashboard] = useState<CarDashboard | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [attempt, setAttempt] = useState(0);
  const [fields, setFields] = useState<Fields>(() => ({
    price: '',
    km: '',
    contact: '',
    note: '',
    vin: cleanVinInput(params.get('vin') ?? '').vin,
  }));
  const formId = useId();

  useEffect(() => {
    let active = true;
    setStatus('loading');
    api
      .getCarDashboard(id)
      .then((data) => {
        if (!active) return;
        setDashboard(data);
        setStatus('ready');
      })
      .catch((err: unknown) => {
        if (active) setStatus(isHttpError(err) && err.status === 404 ? 'missing' : 'error');
      });
    return () => {
      active = false;
    };
  }, [id, attempt]);

  const car = dashboard?.car;
  const name = car ? displayVehicleTitle(car) : undefined;
  usePageMeta(
    name ? t('Window card: {name}', { name }) : t('Window card'),
    t(
      'Selling a car? Print a card for its window: your price, its kilometres and how to reach you, with a code buyers scan for its public record.',
    ),
  );

  const carPath = `/car/${encodeURIComponent(id)}`;
  if (status === 'loading') return <LoadingScreen label={t('Loading the car')} />;
  if (status === 'missing') {
    return (
      <ErrorState
        title={t('Car not found')}
        message={t(
          'No car with that address is on file. It may have been renamed: search for it by make, model and year.',
        )}
        backTo="/search"
        backLabel={t('Search cars')}
      />
    );
  }
  if (status === 'error' || !dashboard || !name) {
    return (
      <ErrorState
        title={t('Window card unavailable')}
        message={t('Could not load this car. Check your connection and try again.')}
        onRetry={() => setAttempt((n) => n + 1)}
        backTo={carPath}
        backLabel={t('Back to the car')}
      />
    );
  }

  const link = `${window.location.origin}${carPath}${fields.vin.length === 17 ? `?vin=${fields.vin}` : ''}`;
  const set = (key: keyof Fields) => (value: string) =>
    setFields((was) => ({ ...was, [key]: value }));
  const input =
    'w-full min-h-[44px] bg-zinc-950 border border-zinc-700 focus:border-zinc-300 px-3 text-white placeholder:text-zinc-600 focus:outline-hidden rounded-none';
  const label = 'block text-[13px] text-zinc-300 mb-1';

  return (
    <PageShell>
      <div className="print:hidden">
        <ToolPageHeader
          backTo={carPath}
          backLabel={t('Car')}
          title={t('Window card: {name}', { name })}
        />
      </div>
      <PageBody>
        <div className="grid gap-8 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] items-start">
          <form
            id={formId}
            onSubmit={(e) => {
              e.preventDefault();
              window.print();
            }}
            className="print:hidden space-y-4"
          >
            <p className="text-sm text-zinc-400 leading-relaxed">
              {t(
                'Selling it? Fill in what you want on the card, then print it for the window. Leave a field empty for a line to write on. Nothing you type leaves this page.',
              )}
            </p>
            <div>
              <label htmlFor={`${formId}-price`} className={label}>
                {t('Asking price')}
              </label>
              <input
                id={`${formId}-price`}
                inputMode="numeric"
                autoComplete="off"
                value={fields.price ? fmtNumber(Number(fields.price)) : ''}
                onChange={(e) => set('price')(digits(e.target.value))}
                placeholder="$"
                className={`${input} tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor={`${formId}-km`} className={label}>
                {t('Kilometres')}
              </label>
              <input
                id={`${formId}-km`}
                inputMode="numeric"
                autoComplete="off"
                value={fields.km ? fmtNumber(Number(fields.km)) : ''}
                onChange={(e) => set('km')(digits(e.target.value))}
                placeholder="km"
                className={`${input} tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor={`${formId}-contact`} className={label}>
                {t('How to reach you')}
              </label>
              <input
                id={`${formId}-contact`}
                autoComplete="off"
                maxLength={40}
                value={fields.contact}
                onChange={(e) => set('contact')(e.target.value)}
                placeholder={t('Call or text 416-555-0100')}
                className={input}
              />
            </div>
            <div>
              <label htmlFor={`${formId}-note`} className={label}>
                {t('A line about it (optional)')}
              </label>
              <input
                id={`${formId}-note`}
                autoComplete="off"
                maxLength={90}
                value={fields.note}
                onChange={(e) => set('note')(e.target.value)}
                placeholder={t('Winter tires included, one owner')}
                className={input}
              />
            </div>
            <div>
              <label htmlFor={`${formId}-vin`} className={label}>
                {t('VIN (optional)')}
              </label>
              <input
                id={`${formId}-vin`}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                value={fields.vin}
                onChange={(e) => set('vin')(cleanVinInput(e.target.value).vin)}
                placeholder={t('17 characters')}
                className={`${input} font-mono tracking-[0.08em]`}
              />
              <p className="mt-1 text-xs text-zinc-500">
                {t('Printed on the card, and in its code, so buyers can check it against the car.')}
              </p>
            </div>
            <div className="flex flex-col gap-2 pt-2">
              <button type="submit" className="btn-primary">
                {t('Print the card')}
              </button>
              <Link to={carPath} className="btn-secondary">
                {t('The {name}’s page', { name })}
              </Link>
            </div>
          </form>

          <div className="max-w-xl w-full print:max-w-none">
            <p className="mb-2 text-xs text-zinc-500 print:hidden">
              {t('As it prints, on letter paper:')}
            </p>
            <Sheet dashboard={dashboard} fields={fields} link={link} />
          </div>
        </div>
      </PageBody>
    </PageShell>
  );
}
