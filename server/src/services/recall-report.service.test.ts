import { describe, expect, it } from 'vitest';
import { recallReport, recallReportYears } from './recall-report.service.js';
import { allCanadianRecalls, allInvestigations } from './safety-records.service.js';

describe('the recall report', () => {
  it('reports every year with enough recalls on file, newest first', () => {
    const years = recallReportYears();
    expect(years.length).toBeGreaterThan(10);
    expect(years).toEqual([...years].sort((a, b) => b - a));
  });

  it('counts a full year’s recalls, month by month, and the vehicles they cover', () => {
    const year = recallReportYears()[1];
    const report = recallReport(year, new Date(`${year + 1}-06-01`))!;
    const recalls = allCanadianRecalls().filter((recall) => recall.date.startsWith(`${year}-`));
    expect(report.partial).toBe(false);
    expect(report.recalls).toBe(recalls.length);
    expect(report.units).toBe(recalls.reduce((sum, recall) => sum + (recall.units ?? 0), 0));
    expect(report.byMonth).toHaveLength(12);
    expect(report.byMonth.reduce((sum, month) => sum + month.count, 0)).toBe(recalls.length);
  });

  it('ranks makes, models and systems by recalls, most first', () => {
    const report = recallReport(recallReportYears()[1])!;
    for (const list of [report.makes, report.models, report.systems]) {
      expect(list.length).toBeGreaterThan(0);
      const counts = list.map((row) => row.recalls);
      expect(counts).toEqual([...counts].sort((a, b) => b - a));
      expect(counts[0]).toBeLessThanOrEqual(report.recalls);
    }
    expect(report.makes.length).toBeLessThanOrEqual(12);
    expect(report.models.length).toBeLessThanOrEqual(15);
    // A model the site has a page for links to it.
    expect(report.models.some((row) => row.path?.startsWith('/models/'))).toBe(true);
  });

  it('lists the biggest recalls by vehicles affected, with the models they cover', () => {
    const report = recallReport(recallReportYears()[1])!;
    const units = report.biggest.map((recall) => recall.units ?? 0);
    expect(units).toEqual([...units].sort((a, b) => b - a));
    expect(report.biggest[0].models.length).toBeGreaterThan(0);
    expect(report.biggest[0].models.length).toBeLessThanOrEqual(4);
  });

  it('counts a year still going as so far, to its latest month', () => {
    const [year] = recallReportYears();
    const report = recallReport(year, new Date(`${year}-12-31`))!;
    expect(report.partial).toBe(true);
    expect(report.byMonth.length).toBeLessThanOrEqual(12);
    expect(report.byMonth.at(-1)!.count).toBeGreaterThan(0);
  });

  it('sets a full year against the whole year before', () => {
    const year = recallReportYears()[1];
    const report = recallReport(year, new Date(`${year + 1}-06-01`))!;
    const before = allCanadianRecalls().filter((recall) => recall.date.startsWith(`${year - 1}-`));
    expect(report.before).toEqual({
      recalls: before.length,
      units: before.reduce((sum, recall) => sum + (recall.units ?? 0), 0),
      opened: allInvestigations().filter((record) => record.opened.startsWith(`${year - 1}-`))
        .length,
    });
  });

  it('sets a year still going against the year before to the same day', () => {
    const [year] = recallReportYears();
    const report = recallReport(year, new Date(`${year}-12-31`))!;
    const latest = allCanadianRecalls()
      .filter((recall) => recall.date.startsWith(`${year}-`))
      .reduce((last, recall) => (recall.date > last ? recall.date : last), '');
    expect(report.before!.to).toBe(`${year - 1}${latest.slice(4)}`);
    const before = allCanadianRecalls().filter(
      (recall) => recall.date.startsWith(`${year - 1}-`) && recall.date <= report.before!.to!,
    );
    expect(report.before!.recalls).toBe(before.length);
  });

  it('counts the investigations NHTSA opened and closed that year', () => {
    const report = recallReport(recallReportYears()[1])!;
    expect(report.investigations.opened).toBeGreaterThanOrEqual(
      report.investigations.latest.length,
    );
    expect(report.investigations.closedWithRecall).toBeLessThanOrEqual(
      report.investigations.closed,
    );
    const days = report.investigations.latest.map((record) => record.opened);
    expect(days).toEqual([...days].sort().reverse());
    expect(days.every((day) => day.startsWith(`${report.year}-`))).toBe(true);
  });

  it('names a make once, as the site names it, with its page', () => {
    const report = recallReport(recallReportYears()[1])!;
    const labels = report.makes.map((row) => row.label.toLowerCase());
    expect(new Set(labels).size).toBe(labels.length);
    expect(report.makes.some((row) => row.path?.startsWith('/makes/'))).toBe(true);
  });

  it('has no report for a year with too few recalls on file', () => {
    expect(recallReport(1890)).toBeNull();
  });
});
