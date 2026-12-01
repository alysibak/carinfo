import { useState } from 'react';
import type { VehicleMakeInfo, VehicleModelPage } from '../types/vehicle.types';
import { modelName } from '../utils/vehicleKinds';
import { msg, t, tp } from '../i18n';
import { fmtNumber } from '../i18n/format';

/** The infobox facts' names, as build-vehicle-info.ts writes them, for translation. */
const FACT_LABELS: Record<string, string> = {
  Class: msg('Class'),
  Production: msg('Production'),
  'Built in': msg('Built in'),
  Engine: msg('Engine'),
  Power: msg('Power'),
  Torque: msg('Torque'),
  'Top speed': msg('Top speed'),
  Transmission: msg('Transmission'),
  'Fuel use': msg('Fuel use'),
  'Fuel capacity': msg('Fuel capacity'),
  Weight: msg('Weight'),
  'Dry weight': msg('Dry weight'),
  'Seat height': msg('Seat height'),
  Wheelbase: msg('Wheelbase'),
  Length: msg('Length'),
  Capacity: msg('Capacity'),
  Founded: msg('Founded'),
  Founders: msg('Founders'),
  Headquarters: msg('Headquarters'),
  'Parent company': msg('Parent company'),
};

const linkClass =
  'text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700 hover:decoration-zinc-500';

const grades = (list: string[]) =>
  list.length > 1 ? `${list[0]}–${list[list.length - 1]}` : (list[0] ?? '–');

/**
 * What the model is, where an open source says: its Wikipedia article's
 * photo (from Commons, credited), first sentences and facts; and for a tire,
 * NHTSA's grades for its line. Each with where it is from.
 */
/** EPA's codes in plain words: "4" and "4 Stroke" are four-stroke. */
function strokeWords(cycle: string | undefined): string | null {
  if (!cycle) return null;
  if (/^\s*4/.test(cycle)) return t('four-stroke');
  if (/^\s*2/.test(cycle)) return t('two-stroke');
  return null;
}

/** "Sfi", "Multiport Fuel Injection (MFI)", "Carb", "Dgi": how the engine takes its fuel. */
function fuelWords(system: string | undefined): string | null {
  const s = system?.toLowerCase() ?? '';
  if (!s) return null;
  if (/carb/.test(s)) return t('carburetor');
  if ((/\b(?:dgi|di)\b/.test(s) || /direct injection/.test(s)) && !/indirect/.test(s))
    return t('direct injection');
  if (/\btbi\b|throttle body/.test(s)) return t('throttle-body injection');
  if (/\b(?:sfi|mfi|pfi|efi|idi|fi)\b|injection/.test(s)) return t('fuel injection');
  return null;
}

/** What EPA certified it as, without its file's codes: "ATVB & UTV - EPA only" is an ATV or side-by-side. */
function typeWords(type: string | undefined): string | null {
  if (!type || /^engine/i.test(type)) return null;
  if (/highway motorcycle/i.test(type)) return t('Street motorcycle');
  const atv = /\batv|all terrain/i.test(type);
  const utv = /\butv|utility vehicle/i.test(type);
  if (atv && utv) return t('ATV or side-by-side');
  if (utv) return t('Side-by-side');
  if (atv) return t('ATV');
  if (/off-road motorcycle/i.test(type)) return t('Off-road motorcycle');
  if (/snowmobile/i.test(type)) return t('Snowmobile');
  return null;
}

/** A maker, from its Wikipedia article: what it is, when and where it began, its website. */
export function MakerAbout({
  maker,
  make,
  className = '',
}: {
  maker: VehicleMakeInfo;
  make: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <h3 className="text-[13px] font-semibold text-zinc-400 mb-2">
        {t('Who makes it: {make}', { make })}
      </h3>
      {maker.extract && <p className="text-sm text-zinc-300 leading-relaxed">{maker.extract}</p>}
      {maker.facts.length > 0 && (
        <dl className="mt-3 border-t border-zinc-900">
          {maker.facts.map(([label, value]) => (
            <div
              key={label}
              className="grid grid-cols-[8.5rem_1fr] sm:grid-cols-[10rem_1fr] gap-3 py-2 border-b border-zinc-900"
            >
              <dt className="text-[13px] text-zinc-500">{t(FACT_LABELS[label] ?? label)}</dt>
              <dd className="text-sm text-zinc-200 min-w-0">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className="mt-2 text-xs text-zinc-500 leading-relaxed">
        {t('From Wikipedia’s article')}{' '}
        <a href={maker.url} target="_blank" rel="noreferrer" className={linkClass}>
          {maker.title}
        </a>{' '}
        (CC BY-SA 4.0)
        {maker.website && (
          <>
            {' · '}
            <a href={maker.website} target="_blank" rel="noreferrer" className={linkClass}>
              {t('{make}’s website', { make })}
            </a>
          </>
        )}
      </p>
    </div>
  );
}

export default function VehicleAbout({ page }: { page: VehicleModelPage }) {
  const { info, tireGrades, engine, maker } = page;
  const [photoFailed, setPhotoFailed] = useState(false);
  const span = ([low, high]: [number, number], unit = '') =>
    low === high ? `${fmtNumber(low)}${unit}` : `${fmtNumber(low)}–${fmtNumber(high)}${unit}`;
  // EPA's records of the engine: its size, and the years certified.
  const engineKind = engine
    ? [
        engine.cylinders ? tp(engine.cylinders, '{count} cylinder', '{count} cylinders') : null,
        strokeWords(engine.cycle),
        fuelWords(engine.fuelSystem),
      ]
        .filter(Boolean)
        .join(', ')
    : '';
  const kindOf = typeWords(engine?.type);
  const engineFacts: Array<[string, string]> = engine
    ? [
        // What EPA certified it as: an ATV, a side-by-side, an off-road or a street motorcycle.
        ...(kindOf ? ([[t('Type'), kindOf]] as Array<[string, string]>) : []),
        [t('Engine size'), span(engine.cc, ' cc')],
        ...(engineKind ? ([[t('Engine type'), engineKind]] as Array<[string, string]>) : []),
        ...(engine.powerKw
          ? ([
              [
                t('Power'),
                `${fmtNumber(Math.round(engine.powerKw * 1.341))} hp (${fmtNumber(Math.round(engine.powerKw))} kW)`,
              ],
            ] as Array<[string, string]>)
          : []),
        ...(engine.gearbox ? ([[t('Gearbox'), engine.gearbox]] as Array<[string, string]>) : []),
        ...(engine.years
          ? ([
              [
                t('Certified by EPA'),
                engine.years[0] === engine.years[1]
                  ? String(engine.years[0])
                  : `${engine.years[0]}–${engine.years[1]}`,
              ],
            ] as Array<[string, string]>)
          : []),
      ]
    : [];
  const found = info?.photo ?? page.photo;
  const photo = found && !photoFailed ? found : undefined;
  const name = `${page.make.name} ${modelName(page.name)}`;
  const own = !!(info || engine || tireGrades);
  // Where to look further: free photos, the web, and (but for a child seat, best bought new) listings.
  const words = `${page.make.name} ${modelName(page.name)}`;
  const elsewhere: Array<[string, string]> = [
    [
      t('Photos on Wikimedia Commons'),
      `https://commons.wikimedia.org/w/index.php?title=Special:MediaSearch&type=image&search=${encodeURIComponent(words)}`,
    ],
    [t('Search the web'), `https://www.google.com/search?q=${encodeURIComponent(words)}`],
    ...(page.kind === 'car-seats'
      ? []
      : ([
          [
            t('For sale on Kijiji'),
            `https://www.kijiji.ca/b-canada/${encodeURIComponent(
              words
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-|-$/g, ''),
            )}/k0l0`,
          ],
        ] as Array<[string, string]>)),
  ];

  return (
    <section aria-labelledby="vehicle-about" className="mt-8">
      <h2 id="vehicle-about" className="eyebrow mb-3">
        {t('About the {name}', { name })}
      </h2>
      <div className={`grid gap-6 ${photo ? 'md:grid-cols-[minmax(0,24rem)_1fr]' : ''}`}>
        {photo && (
          <figure className="min-w-0">
            <img
              src={photo.src}
              alt={info?.title ?? name}
              loading="lazy"
              decoding="async"
              onError={() => setPhotoFailed(true)}
              className="block w-full aspect-[4/3] object-cover bg-zinc-900"
            />
            <figcaption className="mt-1.5 text-[11px] text-zinc-500 leading-snug">
              <a href={photo.page} target="_blank" rel="noreferrer" className={linkClass}>
                {t('Photo: {credit}', { credit: photo.artist || 'Wikimedia Commons' })}
              </a>
              {' · '}
              {photo.licenseUrl ? (
                <a href={photo.licenseUrl} target="_blank" rel="noreferrer" className={linkClass}>
                  {photo.license}
                </a>
              ) : (
                photo.license
              )}
            </figcaption>
          </figure>
        )}
        <div className="min-w-0 max-w-3xl">
          {!own && (
            <p className="text-[15px] text-zinc-300 leading-relaxed">
              {t('No specs on file for the {name} yet. Who makes it, and where to look:', { name })}
            </p>
          )}
          {info?.extract && (
            <p className="text-[15px] text-zinc-200 leading-relaxed">{info.extract}</p>
          )}
          {info && info.facts.length > 0 && (
            <dl className="mt-4 border-t border-zinc-900">
              {info.facts.map(([label, value]) => (
                <div
                  key={label}
                  className="grid grid-cols-[8.5rem_1fr] sm:grid-cols-[10rem_1fr] gap-3 py-2 border-b border-zinc-900"
                >
                  <dt className="text-[13px] text-zinc-500">{t(FACT_LABELS[label] ?? label)}</dt>
                  <dd className="text-sm text-zinc-200 min-w-0">{value}</dd>
                </div>
              ))}
            </dl>
          )}
          {engineFacts.length > 0 && (
            <>
              <dl className={`${info?.facts.length ? '' : 'mt-1'} border-t border-zinc-900`}>
                {engineFacts.map(([label, value]) => (
                  <div
                    key={label}
                    className="grid grid-cols-[8.5rem_1fr] sm:grid-cols-[10rem_1fr] gap-3 py-2 border-b border-zinc-900"
                  >
                    <dt className="text-[13px] text-zinc-500">{label}</dt>
                    <dd className="text-sm text-zinc-200 tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-2 text-xs text-zinc-500 leading-relaxed">
                {t('Engine size from')}{' '}
                <a
                  href="https://www.epa.gov/compliance-and-fuel-economy-data/annual-certification-data-vehicles-engines-and-equipment"
                  target="_blank"
                  rel="noreferrer"
                  className={linkClass}
                >
                  {t('EPA’s certification records')}
                </a>
                .
              </p>
            </>
          )}
          {tireGrades && (
            <div className="mt-1">
              <dl className="border-t border-zinc-900">
                {[
                  [
                    t('Treadwear'),
                    tireGrades.treadwear[0] === tireGrades.treadwear[1]
                      ? String(tireGrades.treadwear[0])
                      : `${tireGrades.treadwear[0]}–${tireGrades.treadwear[1]}`,
                  ],
                  [t('Traction'), grades(tireGrades.traction)],
                  [t('Temperature'), grades(tireGrades.temperature)],
                  [t('Sizes graded'), String(tireGrades.sizes)],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="grid grid-cols-[8.5rem_1fr] sm:grid-cols-[10rem_1fr] gap-3 py-2 border-b border-zinc-900"
                  >
                    <dt className="text-[13px] text-zinc-500">{label}</dt>
                    <dd className="text-sm text-zinc-200 tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-2 text-xs text-zinc-500 leading-relaxed">
                {t(
                  'NHTSA’s grades for the {line}, lowest to highest across its sizes: treadwear against a reference tire graded 100, traction from AA (best) to C, temperature from A (best) to C.',
                  { line: tireGrades.line },
                )}{' '}
                <a
                  href="https://www.nhtsa.gov/vehicle-safety/tires"
                  target="_blank"
                  rel="noreferrer"
                  className={linkClass}
                >
                  {t('About the grades')}
                </a>
              </p>
            </div>
          )}
          {info && (
            <p className="mt-3 text-xs text-zinc-500 leading-relaxed">
              {t('From Wikipedia’s article')}{' '}
              <a href={info.url} target="_blank" rel="noreferrer" className={linkClass}>
                {info.title}
              </a>
              {info.title.toLowerCase() !== name.toLowerCase()
                ? t(', which may cover more than the {name}.', { name })
                : '.'}{' '}
              {t('Text under')}{' '}
              <a
                href="https://creativecommons.org/licenses/by-sa/4.0/"
                target="_blank"
                rel="noreferrer"
                className={linkClass}
              >
                CC BY-SA 4.0
              </a>
              .
            </p>
          )}
          {maker && <MakerAbout maker={maker} make={page.make.name} className="mt-6" />}
          <div className="mt-6">
            <h3 className="text-[13px] font-semibold text-zinc-400 mb-2">
              {t('Look it up elsewhere')}
            </h3>
            <ul className="flex flex-wrap gap-2">
              {elsewhere.map(([label, href]) => (
                <li key={label}>
                  <a href={href} target="_blank" rel="noreferrer" className="chip min-h-[40px]">
                    {label} ↗
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
