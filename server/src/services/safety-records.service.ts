import { readFileSync } from 'fs';
import type {
  BulletinSummary,
  CanadianRecall,
  ComplaintSummary,
  NhtsaInvestigation,
  ServiceBulletin,
} from '../types/car.types.js';
import { resolveDataFile } from '../utils/data-paths.js';

/**
 * Transport Canada's recalls, NHTSA's owner complaints, its defect
 * investigations and the makers' service bulletins it files, by model line
 * and model year (scripts/build-safety-records.ts). Loaded on first use: most
 * requests never ask.
 */

interface RecallFile {
  builtAt?: string;
  recalls: Record<string, Omit<CanadianRecall, 'number'>>;
  byLine: Record<string, string[]>;
}

interface ComplaintFile {
  builtAt?: string;
  byLine: Record<string, ComplaintSummary>;
}

interface InvestigationFile {
  builtAt?: string;
  investigations: Record<string, Omit<NhtsaInvestigation, 'id'>>;
  byLine: Record<string, string[]>;
}

interface BulletinFile {
  builtAt?: string;
  /** The newest bulletin's date: how far NHTSA's file runs. */
  newest?: string;
  bulletins: Record<string, Omit<ServiceBulletin, 'id'>>;
  byLine: Record<string, { total: number; parts: Array<[string, number]>; ids: string[] }>;
}

/** scripts/build-french-notices.ts: every recall's notice in French, the cars' and the others'. */
interface FrenchNoticeFile {
  builtAt?: string;
  notices: Record<string, string>;
}

let recallFile: RecallFile | null | undefined;
let frenchNoticeFile: FrenchNoticeFile | null | undefined;
let bulletinFile: BulletinFile | null | undefined;
let investigationFile: InvestigationFile | null | undefined;
let complaintFile: ComplaintFile | null | undefined;
/** Model lines with any matched record: only these can be said to have none in a year. */
let recallLines = new Set<string>();
let complaintLines = new Set<string>();

function load<T>(name: string): T | null {
  const path = resolveDataFile(name);
  return path ? (JSON.parse(readFileSync(path, 'utf8')) as T) : null;
}

const lineOf = (key: string) => key.slice(0, key.lastIndexOf('|'));

function recalls(): RecallFile | null {
  if (recallFile === undefined) {
    recallFile = load<RecallFile>('recalls-canada.json');
    recallLines = new Set(Object.keys(recallFile?.byLine ?? {}).map(lineOf));
  }
  return recallFile;
}

function complaints(): ComplaintFile | null {
  if (complaintFile === undefined) {
    complaintFile = load<ComplaintFile>('complaints.json');
    complaintLines = new Set(Object.keys(complaintFile?.byLine ?? {}).map(lineOf));
  }
  return complaintFile;
}

/**
 * Transport Canada's recalls for a model line ("honda|civic") and year, newest
 * first; undefined where none of its records match the line.
 */
export function canadianRecallsFor(line: string, year: number): CanadianRecall[] | undefined {
  const file = recalls();
  if (!file || !recallLines.has(line)) return undefined;
  return (file.byLine[`${line}|${year}`] ?? []).map((number) => ({
    number,
    ...file.recalls[number],
  }));
}

/**
 * The recalls as a page in that language wants them: in French, each with
 * Transport Canada's own French beside its English. The English stays, for
 * what the site reads in it: which versions a recall covers
 * (shared/recall-scope.ts) and whether to park outside (shared/recall-warning.ts).
 */
export function noticesIn<R extends { number: string }>(lang: unknown, list: R[]): R[] {
  if (lang !== 'fr') return list;
  if (frenchNoticeFile === undefined) {
    frenchNoticeFile = load<FrenchNoticeFile>('recalls-canada-fr.json');
  }
  const notices = frenchNoticeFile?.notices ?? {};
  return list.map((recall) => {
    const french = notices[recall.number];
    return french ? { ...recall, french } : recall;
  });
}

/** NHTSA owner complaints for a model line and year; undefined where unmatched. */
export function complaintsFor(line: string, year: number): ComplaintSummary | undefined {
  const file = complaints();
  if (!file || !complaintLines.has(line)) return undefined;
  return (
    file.byLine[`${line}|${year}`] ?? {
      complaints: 0,
      crashes: 0,
      fires: 0,
      injuries: 0,
      deaths: 0,
      parts: [],
    }
  );
}

function investigationRecords(): InvestigationFile | null {
  if (investigationFile === undefined) {
    investigationFile = load<InvestigationFile>('investigations.json');
  }
  return investigationFile;
}

/**
 * Audit queries into a dealer, a rental fleet or a maker's paperwork rather
 * than the car: "Hertz/Vehicles Rented with Open Recalls" covers every 2018–22
 * Altima, "Healey Brothers Ford / Open Recall Sale" an Escape, and neither
 * says anything about the car. Those on a defect ("Hyundai and Kia ABS Module
 * Fires") are kept.
 */
const NOT_ABOUT_THE_CAR =
  /\/|\brent(?:al|ed)?\b|zipcar|\bsale\b|dealer|recall completion|reporting|standing general order|safety act|execution of|school bus/i;

export function isAboutTheCar(record: Pick<NhtsaInvestigation, 'kind' | 'subject'>): boolean {
  return record.kind !== 'AQ' || !NOT_ABOUT_THE_CAR.test(record.subject);
}

export { stillOpen } from '../shared/investigation-status.js';

/** NHTSA's investigations covering a model line and year, newest first; none where none are on file. */
export function investigationsFor(line: string, year: number): NhtsaInvestigation[] {
  const file = investigationRecords();
  return (file?.byLine[`${line}|${year}`] ?? [])
    .map((id) => ({ id, ...file!.investigations[id] }))
    .filter(isAboutTheCar);
}

/** The line-years each record covers, from a file's byLine: "2026556" → ["toyota|corolla|2005", …]. */
function linesByRecord(byLine: Record<string, string[]>): Map<string, string[]> {
  const lines = new Map<string, string[]>();
  for (const [key, ids] of Object.entries(byLine)) {
    for (const id of ids) {
      const list = lines.get(id);
      if (list) list.push(key);
      else lines.set(id, [key]);
    }
  }
  return lines;
}

let recallList: Array<CanadianRecall & { lines: string[] }> | undefined;

/**
 * Every Transport Canada recall on file, newest first, with the model
 * line-years it covers ("toyota|corolla|2005"): the latest recalls page.
 */
export function allCanadianRecalls(): Array<CanadianRecall & { lines: string[] }> {
  if (recallList) return recallList;
  const file = recalls();
  const lines = linesByRecord(file?.byLine ?? {});
  recallList = Object.entries(file?.recalls ?? {})
    .map(([number, recall]) => ({ number, ...recall, lines: lines.get(number) ?? [] }))
    .sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number));
  return recallList;
}

let investigationList: Array<NhtsaInvestigation & { lines: string[] }> | undefined;

/**
 * NHTSA's investigations on file that are about the cars (not a dealer's or
 * a rental fleet's paperwork), newest first, with the line-years each covers.
 */
export function allInvestigations(): Array<NhtsaInvestigation & { lines: string[] }> {
  if (investigationList) return investigationList;
  const file = investigationRecords();
  const lines = linesByRecord(file?.byLine ?? {});
  investigationList = Object.entries(file?.investigations ?? {})
    .map(([id, record]) => ({ id, ...record, lines: lines.get(id) ?? [] }))
    .filter((record) => record.lines.length > 0 && isAboutTheCar(record))
    .sort((a, b) => b.opened.localeCompare(a.opened) || b.id.localeCompare(a.id));
  return investigationList;
}

function bulletinRecords(): BulletinFile | null {
  if (bulletinFile === undefined) bulletinFile = load<BulletinFile>('bulletins.json');
  return bulletinFile;
}

/**
 * The makers' service bulletins for a model line and year, where any are on
 * file. NHTSA's file is not complete, so none on file says nothing: absent.
 */
export function bulletinsFor(line: string, year: number): BulletinSummary | undefined {
  const file = bulletinRecords();
  const entry = file?.byLine[`${line}|${year}`];
  if (!file || !entry?.total) return undefined;
  return {
    total: entry.total,
    parts: entry.parts,
    shown: entry.ids
      .filter((id) => file.bulletins[id])
      .map((id) => ({ id, ...file.bulletins[id] })),
  };
}

/** How far NHTSA's bulletin file runs: its newest bulletin's date. */
export function bulletinsNewest(): string | undefined {
  return bulletinRecords()?.newest;
}

/**
 * Where a year stands among its model's years on file by owner complaints:
 * the 2018 CR-V has the most of its 30 years. Only for a year with complaints,
 * of a model with three years or more; a model's years are compared with each
 * other, not with other models, and the counts are not adjusted for sales.
 */
export function complaintRankFor(
  line: string,
  year: number,
  years: number[],
): { position: number; of: number } | undefined {
  const own = complaintsFor(line, year)?.complaints ?? 0;
  if (!own || years.length < 3) return undefined;
  const more = years.filter((y) => (complaintsFor(line, y)?.complaints ?? 0) > own).length;
  return { position: more + 1, of: years.length };
}

/**
 * The day each file was built from the government's records, which the
 * Public data workflow fetches the same day: "2026-10-20".
 */
export function recordDates(): {
  recalls?: string;
  complaints?: string;
  investigations?: string;
  bulletins?: string;
} {
  const day = (iso?: string) => iso?.slice(0, 10);
  const recallDay = day(recalls()?.builtAt);
  const complaintDay = day(complaints()?.builtAt);
  const investigationDay = day(investigationRecords()?.builtAt);
  const bulletinDay = day(bulletinRecords()?.builtAt);
  return {
    ...(recallDay ? { recalls: recallDay } : {}),
    ...(complaintDay ? { complaints: complaintDay } : {}),
    ...(investigationDay ? { investigations: investigationDay } : {}),
    ...(bulletinDay ? { bulletins: bulletinDay } : {}),
  };
}
