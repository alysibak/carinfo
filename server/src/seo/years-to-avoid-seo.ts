import type { PageSeo } from './vehicle-seo.js';
import type { ModelYearsToAvoid, YearsToAvoidIndex } from '../types/years-to-avoid.types.js';
import { escapeHtml } from './html.js';
import { plainPartName } from '../shared/part-names.js';

const fmt = (n: number) => n.toLocaleString('en-CA');

/** [2007, 2019, 2006] → "2007, 2019 and 2006". */
export function yearsList(years: number[]): string {
  if (years.length < 2) return years.join('');
  return `${years.slice(0, -1).join(', ')} and ${years[years.length - 1]}`;
}

/** "3.2× a typical RAV4 year", or, against a typical year of none, "where a typical year has none". */
const against = (times: number, name: string) =>
  times > 0
    ? `${times.toLocaleString('en-CA')}× a typical ${name} year`
    : 'where a typical year has none';

const FOOT =
  `<p><a href="/years-to-avoid">Every model’s years to avoid</a> · ` +
  `<a href="/methodology#reading-the-records">How this is worked out</a></p>`;

/** /years-to-avoid: the worst years on record, then every model's, by make. */
export function yearsToAvoidIndexSeo(index: YearsToAvoidIndex): PageSeo {
  const worst = index.worst
    .map(
      (row) =>
        `<li><a href="${escapeHtml(row.page)}">${row.year} ${escapeHtml(`${row.make} ${row.name}`)}</a>: ` +
        `${fmt(row.complaints)} owner complaints, ${against(row.times, escapeHtml(row.name))}</li>`,
    )
    .join('');
  const makes = new Map<string, typeof index.models>();
  for (const model of index.models)
    makes.set(model.make, [...(makes.get(model.make) ?? []), model]);
  const lists = [...makes]
    .map(
      ([make, models]) =>
        `<h2>${escapeHtml(make)}</h2><ul>` +
        models
          .map(
            (model) =>
              `<li><a href="${escapeHtml(model.page)}">${escapeHtml(`${model.make} ${model.name}`)}</a>: ` +
              (model.avoid.length
                ? `avoid ${yearsList(model.avoid.map((row) => row.year))}`
                : 'no year to avoid') +
              (model.best.length ? `; best ${yearsList(model.best)}` : '') +
              `</li>`,
          )
          .join('') +
        `</ul>`,
    )
    .join('');
  return {
    title: 'Years to avoid, every model',
    description:
      'Every model’s years with the most owner complaints against its other years, and its best years to buy, from NHTSA’s complaints and recalls in Canada.',
    canonicalPath: '/years-to-avoid',
    ogType: 'website',
    bodyHtml:
      `<main class="seo-prerender"><h1>Years to avoid</h1>` +
      `<p>Each model’s years with the most owner complaints to NHTSA against its own other years, and its best years to buy.</p>` +
      (worst ? `<h2>The worst years on record</h2><ol>${worst}</ol>` : '') +
      lists +
      `<p><a href="/">CarInfo</a> · <a href="/methodology#reading-the-records">How this is worked out</a></p></main>`,
  };
}

/** /years-to-avoid/toyota/rav4: the years to avoid and why, the best years, the ones too new. */
export function modelYearsToAvoidSeo(model: ModelYearsToAvoid): PageSeo {
  const full = `${model.make} ${model.name}`;
  const avoidYears = model.avoid.map((row) => row.year);
  const bestYears = model.best.map((row) => row.year);
  const top = model.avoid[0];
  const topPart = top?.parts[0]?.[0];
  const bestWords = bestYears.length
    ? ` The best years to buy: ${yearsList(bestYears)}.`
    : ' No year stands out as a best bet.';
  const description = !model.weighed
    ? `Too few years of ${full} records on file to call a year to avoid. Its records by year on CarInfo.`
    : avoidYears.length
      ? `${model.since ? `Of its years since ${model.since}, owners` : 'Owners'} complained most about the ${yearsList(avoidYears)} ${full}: up to ${against(
          top.times,
          model.name,
        )}${topPart ? `, mostly the ${plainPartName(topPart).toLowerCase()}` : ''}.${bestWords}`
      : model.since
        ? `No ${full} year since ${model.since} stands out: owners’ complaints are spread evenly over those years.${bestWords}`
        : `No ${full} year stands out: owners’ complaints are spread evenly over its years.${bestWords}`;

  const avoidHtml = model.avoid
    .map((row) => {
      const parts = row.parts
        .map(([part, count]) => `${escapeHtml(plainPartName(part))} (${fmt(count)})`)
        .join(', ');
      const notes = [
        `${fmt(row.complaints)} owner complaints to NHTSA, ${against(row.times, escapeHtml(model.name))}`,
        row.recalls != null ? `${fmt(row.recalls)} recalls in Canada` : '',
        row.firstOfGeneration ? 'the first year of a new generation' : '',
      ].filter(Boolean);
      const open = row.investigations.length
        ? `<p>Under investigation by NHTSA: ${row.investigations.map((record) => escapeHtml(record.subject)).join('; ')}.</p>`
        : '';
      return (
        `<li><h3><a href="${escapeHtml(row.path)}">${row.year} ${escapeHtml(full)}</a></h3>` +
        `<p>${notes.join('; ')}.</p>` +
        (parts ? `<p>What owners complained of: ${parts}.</p>` : '') +
        open +
        `</li>`
      );
    })
    .join('');
  const brief = (rows: ModelYearsToAvoid['best']) =>
    rows
      .map(
        (row) =>
          `<li><a href="${escapeHtml(row.path)}">${row.year}</a>` +
          (row.complaints != null ? `: ${fmt(row.complaints)} owner complaints` : '') +
          `</li>`,
      )
      .join('');

  return {
    title: `${full} years to avoid, and the best years to buy`,
    description,
    canonicalPath: model.page,
    ogType: 'article',
    // A model with too few years on record says nothing worth a search.
    ...(model.weighed ? {} : { noindex: true }),
    bodyHtml:
      `<main class="seo-prerender"><h1>${escapeHtml(full)} years to avoid</h1>` +
      `<p>${escapeHtml(description)}</p>` +
      (avoidHtml ? `<h2>Years to avoid</h2><ol>${avoidHtml}</ol>` : '') +
      (model.best.length ? `<h2>Best years</h2><ul>${brief(model.best)}</ul>` : '') +
      (model.tooNew.length
        ? `<h2>Too new to judge</h2><p>Owners’ complaints keep coming in for about three years.</p><ul>${brief(model.tooNew)}</ul>`
        : '') +
      `<p><a href="${escapeHtml(model.modelPath)}">Every ${escapeHtml(full)} year, compared</a></p>` +
      FOOT +
      `</main>`,
  };
}
