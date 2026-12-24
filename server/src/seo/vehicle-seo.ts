import type { Car } from '../types/car.types.js';
import {
  displayListingSubtitle,
  displayVehicleTitle,
  formatTransmissionLabel,
} from '../shared/vehicle-labels.js';
import { ENGLISH } from '../shared/wording.js';
import { escapeHtml } from './html.js';
import { absoluteUrl } from './site.js';
import { COMMONS_FILE } from '../utils/car-photos.js';
import { getModelYears, modelLineKey, modelPageOf } from '../services/car.service.js';
import { yearStanding } from '../shared/year-verdict.js';
import { canadianRecallsFor, complaintsFor } from '../services/safety-records.service.js';
import { splitRecalls } from '../shared/recall-scope.js';
import { areaOfPart } from '../shared/problem-areas.js';
import { medianKm } from '../shared/km-bands.js';
import type { CanadianRecall, ComplaintSummary } from '../types/car.types.js';

const TECH_WORDS = {
  standard: 'Standard',
  optional: 'Optional',
  some: 'Standard on some versions',
} as const;

export interface PageSeo {
  title: string;
  description: string;
  /** Path only; made absolute when SITE_URL is known. */
  canonicalPath: string;
  ogType: 'website' | 'article';
  jsonLd?: Record<string, unknown>;
  /** A photo for link previews, absolute, in place of the site's own; and what it shows. */
  image?: { url: string; alt: string };
  /** Server-rendered, crawlable body shown until the SPA mounts. */
  bodyHtml?: string;
  noindex?: boolean;
  /** An RSS feed the page offers readers: the recalls pages' /recalls.xml. */
  feed?: { title: string; path: string };
}

const FUEL_LABEL: Record<string, string> = {
  gasoline: 'Gasoline',
  diesel: 'Diesel',
  hybrid: 'Hybrid',
  'plug-in hybrid': 'Plug-in hybrid',
  electric: 'Electric',
  hydrogen: 'Hydrogen fuel cell',
  'natural gas': 'Natural gas (CNG)',
};

/** schema.org wants a URL or free text; these are the closest standard terms. */
const SCHEMA_FUEL: Record<string, string> = {
  gasoline: 'Gasoline',
  diesel: 'Diesel',
  hybrid: 'Hybrid',
  'plug-in hybrid': 'Plug-in hybrid electric',
  electric: 'Electricity',
  hydrogen: 'Hydrogen',
  'natural gas': 'Compressed natural gas',
};

const DRIVE_SCHEMA: Record<string, string> = {
  FWD: 'https://schema.org/FrontWheelDriveConfiguration',
  RWD: 'https://schema.org/RearWheelDriveConfiguration',
  AWD: 'https://schema.org/AllWheelDriveConfiguration',
  '4WD': 'https://schema.org/FourWheelDriveConfiguration',
};

function isElectrified(car: Car): boolean {
  return car.engine.fuelType === 'electric' || car.engine.fuelType === 'hydrogen';
}

/** The car as its page titles it: "2022 Honda Civic", not EPA's "Civic 4Dr". */
export function vehicleName(car: Car): string {
  return displayVehicleTitle(car);
}

const KM_PER_MILE = 1.609344;
const L100KM_FROM_MPG = 235.215;

/**
 * As a Canadian reads it, as the page shows it: "7.8 L/100 km combined", an
 * electric car's "15.2 kWh/100 km combined"; EPA's MPGe only where its
 * measured consumption is not on file.
 */
function efficiencyPhrase(car: Car): string | null {
  const combined = car.fuelEconomy?.combined;
  if (!combined) return null;
  if (car.engine.fuelType === 'electric') {
    const kWh = car.epa?.kWhPer100Mi;
    return kWh && kWh > 0
      ? `${(kWh / KM_PER_MILE).toFixed(1)} kWh/100 km combined`
      : `${Math.round(combined)} MPGe combined`;
  }
  if (isElectrified(car)) return `${Math.round(combined)} MPGe combined`;
  return `${(L100KM_FROM_MPG / combined).toFixed(1)} L/100 km combined`;
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * "5.0L V8", "2.0L 4-cylinder turbo": configurations of one model and year
 * often differ only here, and each has its own page.
 */
function engineSummary(car: Car): string | null {
  const { displacement, configuration, cylinders, aspiration } = car.engine;
  if (!displacement) return null;
  // "4-cylinder", not EPA's "I4"; "flat-4" for a boxer, "V6" as it is.
  const inline = configuration ? /^I(\d+)$/.exec(configuration) : null;
  const flat = configuration ? /^Flat-(\d+)$/.exec(configuration) : null;
  const layout = inline
    ? `${inline[1]}-cylinder`
    : flat
      ? `flat-${flat[1]}`
      : configuration === 'VR6'
        ? 'V6'
        : (configuration ?? (cylinders ? `${cylinders}-cylinder` : null));
  const induction =
    aspiration === 'turbocharged'
      ? 'turbo'
      : aspiration === 'supercharged'
        ? 'supercharged'
        : aspiration
          ? 'turbo + supercharged'
          : null;
  const litres = Number.isInteger(displacement * 10)
    ? displacement.toFixed(1)
    : String(displacement);
  return [`${litres}L`, layout, induction].filter(Boolean).join(' ');
}

/** A part as a reader says it: the problem area's name, else NHTSA's in sentence case. */
export function partWords(part: string): string {
  const area = areaOfPart(part);
  if (area) return area.label;
  const lower = part.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

/** The model year's records that bear on this car: its recalls in Canada and owners' complaints. */
function carRecords(car: Car): { recalls?: CanadianRecall[]; complaints?: ComplaintSummary } {
  const line = modelLineKey(car);
  const all = canadianRecallsFor(line, car.year);
  return {
    // Those that can cover this version: the RAV4 Prime's are not a gasoline RAV4's.
    recalls: all
      ? splitRecalls(all, { fuelType: car.engine.fuelType, mildHybrid: car.engine.mildHybrid })
          .applies
      : undefined,
    complaints: complaintsFor(line, car.year),
  };
}

/** "6 recalls in Canada and 914 owner complaints, most about the fuel system and engine." */
function recordsSentence(records: ReturnType<typeof carRecords>): string {
  const parts: string[] = [];
  if (records.recalls) {
    const n = records.recalls.length;
    parts.push(n === 1 ? '1 recall in Canada' : `${n.toLocaleString('en-CA')} recalls in Canada`);
  }
  const c = records.complaints;
  if (c) {
    const top = c.parts.slice(0, 2).map(([part]) => partWords(part).toLowerCase());
    parts.push(
      `${c.complaints.toLocaleString('en-CA')} owner complaint${c.complaints === 1 ? '' : 's'}` +
        (c.complaints > 0 && top.length ? `, most about the ${top.join(' and ')}` : ''),
    );
  }
  return parts.length ? `${parts.join(' and ')}.` : '';
}

/**
 * What the model page's verdict says of the car's year, where it warns of it
 * or recommends it: "One of the Jeep Cherokee years to watch out for."
 */
function standingOf(car: Car): { text: string; path: string } | null {
  const page = modelPageOf(car);
  const [, , make, model] = page?.path.split('/') ?? [];
  const overview = make && model ? getModelYears(make, model) : null;
  if (!page || !overview) return null;
  const standing = yearStanding(overview.years, car.year, {
    generationStarts: overview.generations.map((generation) => generation.from),
  });
  const path = `${page.path}#which-year`;
  if (standing === 'avoid')
    return { text: `One of the ${page.label} years to watch out for.`, path };
  if (standing === 'best')
    return { text: `One of the ${page.label}'s best bets among its years.`, path };
  return null;
}

/**
 * Title and description mirror what CarDetail's usePageMeta sets once the SPA
 * loads, so a crawler and a user see the same page identity.
 */
export function vehicleSeo(car: Car): PageSeo {
  const name = vehicleName(car);
  const records = carRecords(car);
  const base = FUEL_LABEL[car.engine.fuelType] ?? car.engine.fuelType;
  // As the page says it: "Gasoline mild hybrid", not a "Hybrid" (EPA's word).
  const fuel = car.engine.mildHybrid ? `${base} mild hybrid` : base;
  const efficiency = efficiencyPhrase(car);

  const facts = [
    engineSummary(car),
    efficiency,
    `${fuel.toLowerCase()} ${car.bodyStyle}`,
    car.driveType,
  ]
    .filter(Boolean)
    .join(', ');

  // What sets the page apart, said first after the car: its recalls and complaints.
  const said = recordsSentence(records);
  const standing = standingOf(car);
  const description = said
    ? `${name}: ${facts}. ${said}${standing ? ` ${standing.text}` : ''} Crash ratings and Canadian running costs from the public records.`
    : `${name}: ${facts}. Its crash ratings, recalls in Canada and owners’ complaints from ` +
      `the public records, and Canadian running costs, marked as estimates.`;

  // A listing EPA gives twice is indexed as the one that stands for both.
  const path = `/car/${encodeURIComponent(car.twinOf ?? car.id)}`;
  const url = absoluteUrl(path);
  // The generation's photo from Commons (utils/car-photos.ts), for previews and search.
  const photo =
    car.photo && COMMONS_FILE.test(car.photo.src)
      ? { url: car.photo.src, alt: `Photo: ${car.photo.caption}` }
      : undefined;

  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Car',
    name,
    brand: { '@type': 'Brand', name: car.make },
    manufacturer: { '@type': 'Organization', name: car.make },
    model: car.model,
    ...(photo ? { image: photo.url } : {}),
    vehicleModelDate: String(car.year),
    bodyType: car.bodyStyle,
    fuelType: SCHEMA_FUEL[car.engine.fuelType] ?? car.engine.fuelType,
    ...(car.transmission?.type ? { vehicleTransmission: car.transmission.type } : {}),
    ...(DRIVE_SCHEMA[car.driveType]
      ? { driveWheelConfiguration: DRIVE_SCHEMA[car.driveType] }
      : {}),
    ...(car.fuelEconomy?.combined
      ? {
          fuelEfficiency: {
            '@type': 'QuantitativeValue',
            value: Math.round(car.fuelEconomy.combined),
            unitText: isElectrified(car) ? 'MPGe' : 'mpg',
          },
        }
      : {}),
    ...(car.engine.displacement || car.engine.horsepower
      ? {
          vehicleEngine: {
            '@type': 'EngineSpecification',
            fuelType: SCHEMA_FUEL[car.engine.fuelType] ?? car.engine.fuelType,
            ...(car.engine.aspiration ? { engineType: capitalize(car.engine.aspiration) } : {}),
            ...(car.engine.displacement
              ? {
                  engineDisplacement: {
                    '@type': 'QuantitativeValue',
                    value: car.engine.displacement,
                    unitCode: 'LTR',
                  },
                }
              : {}),
            ...(car.engine.horsepower
              ? {
                  enginePower: {
                    '@type': 'QuantitativeValue',
                    value: car.engine.horsepower,
                    unitCode: 'BHP',
                  },
                }
              : {}),
          },
        }
      : {}),
    ...(url ? { url } : {}),
    // Deliberately no `offers`. Our prices are model estimates, and schema.org
    // Offer asserts a real price at which the vehicle is for sale — marking an
    // estimate up that way would misrepresent it to search engines.
  };

  return {
    title: name,
    description,
    canonicalPath: path,
    ogType: 'article',
    jsonLd,
    ...(photo ? { image: photo } : {}),
    bodyHtml: vehicleSummaryHtml(car, efficiency, fuel, records, standing),
  };
}

function recordsHtml(car: Car, records: ReturnType<typeof carRecords>): string {
  const { recalls, complaints } = records;
  if (!recalls && !complaints) return '';
  const items: string[] = [];
  if (recalls) {
    items.push(
      `<li>Recalls in Canada (Transport Canada): ${recalls.length}` +
        (recalls.length
          ? `<ul>${recalls
              .slice(0, 8)
              .map(
                (r) =>
                  `<li>${escapeHtml(r.system)}, ${escapeHtml(r.date)} (recall ${escapeHtml(r.number)})</li>`,
              )
              .join('')}</ul>`
          : '') +
        `</li>`,
    );
  }
  if (complaints) {
    // Each part to the model's own years ranked by it, as the car's page links it.
    const model = modelPageOf(car)?.path.replace(/^\/models\//, '');
    const parts = complaints.parts
      .map(([part, n]) => {
        const area = areaOfPart(part);
        const words = escapeHtml(partWords(part));
        // Each part to its ranking across every model year of this shape.
        const named = area
          ? `<a href="/problems/${area.slug}?${escapeHtml(model ? `model=${model}` : `body=${encodeURIComponent(car.bodyStyle)}`)}">${words}</a>`
          : words;
        // How far the cars had gone: what searchers ask of a part ("at what mileage").
        const partBands = complaints.partKm?.[part];
        const half = partBands && medianKm(partBands);
        return `<li>${named}: ${n.toLocaleString('en-CA')}${half ? `, half of them under ${half.toLocaleString('en-CA')} km` : ''}</li>`;
      })
      .join('');
    const half = complaints.km && medianKm(complaints.km);
    items.push(
      `<li>Owner complaints to NHTSA (U.S.): ${complaints.complaints.toLocaleString('en-CA')}` +
        (half
          ? `; of those that give the distance on the clock, half had gone less than ${half.toLocaleString('en-CA')} km`
          : '') +
        (parts ? `<ul>${parts}</ul>` : '') +
        `</li>`,
    );
    const harm = [
      complaints.crashes ? `${complaints.crashes} reporting a crash` : '',
      complaints.fires ? `${complaints.fires} reporting a fire` : '',
      complaints.injuries ? `${complaints.injuries} injured` : '',
      complaints.deaths ? `${complaints.deaths} killed` : '',
    ].filter(Boolean);
    if (harm.length) items.push(`<li>${escapeHtml(harm.join(', '))}</li>`);
  }
  return `<h2>Recalls and owner complaints</h2><ul>${items.join('')}</ul>`;
}

/**
 * A plain, readable summary of the record. Crawlers index it, visitors without
 * JavaScript get something useful, and React replaces it the moment the app
 * mounts (createRoot discards existing children).
 */
function vehicleSummaryHtml(
  car: Car,
  efficiency: string | null,
  fuel: string,
  records: ReturnType<typeof carRecords> = {},
  standing: { text: string; path: string } | null = null,
): string {
  const rows: Array<[string, string]> = [
    ['Body style', car.bodyStyle],
    ['Drive', car.driveType],
    ['Fuel', fuel],
  ];
  if (efficiency) rows.push(['Fuel economy (EPA)', efficiency]);
  if (car.fuelEconomy?.city && car.fuelEconomy?.highway && !isElectrified(car)) {
    rows.push([
      'City / highway',
      `${(L100KM_FROM_MPG / car.fuelEconomy.city).toFixed(1)} / ${(L100KM_FROM_MPG / car.fuelEconomy.highway).toFixed(1)} L/100 km`,
    ]);
  }
  if (car.engine.displacement)
    rows.push(['Displacement', `${car.engine.displacement.toFixed(1)} L`]);
  if (car.engine.cylinders) rows.push(['Cylinders', String(car.engine.cylinders)]);
  if (car.engine.aspiration) rows.push(['Induction', capitalize(car.engine.aspiration)]);
  if (car.engine.horsepower) rows.push(['Horsepower', `${car.engine.horsepower} hp`]);
  if (car.transmission?.type) {
    // The page's own label: "CVT", not "7-speed cvt".
    rows.push(['Transmission', formatTransmissionLabel(car.transmission, ENGLISH)]);
  }
  if (car.safetyRating?.overall) rows.push(['NHTSA overall', `${car.safetyRating.overall} / 5`]);
  if (car.safetyRating?.rolloverRisk != null) {
    rows.push(['Rollover risk (NHTSA)', `${Math.round(car.safetyRating.rolloverRisk * 100)}%`]);
  }
  const tech = car.safetyTech;
  if (tech?.fcw) rows.push(['Forward collision warning (NHTSA)', TECH_WORDS[tech.fcw]]);
  if (tech?.ldw) rows.push(['Lane departure warning (NHTSA)', TECH_WORDS[tech.ldw]]);

  const list = rows.map(([k, v]) => `<dt>${escapeHtml(k)}</dt><dd>${escapeHtml(v)}</dd>`).join('');
  const configuration = displayListingSubtitle(car, ENGLISH);

  return (
    `<main class="seo-prerender">` +
    `<h1>${escapeHtml(vehicleName(car))}</h1>` +
    // The human label the client also shows ("6-Speed Manual"), never the raw
    // EPA trim slug.
    `<p>${escapeHtml(configuration ? `${configuration}. ` : '')}Specifications from the U.S. EPA fuel-economy dataset.</p>` +
    `<dl>${list}</dl>` +
    recordsHtml(car, records) +
    (standing
      ? `<p>${escapeHtml(standing.text)} <a href="${escapeHtml(standing.path)}">Which year to buy</a></p>`
      : '') +
    `<p><a href="/">CarInfo</a> · <a href="/methodology">How this data is sourced</a></p>` +
    `</main>`
  );
}
