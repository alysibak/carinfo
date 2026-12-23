/** A model on the years-to-avoid index: /api/years-to-avoid. */
export interface AvoidIndexModel {
  make: string;
  name: string;
  /** Its years-to-avoid page: "/years-to-avoid/toyota/rav4". */
  page: string;
  /** Its years to avoid, worst first, each against a typical year of the model. */
  avoid: Array<{ year: number; times: number }>;
  /** Its best years, newest first. */
  best: number[];
}

/** One of the worst years on record, against its own model's other years. */
export interface WorstYear {
  make: string;
  name: string;
  page: string;
  year: number;
  complaints: number;
  times: number;
}

export interface YearsToAvoidIndex {
  models: AvoidIndexModel[];
  worst: WorstYear[];
  /** When the complaint records were built. */
  asOf?: string;
}

/** One year to avoid, with what owners complained of. */
export interface AvoidYear {
  year: number;
  /** The year's page. */
  path: string;
  complaints: number;
  /** Against a typical year of the model: 4.2 is "4×". */
  times: number;
  recalls?: number;
  /** The parts complained of most, by NHTSA's names, with their counts. */
  parts: Array<[string, number]>;
  firstOfGeneration: boolean;
  /** NHTSA's open investigations that cover the year. */
  investigations: Array<{ id: string; subject: string }>;
}

export interface VerdictYear {
  year: number;
  path: string;
  complaints?: number;
  recalls?: number;
}

/** A model's years to avoid, and its best: /api/years-to-avoid/toyota/rav4. */
export interface ModelYearsToAvoid {
  make: string;
  name: string;
  /** The model's page. */
  modelPath: string;
  page: string;
  /** A typical year's owner complaints, the middle of the years weighed. */
  typical: number;
  /** How many years were weighed. */
  weighed: number;
  avoid: AvoidYear[];
  best: VerdictYear[];
  tooNew: VerdictYear[];
  /** The first year weighed, where the model has older years the verdict leaves out. */
  since?: number;
  /** Every year with records the verdict weighed or holds too new, newest first: for the chart. */
  years: Array<VerdictYear & { standing?: 'avoid' | 'best' | 'too-new' }>;
  asOf?: string;
}
