import type { PageSeo } from './vehicle-seo.js';
import type { ProblemAreaSummary, ProblemRanking } from '../types/problems.types.js';
import { escapeHtml } from './html.js';

const BODY_WORDS: Record<string, string> = {
  suv: 'SUVs',
  sedan: 'sedans',
  truck: 'pickups',
  hatchback: 'hatchbacks',
  minivan: 'minivans',
  coupe: 'coupes',
  wagon: 'wagons',
  convertible: 'convertibles',
  van: 'vans',
};

/** /problems: every problem area, each with its count, to its ranking. */
export function problemsIndexSeo(areas: ProblemAreaSummary[]): PageSeo {
  const list = areas
    .map(
      (area) =>
        `<li><a href="/problems/${escapeHtml(area.slug)}">${escapeHtml(area.label)}</a>: ` +
        `${area.complaints.toLocaleString('en-CA')} owner complaints over ${area.years.toLocaleString('en-CA')} model years</li>`,
    )
    .join('');
  return {
    title: 'Search by problem',
    description:
      'Pick a problem, the transmission, the engine, the air bags, and see the model years owners complained of most about it to NHTSA, by body style and year.',
    canonicalPath: '/problems',
    ogType: 'website',
    bodyHtml:
      `<main class="seo-prerender"><h1>Search by problem</h1>` +
      `<p>The model years owners complained of most to NHTSA about each part, worst first.</p>` +
      `<ul>${list}</ul>` +
      `<p><a href="/">CarInfo</a> · <a href="/methodology">How this data is sourced</a></p></main>`,
  };
}

/** /problems/transmission?body=suv: the model years with the most complaints about it. */
export function problemSeo(ranking: ProblemRanking, body?: string, model?: string): PageSeo {
  const label = ranking.area.label;
  const shape = body && BODY_WORDS[body] ? ` in ${BODY_WORDS[body]}` : '';
  // One model's years ("toyota/rav4"): its name as its rows give it.
  const first = ranking.rows[0];
  const modelName = model
    ? first
      ? `${first.make} ${first.name}`
      : model
          .split('/')
          .map((part) =>
            part.replace(
              /(^|-)([a-z])/g,
              (_, dash, letter) => `${dash ? ' ' : ''}${letter.toUpperCase()}`,
            ),
          )
          .join(' ')
    : undefined;
  const top = ranking.rows
    .slice(0, 3)
    .map((row) => (modelName ? String(row.year) : `${row.year} ${row.make} ${row.name}`));
  const rows = ranking.rows
    .slice(0, 50)
    .map(
      (row) =>
        `<li><a href="${escapeHtml(row.path)}">${escapeHtml(`${row.year} ${row.make} ${row.name}`)}</a>: ` +
        `${row.count.toLocaleString('en-CA')} complaints about it, of ${row.total.toLocaleString('en-CA')} ` +
        `(<a href="${escapeHtml(row.modelPath)}">every year</a>)</li>`,
    )
    .join('');
  const title = modelName
    ? `${modelName} ${label.toLowerCase()} problems: the years with the most complaints`
    : `${label} problems${shape}: the model years with the most complaints`;
  const description = modelName
    ? `The ${modelName} years owners complained of most to NHTSA about the ${label.toLowerCase()}` +
      (top.length ? `: ${top.join(', ')} lead.` : ': none on file.')
    : `The model years owners complained of most to NHTSA about the ${label.toLowerCase()}${shape}` +
      (top.length ? `: ${top.join(', ')} lead.` : '.');
  return {
    title,
    description,
    canonicalPath: `/problems/${ranking.area.slug}${model ? `?model=${model}` : ''}`,
    ogType: 'article',
    bodyHtml:
      `<main class="seo-prerender"><h1>${escapeHtml(modelName ? `${modelName}: ${label.toLowerCase()} problems` : `${label} problems${shape}`)}</h1>` +
      `<p>The ${escapeHtml(modelName ? `${modelName} years` : 'model years')} owners complained of most to NHTSA about the ${escapeHtml(label.toLowerCase())}, worst first. ` +
      `Not adjusted for how many of each were sold.</p>` +
      `<ol>${rows}</ol>` +
      `<p><a href="/problems/${escapeHtml(ranking.area.slug)}">Every model</a> · <a href="/problems">Every problem</a> · <a href="/methodology#reading-the-records">How this is worked out</a></p></main>`,
  };
}
