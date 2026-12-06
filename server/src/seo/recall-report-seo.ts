import type { PageSeo } from './vehicle-seo.js';
import type { RecallReport } from '../types/records.types.js';
import { escapeHtml } from './html.js';
import { plainPartName } from '../shared/part-names.js';

const fmt = (n: number) => n.toLocaleString('en-CA');

/** 3184190 → "3.2 million"; 74201 → "74,201". */
export function vehiclesWords(units: number): string {
  return units >= 1_000_000
    ? `${(Math.round(units / 100_000) / 10).toLocaleString('en-CA')} million`
    : fmt(units);
}

/** /recall-report/2025: a year of recalls in Canada and NHTSA's investigations. */
export function recallReportSeo(report: RecallReport): PageSeo {
  const { year } = report;
  const soFar = report.partial ? ' so far' : '';
  const [make] = report.makes;
  const [model] = report.models;
  const title = `Recall report ${year}: car recalls in Canada`;
  const description =
    `${fmt(report.recalls)} recalls in Canada in ${year}${soFar} for the cars on CarInfo, covering ` +
    `${vehiclesWords(report.units)} vehicles.` +
    (make ? ` The most recalled make: ${make.label} (${fmt(make.recalls)}).` : '') +
    (model ? ` Model: the ${model.label} (${fmt(model.recalls)}).` : '') +
    ` NHTSA opened ${fmt(report.investigations.opened)} investigations.`;

  const counted = (rows: RecallReport['makes'], label = (text: string) => escapeHtml(text)) =>
    rows
      .map(
        (row) =>
          `<li>${row.path ? `<a href="${escapeHtml(row.path)}">${label(row.label)}</a>` : label(row.label)}: ${fmt(row.recalls)}</li>`,
      )
      .join('');
  const biggest = report.biggest
    .map((recall) => {
      const models = recall.models.map((model) => `${model.make} ${model.name}`).join(', ');
      return (
        `<li><a href="/recalls/${recall.date.slice(0, 7)}#recall-${escapeHtml(recall.number)}">Recall ${escapeHtml(recall.number)}</a>: ` +
        `${escapeHtml(plainPartName(recall.system))}, ${fmt(recall.units ?? 0)} vehicles in Canada` +
        (models
          ? `: ${escapeHtml(models)}${recall.moreModels ? ` and ${recall.moreModels} more` : ''}`
          : '') +
        `</li>`
      );
    })
    .join('');
  const before = report.before
    ? `<p>${report.before.to ? `By the same day in ${year - 1}` : `In ${year - 1}`}: ` +
      `${fmt(report.before.recalls)} recalls, covering ${vehiclesWords(report.before.units)} vehicles.</p>`
    : '';
  const others = report.years
    .filter((other) => other !== year)
    .slice(0, 12)
    .map((other) => `<a href="/recall-report/${other}">${other}</a>`)
    .join(', ');

  return {
    title,
    description,
    canonicalPath: `/recall-report/${year}`,
    ogType: 'article',
    bodyHtml:
      `<main class="seo-prerender"><h1>Recall report ${year}</h1>` +
      `<p>${escapeHtml(description)}</p>` +
      before +
      `<h2>Most recalled makes</h2><ol>${counted(report.makes)}</ol>` +
      `<h2>Most recalled models</h2><ol>${counted(report.models)}</ol>` +
      `<h2>What was recalled</h2><ol>${counted(report.systems, (text) => escapeHtml(plainPartName(text)))}</ol>` +
      `<h2>The biggest recalls</h2><ol>${biggest}</ol>` +
      `<p>NHTSA closed ${fmt(report.investigations.closed)} investigations in ${year}, ${fmt(report.investigations.closedWithRecall)} with a recall.</p>` +
      `<p>Counts, not judgments: a make with more models on the road has more to recall. From Transport Canada’s recall records and NHTSA’s investigations.</p>` +
      (others ? `<p>Other years: ${others}</p>` : '') +
      `<p><a href="/recalls">Latest recalls</a> · <a href="/methodology#reading-the-records">How this is worked out</a></p></main>`,
  };
}
