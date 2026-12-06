/**
 * The CarInfo recall report: a year of recalls in Canada for the cars on the
 * site, from Transport Canada's records, each dated the day it was issued,
 * and NHTSA's investigations opened and closed that year. Counts, not
 * judgments: a make with more models on the road has more to recall, and a
 * recall says nothing of how many of the vehicles were ever affected.
 */
import { allCanadianRecalls, allInvestigations, recordDates } from './safety-records.service.js';
import { coveredModels, siteModelOf } from './record-feeds.service.js';
import { makePath } from '../shared/make-path.js';
import type { RecallReport, ReportCount } from '../types/records.types.js';

export type { RecallReport, ReportCount };

const TOP_MAKES = 12;
const TOP_MODELS = 15;
const TOP_SYSTEMS = 10;
const BIGGEST = 8;
const LATEST_INVESTIGATIONS = 5;

/** "toyota|land cruiser" → Toyota, Land Cruiser: where the site has no page for the line. */
const titleCase = (text: string) => text.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());

/** "toyota|corolla|2005" → "toyota|corolla". */
const lineOf = (key: string) => key.slice(0, key.lastIndexOf('|'));

function ranked(counts: Map<string, ReportCount>, top: number): ReportCount[] {
  return [...counts.values()]
    .sort((a, b) => b.recalls - a.recalls || a.label.localeCompare(b.label))
    .slice(0, top);
}

/** A year with fewer recalls on file than this has too few to report on. */
const MIN_RECALLS = 20;

/** Every year with enough recalls on file for a report, newest first. */
export function recallReportYears(): number[] {
  const counts = new Map<number, number>();
  for (const recall of allCanadianRecalls()) {
    const year = Number(recall.date.slice(0, 4));
    if (Number.isInteger(year)) counts.set(year, (counts.get(year) ?? 0) + 1);
  }
  return [...counts]
    .filter(([, count]) => count >= MIN_RECALLS)
    .map(([year]) => year)
    .sort((a, b) => b - a);
}

let cache: { source: unknown; byYear: Map<number, RecallReport | null> } | null = null;

/** A year's report; null for a year with no recalls on file. */
export function recallReport(year: number, today = new Date()): RecallReport | null {
  const all = allCanadianRecalls();
  if (cache?.source !== all) cache = { source: all, byYear: new Map() };
  if (cache.byYear.has(year)) return cache.byYear.get(year)!;

  const recalls = all.filter((recall) => recall.date.startsWith(`${year}-`));
  if (recalls.length < MIN_RECALLS) {
    cache.byYear.set(year, null);
    return null;
  }

  const latest = recalls.reduce((last, recall) => (recall.date > last ? recall.date : last), '');
  const partial = year >= today.getFullYear();
  const months = partial ? Number(latest.slice(5, 7)) : 12;
  // The year before: whole, or to the same day for a year still going.
  const to = partial ? `${year - 1}${latest.slice(4)}` : undefined;
  const earlier = all.filter(
    (recall) => recall.date.startsWith(`${year - 1}-`) && (!to || recall.date <= to),
  );
  const byMonth = Array.from({ length: months }, (_, i) => {
    const month = `${year}-${String(i + 1).padStart(2, '0')}`;
    return { month, count: recalls.filter((recall) => recall.date.startsWith(month)).length };
  });

  // Keyed by the records' own names ("bmw", "bmw|x5"), named as the site names them.
  const makes = new Map<string, ReportCount>();
  const models = new Map<string, ReportCount>();
  const systems = new Map<string, ReportCount>();
  let units = 0;
  for (const recall of recalls) {
    units += recall.units ?? 0;
    const lines = new Set(recall.lines.map(lineOf));
    const recallMakes = new Set<string>();
    for (const line of lines) {
      const model = siteModelOf(line);
      const [make, name = ''] = line.split('|');
      recallMakes.add(make);
      const maker = makes.get(make) ?? { label: titleCase(make), recalls: 0 };
      if (model) Object.assign(maker, { label: model.make, path: makePath(model.make) });
      makes.set(make, maker);
      const entry = models.get(line) ?? {
        label: model ? `${model.make} ${model.name}` : titleCase(`${make} ${name}`),
        ...(model ? { path: model.modelPath } : {}),
        recalls: 0,
      };
      entry.recalls += 1;
      models.set(line, entry);
    }
    for (const make of recallMakes) makes.get(make)!.recalls += 1;
    const system = systems.get(recall.system) ?? { label: recall.system, recalls: 0 };
    system.recalls += 1;
    systems.set(recall.system, system);
  }

  const investigations = allInvestigations();
  const opened = investigations.filter((record) => record.opened.startsWith(`${year}-`));
  const closed = investigations.filter((record) => record.closed?.startsWith(`${year}-`));

  const report: RecallReport = {
    year,
    partial,
    recalls: recalls.length,
    units,
    ...(earlier.length
      ? {
          before: {
            recalls: earlier.length,
            units: earlier.reduce((sum, recall) => sum + (recall.units ?? 0), 0),
            opened: investigations.filter(
              (record) => record.opened.startsWith(`${year - 1}-`) && (!to || record.opened <= to),
            ).length,
            ...(to ? { to } : {}),
          },
        }
      : {}),
    byMonth,
    makes: ranked(makes, TOP_MAKES),
    models: ranked(models, TOP_MODELS),
    systems: ranked(systems, TOP_SYSTEMS),
    biggest: [...recalls]
      .sort((a, b) => (b.units ?? 0) - (a.units ?? 0) || b.date.localeCompare(a.date))
      .slice(0, BIGGEST)
      .map(({ lines, ...recall }) => ({ ...recall, ...coveredModels(lines, 4) })),
    investigations: {
      opened: opened.length,
      closed: closed.length,
      closedWithRecall: closed.filter((record) => record.recall).length,
      latest: [...opened]
        .sort((a, b) => b.opened.localeCompare(a.opened) || b.id.localeCompare(a.id))
        .slice(0, LATEST_INVESTIGATIONS)
        .map(({ id, kind, opened: day, closed: shut, component, subject, recall, lines }) => ({
          id,
          kind,
          opened: day,
          ...(shut ? { closed: shut } : {}),
          component,
          subject,
          ...(recall ? { recall } : {}),
          ...coveredModels(lines, 3),
        })),
    },
    years: recallReportYears(),
    ...(recordDates().recalls ? { asOf: recordDates().recalls } : {}),
  };
  cache.byYear.set(year, report);
  return report;
}
