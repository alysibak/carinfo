import type { PageSeo } from './vehicle-seo.js';
import type {
  CoveredModel,
  InvestigationFeed,
  InvestigationFeedItem,
  RecallFeed,
  RecallFeedItem,
} from '../types/records.types.js';
import { plainPartName } from '../shared/part-names.js';
import { escapeHtml } from './html.js';

const KINDS: Record<string, string> = {
  PE: 'Preliminary evaluation',
  EA: 'Engineering analysis',
  RQ: 'Recall query',
  DP: 'Defect petition',
  RP: 'Recall petition',
  AQ: 'Audit query',
};

/** "2026-11" → "November 2026". */
export function monthName(month: string): string {
  const [year, number] = month.split('-').map(Number);
  return new Date(Date.UTC(year, number - 1, 1)).toLocaleDateString('en-CA', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** "2026-11-19" → "November 19, 2026". */
const dayText = (iso: string) =>
  new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-CA', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });

/** NHTSA writes some subjects in capitals: "AIR BAG INFLATOR RUPTURE". */
const sentence = (text: string) => (/[a-z]/.test(text) ? text : plainPartName(text));

/** [[2003, 2008], [2016, 2016]] → "2003–2008, 2016". */
export const yearsText = (years: CoveredModel['years']) =>
  years.map(([from, to]) => (from === to ? `${from}` : `${from}–${to}`)).join(', ');

/** A recall notice's first sentence, after its "Issue:" heading. */
export function noticeLead(summary: string): string {
  const issue = summary
    .replace(/\r/g, '')
    .replace(/^\s*Issue\s*:\s*/i, '')
    .split(/\n\s*\n|Safety Risk\s*:|Corrective Actions?\s*:|Correction\s*:/i)[0]
    .replace(/\s+/g, ' ')
    .trim();
  const end = issue.search(/[.!?](?:\s|$)/);
  return end > 0 ? issue.slice(0, end + 1) : issue;
}

function modelsHtml(models: CoveredModel[], more: number): string {
  const items = models.map((model) => {
    const label = escapeHtml(`${yearsText(model.years)} ${model.make} ${model.name}`);
    return `<li>${model.path ? `<a href="${escapeHtml(model.path)}">${label}</a>` : label}</li>`;
  });
  if (more) items.push(`<li>and ${more} more ${more === 1 ? 'model' : 'models'}</li>`);
  return items.length ? `<ul>${items.join('')}</ul>` : '';
}

function recallHtml(recall: RecallFeedItem): string {
  const lead = noticeLead(recall.summary);
  return (
    `<li><strong>${escapeHtml(plainPartName(recall.system))}</strong>, ` +
    `<time datetime="${escapeHtml(recall.date)}">${escapeHtml(dayText(recall.date))}</time>` +
    (recall.units ? `, ${recall.units.toLocaleString('en-CA')} in Canada` : '') +
    `.${lead ? ` ${escapeHtml(lead)}` : ''} (Transport Canada recall ${escapeHtml(recall.number)}` +
    `${recall.kind === 'compliance' ? ', compliance' : ''})` +
    modelsHtml(recall.models, recall.moreModels) +
    `</li>`
  );
}

/**
 * The models named first across a list, for a description: "Jeep Wrangler,
 * Toyota Tundra, Lexus GX and more", or "Acura MDX and Honda Pilot" where
 * those are all.
 */
function leadingModels(lists: Array<{ models: CoveredModel[] }>, count = 3): string {
  const names = [
    ...new Set(lists.flatMap((item) => item.models.map((m) => `${m.make} ${m.name}`))),
  ];
  const shown = names.slice(0, count);
  if (names.length > count) return `${shown.join(', ')} and more`;
  return shown.length > 1
    ? `${shown.slice(0, -1).join(', ')} and ${shown.at(-1)}`
    : (shown[0] ?? '');
}

/** /recalls and /recalls/2026-11: the latest recalls in Canada, or a month's. */
export function recallsSeo(feed: RecallFeed): PageSeo {
  const { month, recalls, months } = feed;
  const title = month
    ? `Car recalls in Canada, ${monthName(month)}`
    : 'Car recalls in Canada: the latest from Transport Canada';
  const named = leadingModels(recalls);
  const description = month
    ? `${recalls.length} ${recalls.length === 1 ? 'recall' : 'recalls'} Transport Canada issued in ${monthName(month)} for cars, SUVs, pickups and vans${named ? `: ${named}` : ''}, each with the models and years it covers.`
    : `The newest car, SUV, pickup and van recalls in Canada${recalls[0] ? `, latest ${dayText(recalls[0].date)}` : ''}${named ? `: ${named}` : ''}, each with the models and years it covers.`;

  // A month's page links the months either side, so every month is a link away.
  const at = month ? months.findIndex((m) => m.month === month) : -1;
  const around = [months[at + 1], months[at - 1]]
    .filter((m) => at >= 0 && m)
    .map((m) => `<a href="/recalls/${m.month}">${escapeHtml(monthName(m.month))}</a>`);
  const recent = months
    .slice(0, 24)
    .map(
      (m) =>
        `<li><a href="/recalls/${m.month}">${escapeHtml(monthName(m.month))}</a>: ${m.count}</li>`,
    )
    .join('');

  return {
    title,
    description,
    canonicalPath: month ? `/recalls/${month}` : '/recalls',
    ogType: 'website',
    feed: { title: 'Car recalls in Canada', path: '/recalls.xml' },
    bodyHtml:
      `<main class="seo-prerender"><h1>${escapeHtml(title)}</h1>` +
      `<p>Recalls Transport Canada has issued for the cars, SUVs, pickups and vans on CarInfo, newest first, each with the models and years it covers.` +
      `${feed.asOf ? ` Records as of ${escapeHtml(dayText(feed.asOf))}.` : ''}</p>` +
      `<ol>${recalls.map(recallHtml).join('')}</ol>` +
      (around.length ? `<p>${around.join(' · ')}</p>` : '') +
      `<h2>Recalls by month</h2><ul>${recent}</ul>` +
      `<p><a href="/investigations">Open NHTSA investigations</a> · <a href="/problems">Search by problem</a> · <a href="/">CarInfo</a></p></main>`,
  };
}

function investigationHtml(record: InvestigationFeedItem): string {
  return (
    `<li><strong>${escapeHtml(sentence(record.subject))}</strong>: ` +
    `${escapeHtml(KINDS[record.kind] ?? 'Investigation')} ${escapeHtml(record.id)}, ` +
    `opened <time datetime="${escapeHtml(record.opened)}">${escapeHtml(dayText(record.opened))}</time>` +
    (record.closed
      ? `, closed <time datetime="${escapeHtml(record.closed)}">${escapeHtml(dayText(record.closed))}</time>`
      : '') +
    (record.recall ? `, led to recall ${escapeHtml(record.recall)}` : '') +
    `. ${escapeHtml(plainPartName(record.component))}.` +
    modelsHtml(record.models, record.moreModels) +
    `</li>`
  );
}

/** /investigations: NHTSA's open defect investigations, and those closed in the last year. */
export function investigationsSeo(feed: InvestigationFeed): PageSeo {
  const title = 'Open NHTSA investigations: the possible defects being looked into';
  const named = leadingModels(feed.open);
  return {
    title,
    description: `${feed.open.length} defect investigations NHTSA has open into cars, SUVs, pickups and vans${named ? `, covering the ${named}` : ''}, and those closed in the last year with the recalls they led to.`,
    canonicalPath: '/investigations',
    ogType: 'website',
    bodyHtml:
      `<main class="seo-prerender"><h1>${escapeHtml(title)}</h1>` +
      `<p>NHTSA, the U.S. safety regulator, investigates possible defects that owners and makers report; many end in a recall in Canada too. An investigation is not a finding.` +
      `${feed.asOf ? ` Records as of ${escapeHtml(dayText(feed.asOf))}.` : ''}</p>` +
      `<h2>Open</h2><ol>${feed.open.map(investigationHtml).join('')}</ol>` +
      (feed.closed.length
        ? `<h2>Closed in the last year</h2><ol>${feed.closed.map(investigationHtml).join('')}</ol>`
        : '') +
      `<p><a href="/recalls">Latest recalls in Canada</a> · <a href="/problems">Search by problem</a> · <a href="/">CarInfo</a></p></main>`,
  };
}
