import type { VehicleKindSlug } from '../shared/vehicle-kinds.js';
import type {
  VehicleIndex,
  VehicleKindPage,
  VehicleMakePage,
  VehicleModelPage,
  VehicleRecall,
} from '../types/vehicle.types.js';
import { escapeHtml } from './html.js';
import { absoluteUrl } from './site.js';
import type { PageSeo } from './vehicle-seo.js';

/** Each kind in a title and in a sentence: mirrors client/src/utils/vehicleKinds.ts. */
export const KIND_WORDS: Record<VehicleKindSlug, { title: string; many: string }> = {
  motorcycles: { title: 'Motorcycles', many: 'motorcycles' },
  motorhomes: { title: 'Motorhomes', many: 'motorhomes' },
  trailers: { title: 'Trailers', many: 'trailers' },
  'off-road': { title: 'Off-road vehicles', many: 'off-road vehicles' },
  snowmobiles: { title: 'Snowmobiles', many: 'snowmobiles' },
  'three-wheelers': { title: 'Three-wheelers', many: 'three-wheelers' },
  scooters: { title: 'Scooters and mopeds', many: 'scooters and mopeds' },
  'car-seats': { title: 'Child car seats', many: 'child car seats' },
  tires: { title: 'Tires', many: 'tires' },
  'heavy-duty': { title: 'Heavy-duty pickups and vans', many: 'heavy-duty pickups and vans' },
  'commercial-trucks': { title: 'Commercial trucks', many: 'commercial trucks' },
  buses: { title: 'Buses', many: 'buses' },
};

const span = (from: number, to: number) => (from === to ? `${from}` : `${from}–${to}`);
const plural = (n: number, one: string, many: string) =>
  `${n.toLocaleString('en-CA')} ${n === 1 ? one : many}`;
const SOURCE = 'Transport Canada’s recall records and NHTSA’s owner complaints';

/** /vehicles: every kind past the cars, with its counts. */
export function vehicleIndexSeo(index: VehicleIndex): PageSeo {
  const title = 'Motorcycles, RVs, trailers and more: recalls in Canada';
  const models = index.kinds.reduce((n, kind) => n + kind.models, 0);
  const description = `Recalls in Canada for ${models.toLocaleString('en-CA')} models of motorcycles, motorhomes, trailers, off-road vehicles, snowmobiles, heavy-duty pickups, trucks, buses, child car seats and tires, make by make and year by year.`;
  return {
    title,
    description,
    canonicalPath: '/vehicles',
    ogType: 'website',
    bodyHtml:
      `<main class="seo-prerender"><h1>${escapeHtml(title)}</h1><p>${escapeHtml(description)}</p><ul>` +
      index.kinds
        .map(
          (kind) =>
            `<li><a href="/${kind.kind}">${escapeHtml(KIND_WORDS[kind.kind].title)}</a>: ${plural(kind.models, 'model', 'models')}, ${plural(kind.recalls, 'recall', 'recalls')}</li>`,
        )
        .join('') +
      `</ul><p><a href="/">CarInfo</a></p></main>`,
  };
}

/** /motorcycles: a kind's makes. */
export function vehicleKindSeo(page: VehicleKindPage): PageSeo {
  const words = KIND_WORDS[page.kind];
  const title = `${words.title}: recalls in Canada by make and model`;
  const models = page.makes.reduce((n, make) => n + make.models, 0);
  const description = `${plural(page.recalls, 'recall', 'recalls')} in Canada for ${plural(models, 'model', 'models')} of ${words.many} from ${plural(page.makes.length, 'make', 'makes')}, from ${SOURCE}.`;
  return {
    title,
    description,
    canonicalPath: `/${page.kind}`,
    ogType: 'website',
    bodyHtml:
      `<main class="seo-prerender"><h1>${escapeHtml(words.title)}</h1><p>${escapeHtml(description)}</p><ul>` +
      page.makes
        .map(
          (make) =>
            `<li><a href="${escapeHtml(make.path)}">${escapeHtml(make.name)}</a>: ${plural(make.models, 'model', 'models')}, ${span(make.first, make.last)}</li>`,
        )
        .join('') +
      `</ul><p><a href="/vehicles">Every kind of vehicle</a> · <a href="/">CarInfo</a></p></main>`,
  };
}

/** /motorcycles/harley-davidson: a make's models of a kind. */
export function vehicleMakeSeo(page: VehicleMakePage): PageSeo {
  const words = KIND_WORDS[page.kind];
  const first = Math.min(...page.models.map((m) => m.first));
  const last = Math.max(...page.models.map((m) => m.last));
  const title = `${page.name} ${words.many}: recalls by model`;
  const description = `${plural(page.models.length, 'model', 'models')} of ${page.name} ${words.many} from ${span(first, last)} with ${plural(page.recalls, 'recall', 'recalls')} in Canada on file, from ${SOURCE}.`;
  return {
    title,
    description,
    canonicalPath: page.path,
    ogType: 'website',
    bodyHtml:
      `<main class="seo-prerender"><h1>${escapeHtml(`${page.name} ${words.many}`)}</h1><p>${escapeHtml(description)}</p><ul>` +
      page.models
        .map(
          (model) =>
            `<li><a href="${escapeHtml(model.path)}">${escapeHtml(`${page.name} ${model.name}`)}</a> (${span(model.first, model.last)}): ${plural(model.recalls, 'recall', 'recalls')}</li>`,
        )
        .join('') +
      `</ul><p><a href="/${page.kind}">${escapeHtml(words.title)}</a> · <a href="/">CarInfo</a></p></main>`,
  };
}

/** A recall's first sentence: what is wrong, in a line. */
function headline(recall: VehicleRecall): string {
  const text = recall.summary
    .replace(/^\s*Issue\s*:\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  const [first] = text.split(/(?<=[.!?])\s+(?=[A-Z])/);
  return first.length > 220 ? `${first.slice(0, 217).replace(/\s+\S*$/, '')}…` : first;
}

/**
 * A model's page (/motorcycles/harley-davidson/street-glide), or one of its
 * years (…/street-glide/2014): its recalls in Canada and the owner
 * complaints to NHTSA, listed for crawlers.
 */
export function vehicleModelSeo(page: VehicleModelPage, year?: number): PageSeo {
  const name = `${page.make.name} ${page.name}`;
  const recalls = year ? page.recalls.filter((r) => r.years.includes(year)) : page.recalls;
  const complaints = year
    ? (page.complaints?.[String(year)]?.complaints ?? 0)
    : Object.values(page.complaints ?? {}).reduce((n, y) => n + y.complaints, 0);
  const when = year ? `the ${year} ${name}` : `the ${name}, ${span(page.first, page.last)}`;
  const title = year ? `${year} ${name} recalls in Canada` : `${name} recalls in Canada`;
  const description =
    `${plural(recalls.length, 'recall', 'recalls')} in Canada for ${when}, from Transport Canada` +
    (complaints
      ? `, and ${plural(complaints, 'owner complaint', 'owner complaints')} to NHTSA.`
      : '.');
  const url = absoluteUrl(year ? `${page.path}/${year}` : page.path);
  const items = recalls
    .map(
      (recall) =>
        `<li><strong>${escapeHtml(recall.system)}</strong> (${escapeHtml(recall.date)}, Transport Canada recall ${escapeHtml(recall.number)}, model years ${span(recall.years[0], recall.years[recall.years.length - 1])}): ${escapeHtml(headline(recall))}</li>`,
    )
    .join('');
  const years = page.years
    .map((y) => `<a href="${escapeHtml(`${page.path}/${y.year}`)}">${y.year}</a>`)
    .join(' · ');
  return {
    title,
    description,
    canonicalPath: year ? `${page.path}/${year}` : page.path,
    ogType: 'article',
    // A year with nothing on file is a page to land on, not one to index.
    ...(year && !recalls.length && !complaints ? { noindex: true } : {}),
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: title,
      description,
      ...(url ? { url } : {}),
    },
    bodyHtml:
      `<main class="seo-prerender"><h1>${escapeHtml(title)}</h1><p>${escapeHtml(description)}</p>` +
      (items ? `<h2>Recalls</h2><ol>${items}</ol>` : '') +
      (!year && years ? `<h2>By model year</h2><p>${years}</p>` : '') +
      `<p><a href="${escapeHtml(year ? page.path : page.make.path)}">${escapeHtml(year ? name : page.make.name)}</a> · <a href="/${page.kind}">${escapeHtml(KIND_WORDS[page.kind].title)}</a> · <a href="/">CarInfo</a></p></main>`,
  };
}
