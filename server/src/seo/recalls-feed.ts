import type { RecallFeedItem } from '../types/records.types.js';
import { plainPartName } from '../shared/part-names.js';
import { yearRunsText } from '../shared/year-runs.js';
import { escapeHtml } from './html.js';
import { noticeLead } from './records-seo.js';

/** "2026-11-19" → "Thu, 19 Nov 2026 12:00:00 GMT", as RSS writes dates. */
const rssDate = (day: string) => new Date(`${day.slice(0, 10)}T12:00:00Z`).toUTCString();

/** "2022–2024 Acura MDX, 2021–2025 Acura TLX and 2 more models". */
function modelsLine(recall: RecallFeedItem): string {
  const names = recall.models.map((m) => `${yearRunsText(m.years)} ${m.make} ${m.name}`);
  const more = recall.moreModels;
  if (more) return `${names.join(', ')} and ${more} more ${more === 1 ? 'model' : 'models'}`;
  return names.length > 1
    ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
    : (names[0] ?? '');
}

/**
 * The latest recalls in Canada as an RSS feed (/recalls.xml): a reader, a
 * newsroom or a mechanic follows them without an account. Each item links to
 * the recall on its month's page.
 */
export function recallsRss(recalls: RecallFeedItem[], origin: string, asOf?: string): string {
  const items = recalls
    .map((recall) => {
      const models = modelsLine(recall);
      const title = `${plainPartName(recall.system)}${models ? `: ${models}` : ''}`;
      const link = `${origin}/recalls/${recall.date.slice(0, 7)}#recall-${recall.number}`;
      const description = [
        noticeLead(recall.summary),
        recall.units ? `${recall.units.toLocaleString('en-CA')} vehicles in Canada.` : '',
        `Transport Canada recall ${recall.number}${recall.kind === 'compliance' ? ' (compliance)' : ''}.`,
      ]
        .filter(Boolean)
        .join(' ');
      return (
        `<item><title>${escapeHtml(title)}</title><link>${escapeHtml(link)}</link>` +
        `<guid isPermaLink="false">transport-canada-recall-${escapeHtml(recall.number)}</guid>` +
        `<pubDate>${rssDate(recall.date)}</pubDate>` +
        `<description>${escapeHtml(description)}</description></item>`
      );
    })
    .join('\n');
  const built = asOf ?? recalls[0]?.date;
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>` +
    `<title>Car recalls in Canada | CarInfo</title>` +
    `<link>${escapeHtml(`${origin}/recalls`)}</link>` +
    `<atom:link href="${escapeHtml(`${origin}/recalls.xml`)}" rel="self" type="application/rss+xml" />` +
    `<description>New recalls Transport Canada issues for cars, SUVs, pickups and vans, with the models and years each covers.</description>` +
    `<language>en-ca</language>` +
    (built ? `<lastBuildDate>${rssDate(built)}</lastBuildDate>` : '') +
    `\n${items}\n</channel></rss>\n`
  );
}
