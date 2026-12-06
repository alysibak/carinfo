import type { CanadianRecall, NhtsaInvestigation } from './car.types.js';

/** A model a recall or an investigation covers: "2003–2008 Toyota Corolla". */
export interface CoveredModel {
  make: string;
  name: string;
  /** The model years covered, as runs: [[2003, 2008]], or [[2005, 2007], [2016, 2016]]. */
  years: Array<[number, number]>;
  /** Its page: the year's where it covers one year, else the model's; absent where the site has none. */
  path?: string;
}

export interface RecallFeedItem extends CanadianRecall {
  /** The models it covers, by make and name; the first dozen. */
  models: CoveredModel[];
  /** How many more models it covers. */
  moreModels: number;
}

export interface RecallMonth {
  /** "2026-11" */
  month: string;
  count: number;
}

export interface RecallFeed {
  /** "2026-11" for a month's page; absent for the latest recalls. */
  month?: string;
  /** Newest first. */
  recalls: RecallFeedItem[];
  /** Every month with recalls on file, newest first. */
  months: RecallMonth[];
  /** The day the records were fetched from Transport Canada: "2026-12-02". */
  asOf?: string;
}

export interface InvestigationFeedItem extends NhtsaInvestigation {
  models: CoveredModel[];
  moreModels: number;
}

export interface InvestigationFeed {
  /** Still open, newest first. */
  open: InvestigationFeedItem[];
  /** Closed in the last year, the latest closed first. */
  closed: InvestigationFeedItem[];
  /** The day the records were fetched from NHTSA. */
  asOf?: string;
}

/** A ranked count on the recall report: a make, a model, a system. */
export interface ReportCount {
  label: string;
  /** Its page: a make's or a model's, where the site has one. */
  path?: string;
  recalls: number;
}

/** One of a year's biggest recalls, by vehicles affected in Canada. */
export interface ReportRecall extends CanadianRecall {
  models: CoveredModel[];
  moreModels: number;
}

/** A year of recalls in Canada and NHTSA's investigations: /api/records/report/2026. */
export interface RecallReport {
  year: number;
  /** A year still going: the counts are so far. */
  partial: boolean;
  recalls: number;
  /** Vehicles affected in Canada, summed over the year's recalls. */
  units: number;
  /**
   * The year before, to set the counts against: its recalls, the vehicles they
   * covered and the investigations NHTSA opened, over the whole year, or for a
   * year still going, to the same day ("2025-11-14").
   */
  before?: { recalls: number; units: number; opened: number; to?: string };
  /** Each month's recalls, January first, to the latest month on file. */
  byMonth: Array<{ month: string; count: number }>;
  makes: ReportCount[];
  models: ReportCount[];
  systems: ReportCount[];
  biggest: ReportRecall[];
  investigations: {
    opened: number;
    /** Closed that year, those that led to a recall among them. */
    closed: number;
    closedWithRecall: number;
    latest: Array<
      Pick<
        NhtsaInvestigation,
        'id' | 'kind' | 'opened' | 'closed' | 'component' | 'subject' | 'recall'
      > & {
        models: CoveredModel[];
        moreModels: number;
      }
    >;
  };
  /** Every year with a report, newest first. */
  years: number[];
  asOf?: string;
}
