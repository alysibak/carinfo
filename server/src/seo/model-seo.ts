import type { ModelOverview, ModelYearOverview, ModelYearSummary } from '../types/car.types.js';
import { escapeHtml } from './html.js';
import { yearVerdict } from '../shared/year-verdict.js';
import { areaOfPart } from '../shared/problem-areas.js';
import { partWords } from './vehicle-seo.js';
import { absoluteUrl } from './site.js';
import { COMMONS_FILE } from '../utils/car-photos.js';
import type { PageSeo } from './vehicle-seo.js';
import { theftSentence } from '../shared/theft.js';
import { yearRunsText } from '../shared/year-runs.js';
import { yearChangeFacts } from '../shared/year-change-text.js';
import { ENGLISH } from '../shared/wording.js';
import { plainPartName } from '../shared/part-names.js';
import { displayModelLabel } from '../shared/vehicle-labels.js';

const KM_PER_MILE = 1.609344;

const span = (from: number, to: number) => (from === to ? `${from}` : `${from}–${to}`);

/**
 * "from 4.6 L/100 km, 202–301 hp, NHTSA 5/5, 4 recalls in Canada, 1,775
 * owner complaints to NHTSA, most about engine", as the page's row reads.
 */
export function yearFacts(row: ModelYearSummary): string {
  const { horsepower } = row;
  return [
    row.combinedMpg && `from ${(235.215 / row.combinedMpg).toFixed(1)} L/100 km`,
    row.rangeMiles && `up to ${Math.round(row.rangeMiles * KM_PER_MILE)} km range`,
    horsepower &&
      (horsepower.min === horsepower.max
        ? `${horsepower.min} hp`
        : `${horsepower.min}–${horsepower.max} hp`),
    row.safetyStars && `NHTSA ${row.safetyStars}/5`,
    row.recalls != null && `${row.recalls} ${row.recalls === 1 ? 'recall' : 'recalls'} in Canada`,
    row.complaints != null &&
      `${row.complaints.toLocaleString('en-CA')} owner ${row.complaints === 1 ? 'complaint' : 'complaints'} to NHTSA${
        row.complaintPart ? `, most about ${plainPartName(row.complaintPart).toLowerCase()}` : ''
      }`,
  ]
    .filter(Boolean)
    .join(', ');
}

/**
 * Title and description mirror what ModelPage's usePageMeta sets once the SPA
 * loads, so a crawler and a visitor see the same page.
 */
export function modelSeo(
  overview: ModelOverview,
  /** The popular match-ups it is in, side by side. */
  vs: Array<{ label: string; path: string }> = [],
): PageSeo {
  const name = `${overview.make} ${overview.name}`;
  const years = span(overview.first, overview.last);
  const title = `${name}: every year, ${years}`;
  const verdict = verdictSentence(overview);
  const description = `Every ${name} from ${overview.first} to ${overview.last}, year by year: recalls in Canada, owner complaints, NHTSA crash ratings, fuel use, power and estimated value, by generation.${verdict ? ` ${verdict}` : ''}`;
  const lead = overview.lead;
  const photo =
    lead.photo && COMMONS_FILE.test(lead.photo.src)
      ? { url: lead.photo.src, alt: `Photo: ${lead.photo.caption}` }
      : undefined;
  const url = absoluteUrl(overview.path);

  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: title,
    description,
    about: { '@type': 'Brand', name: overview.make },
    ...(url ? { url } : {}),
    ...(photo ? { image: photo.url } : {}),
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: overview.years.length,
      itemListElement: overview.years.map((row, i) => {
        const carUrl = absoluteUrl(`/car/${encodeURIComponent(row.carId)}`);
        return {
          '@type': 'ListItem',
          position: i + 1,
          name: `${row.year} ${name}`,
          ...(carUrl ? { url: carUrl } : {}),
        };
      }),
    },
  };

  return {
    title,
    description,
    canonicalPath: overview.path,
    ogType: 'website',
    jsonLd,
    ...(photo ? { image: photo } : {}),
    bodyHtml: modelSummaryHtml(overview, name, years, vs),
  };
}

/** The model's verdict, as the page gives it: which year to buy, which to watch out for. */
function verdictOf(overview: ModelOverview) {
  return yearVerdict(overview.years, {
    generationStarts: overview.generations.map((generation) => generation.from),
  });
}

/** "mostly the transmission and drivetrain", to the model's years ranked by that part where it has a ranking. */
function partNote(part: string, modelPath: string): string {
  const words = `mostly the ${escapeHtml(partWords(part).toLowerCase())}`;
  const area = areaOfPart(part);
  return area
    ? `<a href="/problems/${area.slug}?model=${escapeHtml(modelPath.replace(/^\/models\//, ''))}">${words}</a>`
    : words;
}

function verdictHtml(overview: ModelOverview, name: string): string {
  const verdict = verdictOf(overview);
  if (!verdict || (!verdict.best.length && !verdict.avoid.length)) return '';
  const href = (row: ModelYearSummary) =>
    row.configurations >= 2
      ? `${overview.path}/${row.year}`
      : `/car/${encodeURIComponent(row.carId)}`;
  const link = (row: ModelYearSummary) => `<a href="${escapeHtml(href(row))}">${row.year}</a>`;
  const count = (row: ModelYearSummary) =>
    `${(row.complaints ?? 0).toLocaleString('en-CA')} complaint${row.complaints === 1 ? '' : 's'}`;
  const items = [
    verdict.best.length
      ? `<li>Best bets: ${verdict.best.map((row) => `${link(row)} (${count(row)})`).join(', ')}</li>`
      : '',
    verdict.avoid.length
      ? `<li>Watch out for: ${verdict.avoid
          .map(({ row, firstOfGeneration }) => {
            const notes = [
              count(row),
              row.complaintPart ? partNote(row.complaintPart, overview.path) : '',
              firstOfGeneration ? 'first year of a generation' : '',
            ].filter(Boolean);
            return `${link(row)} (${notes.join(', ')})`;
          })
          .join(', ')}</li>`
      : '',
    verdict.tooNew.length
      ? `<li>Too new to judge: ${verdict.tooNew.map(link).join(', ')}</li>`
      : '',
  ].join('');
  return (
    `<h2>Which ${escapeHtml(name)} year to buy</h2><ul>${items}</ul>` +
    `<p>Each year's owner complaints to NHTSA and recalls in Canada against the model's other years${verdict.since ? ` since ${verdict.since}` : ''}, not adjusted for sales.</p>`
  );
}

/** "Best years: 2022. Watch out for 2007, 2019 and 2006." */
function verdictSentence(overview: ModelOverview): string {
  const verdict = verdictOf(overview);
  if (!verdict) return '';
  const years = (list: number[]) =>
    list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : String(list[0]);
  return [
    verdict.best.length ? `Best years: ${years(verdict.best.map((row) => row.year))}.` : '',
    verdict.avoid.length ? `Watch out for ${years(verdict.avoid.map(({ row }) => row.year))}.` : '',
  ]
    .filter(Boolean)
    .join(' ');
}

const INVESTIGATION_KINDS: Record<string, string> = {
  PE: 'Preliminary evaluation',
  EA: 'Engineering analysis',
  RQ: 'Recall query',
  DP: 'Defect petition',
  RP: 'Recall petition',
  AQ: 'Audit query',
};

/** As ModelPage lists them: what NHTSA is looking into now, and in which of the model's years. */
function investigationsHtml(overview: ModelOverview): string {
  const open = overview.investigations ?? [];
  if (!open.length) return '';
  const items = open
    .map((record) => {
      const subject = /[a-z]/.test(record.subject) ? record.subject : plainPartName(record.subject);
      return (
        `<li>${escapeHtml(yearRunsText(record.years))}: ${escapeHtml(subject)} ` +
        `(${escapeHtml(INVESTIGATION_KINDS[record.kind] ?? 'Investigation')} ${escapeHtml(record.id)}, ` +
        `opened ${escapeHtml(record.opened)})</li>`
      );
    })
    .join('');
  return (
    `<h2>Under investigation now</h2><p>Possible defects NHTSA, the U.S. safety regulator, is looking into; an investigation is not a finding.</p>` +
    `<ul>${items}</ul><p><a href="/investigations">Every open investigation</a></p>`
  );
}

/** As ModelPage lists it: what owners complained of most across the model's years. */
function problemsHtml(overview: ModelOverview, name: string): string {
  const list = overview.problems ?? [];
  if (!list.length) return '';
  const model = escapeHtml(overview.path.replace(/^\/models\//, ''));
  const items = list
    .map(
      (problem) =>
        `<li><a href="/problems/${problem.slug}?model=${model}">${escapeHtml(problem.label)}</a>: ` +
        `${problem.complaints.toLocaleString('en-CA')} owner complaints over ${problem.years} model year${problem.years === 1 ? '' : 's'}</li>`,
    )
    .join('');
  return `<h2>What ${escapeHtml(name)} owners complain of</h2><ul>${items}</ul>`;
}

/**
 * Every year as a link to its car, by generation, and the rivals' pages:
 * what a crawler follows to reach the 37,000 car pages from a thousand.
 * React replaces it when the app mounts.
 */
function modelSummaryHtml(
  overview: ModelOverview,
  name: string,
  years: string,
  vs: Array<{ label: string; path: string }>,
): string {
  const groups: Array<{ label?: string; rows: ModelYearSummary[] }> = [];
  for (const row of overview.years) {
    const group = groups.at(-1);
    if (group && group.label === row.generation) group.rows.push(row);
    else groups.push({ label: row.generation, rows: [row] });
  }
  const sections = groups
    .map(
      (group) =>
        `<h2>${escapeHtml(group.label ?? 'Model years')}</h2><ul>` +
        group.rows
          .map((row) => {
            const href =
              row.configurations >= 2
                ? `${overview.path}/${row.year}`
                : `/car/${encodeURIComponent(row.carId)}`;
            return (
              `<li><a href="${escapeHtml(href)}">${row.year} ${escapeHtml(name)}</a>` +
              `${yearFacts(row) ? `: ${escapeHtml(yearFacts(row))}` : ''}` +
              `${row.changes ? `. ${escapeHtml(yearChangeFacts(row.changes, row.fuelTypes, ENGLISH).join('; '))}` : ''}</li>`
            );
          })
          .join('') +
        `</ul>`,
    )
    .join('');
  const rivals = overview.rivals.length
    ? `<h2>Shopped against</h2><ul>${overview.rivals
        .map(
          (rival) =>
            `<li><a href="${escapeHtml(rival.path)}">${escapeHtml(`${rival.make} ${rival.name}`)}</a></li>`,
        )
        .join('')}</ul>`
    : '';
  const sideBySide = vs.length
    ? `<h2>Side by side</h2><ul>${vs
        .map((pair) => `<li><a href="${escapeHtml(pair.path)}">${escapeHtml(pair.label)}</a></li>`)
        .join('')}</ul>`
    : '';
  // As ModelPage says it: Équité's ranking, with its page for the counts.
  const place = overview.theft;
  const theft = place
    ? `<h2>Theft in Canada</h2><p>${escapeHtml(theftSentence(place, ENGLISH))} <a href="${escapeHtml(place.url)}">Équité's top ${place.of}</a></p>`
    : '';
  return (
    `<main class="seo-prerender">` +
    `<h1>${escapeHtml(name)}</h1>` +
    `<p>${escapeHtml(`${years}, ${overview.years.length} model years on file${overview.onSale ? ', on sale' : ''}.`)} ` +
    `Each year's span or best across its versions: EPA ratings and NHTSA stars; Transport Canada's recalls and NHTSA's owner complaints for the model year, not adjusted for sales.</p>` +
    verdictHtml(overview, name) +
    investigationsHtml(overview) +
    problemsHtml(overview, name) +
    theft +
    sections +
    rivals +
    sideBySide +
    `<p><a href="/">CarInfo</a> · <a href="/methodology">How this data is sourced</a></p>` +
    `</main>`
  );
}

/**
 * What the model page's verdict says of one year, in a sentence: "One of the
 * Jeep Cherokee years to watch out for: 2,652 owner complaints, mostly the
 * transmission and drivetrain." Nothing for a year it leaves alone.
 */
export function standingSentence(
  standing: ModelYearOverview['yearStanding'],
  summary: ModelYearSummary,
  model: string,
): string {
  const complaints = summary.complaints ?? 0;
  const count = `${complaints.toLocaleString('en-CA')} owner complaint${complaints === 1 ? '' : 's'}`;
  if (standing === 'avoid') {
    const part = summary.complaintPart
      ? `, mostly the ${partWords(summary.complaintPart).toLowerCase()}`
      : '';
    return `One of the ${model} years to watch out for: ${count}${part}.`;
  }
  if (standing === 'best') return `One of the ${model}'s best bets among its years: ${count}.`;
  if (standing === 'too-new') return 'Too new to judge: owner complaints are still coming in.';
  return '';
}

/**
 * One model year with several configurations: mirrors ModelYearPage's title
 * and lists each version so crawlers reach the car pages.
 */
export function modelYearSeo(overview: ModelYearOverview): PageSeo {
  const name = `${overview.year} ${overview.make} ${overview.name}`;
  const title = name;
  const standing = standingSentence(
    overview.yearStanding,
    overview.summary,
    `${overview.make} ${overview.name}`,
  );
  const description = `${overview.summary.configurations} configurations of the ${overview.year} ${overview.make} ${overview.name}: fuel use, power, crash ratings and estimated value side by side.${standing ? ` ${standing}` : ''}`;
  const lead = overview.cars.find((car) => car.photo) ?? overview.cars[0];
  const photo =
    lead?.photo && COMMONS_FILE.test(lead.photo.src)
      ? { url: lead.photo.src, alt: `Photo: ${lead.photo.caption}` }
      : undefined;
  const url = absoluteUrl(overview.path);

  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: title,
    description,
    about: { '@type': 'Brand', name: overview.make },
    ...(url ? { url } : {}),
    ...(photo ? { image: photo.url } : {}),
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: overview.cars.length,
      itemListElement: overview.cars.map((car, i) => {
        const carUrl = absoluteUrl(`/car/${encodeURIComponent(car.id)}`);
        return {
          '@type': 'ListItem',
          position: i + 1,
          name: `${car.year} ${car.make} ${displayModelLabel(car)}`,
          ...(carUrl ? { url: carUrl } : {}),
        };
      }),
    },
  };

  const list = overview.cars
    .map(
      (car) =>
        `<li><a href="/car/${escapeHtml(encodeURIComponent(car.id))}">${escapeHtml(
          `${car.year} ${car.make} ${displayModelLabel(car)}`,
        )}</a></li>`,
    )
    .join('');

  return {
    title,
    description,
    canonicalPath: overview.path,
    ogType: 'website',
    jsonLd,
    ...(photo ? { image: photo } : {}),
    bodyHtml:
      `<main class="seo-prerender">` +
      `<h1>${escapeHtml(name)}</h1>` +
      `<p>${escapeHtml(`${overview.summary.configurations} ${overview.summary.configurations === 1 ? 'version' : 'versions'} on file.`)} ` +
      `<a href="${escapeHtml(overview.modelPath)}">Every year of the ${escapeHtml(`${overview.make} ${overview.name}`)}</a>.</p>` +
      (standing
        ? `<p>${escapeHtml(standing)} <a href="${escapeHtml(overview.modelPath)}#which-year">Which year to buy</a></p>`
        : '') +
      `<ul>${list}</ul>` +
      `<p><a href="/">CarInfo</a> · <a href="/methodology">How this data is sourced</a></p>` +
      `</main>`,
  };
}
