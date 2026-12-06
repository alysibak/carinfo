import type { PageSeo } from './vehicle-seo.js';
import type { BestUsedIndex, BestUsedList } from '../types/best-used.types.js';
import { bestUsedSlug } from '../services/best-used.service.js';
import { escapeHtml } from './html.js';

/** How a list names its body in a title: "SUVs", "cars". */
export const BODY_TITLES: Record<string, string> = {
  cars: 'cars',
  suvs: 'SUVs',
  sedans: 'sedans',
  pickups: 'pickups',
  hatchbacks: 'hatchbacks',
  minivans: 'minivans',
  wagons: 'wagons',
  coupes: 'coupes',
};

const money = (n: number) => `$${n.toLocaleString('en-CA')}`;

/** "Best used SUVs under $15,000". */
export const bestUsedTitle = (body: string, budget: number): string =>
  `Best used ${BODY_TITLES[body] ?? body} under ${money(budget)}`;

const FOOT =
  `<p><a href="/best-used">Every budget</a> · <a href="/years-to-avoid">Years to avoid</a> · ` +
  `<a href="/methodology#reading-the-records">How this is worked out</a></p>`;

/** /best-used/suvs-under-15000: the models whose better years fit, newest first. */
export function bestUsedSeo(list: BestUsedList): PageSeo {
  const title = bestUsedTitle(list.body, list.budget);
  const names = list.models
    .slice(0, 5)
    .map((model) => `${model.years[0].year} ${model.make} ${model.name}`);
  const description = list.models.length
    ? `${list.total} models with a year under ${money(list.budget)} that is one of its better years by owners’ complaints, never a year to avoid: ${names.join(', ')} and more. Values are estimates.`
    : `No ${BODY_TITLES[list.body]} with a better year under ${money(list.budget)} on file.`;
  const items = list.models
    .map(
      (model) =>
        `<li><a href="${escapeHtml(model.lead.path)}">${model.lead.year} ${escapeHtml(`${model.make} ${model.name}`)}</a>: ` +
        `from ${money(model.lead.from)}` +
        (model.lead.standing === 'best'
          ? ', one of its best years'
          : ', fewer complaints than its typical year') +
        (model.lead.stars ? `; ${model.lead.stars}-star NHTSA crash rating` : '') +
        (model.lead.lPer100km ? `; ${model.lead.lPer100km} L/100 km` : '') +
        (model.years.length > 1
          ? `. Also ${model.years
              .slice(1)
              .map((year) => year.year)
              .join(', ')}`
          : '') +
        `.</li>`,
    )
    .join('');
  return {
    title,
    description,
    canonicalPath: `/best-used/${bestUsedSlug(list.body, list.budget)}`,
    ogType: 'website',
    // An empty list says nothing worth a search.
    ...(list.models.length ? {} : { noindex: true }),
    bodyHtml:
      `<main class="seo-prerender"><h1>${escapeHtml(title)}</h1>` +
      `<p>Each is one of its model’s better years by owners’ complaints to NHTSA, never a year to avoid, with an estimated value under ${money(list.budget)}. Newest first.</p>` +
      (items ? `<ol>${items}</ol>` : '') +
      `<p>Values are our estimates for an average example, not listings: mileage and condition move them a lot.</p>` +
      FOOT +
      `</main>`,
  };
}

/** /best-used: every body at every budget, those with models. */
export function bestUsedIndexSeo(index: BestUsedIndex): PageSeo {
  const rows = index.bodies
    .map((body) => {
      const links = index.budgets
        .filter((budget) => index.counts[bestUsedSlug(body, budget)] > 0)
        .map(
          (budget) =>
            `<a href="/best-used/${bestUsedSlug(body, budget)}">under ${money(budget)}</a>`,
        );
      return links.length ? `<li>${escapeHtml(BODY_TITLES[body])}: ${links.join(', ')}</li>` : '';
    })
    .join('');
  return {
    title: 'Best used cars by budget',
    description:
      'Used cars, SUVs, sedans, pickups and more under $5,000 to $30,000: each model’s better years by owners’ complaints, never a year to avoid.',
    canonicalPath: '/best-used',
    ogType: 'website',
    bodyHtml:
      `<main class="seo-prerender"><h1>Best used cars by budget</h1>` +
      `<p>Each list holds the models whose better years, by owners’ complaints against the model’s other years, fit the budget.</p>` +
      `<ul>${rows}</ul>` +
      FOOT +
      `</main>`,
  };
}
