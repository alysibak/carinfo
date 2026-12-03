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
