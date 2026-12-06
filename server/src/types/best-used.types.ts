/** One year of a model on a budget list. */
export interface BestUsedYear {
  year: number;
  /** The year's page. */
  path: string;
  /** The least the year's versions of the body are estimated to be worth, CAD. */
  from: number;
  /** One of the model's best years, or one with no more complaints than its typical year. */
  standing: 'best' | 'fewer';
  complaints: number;
}

/** A model on a budget list: its better years that fit, newest first. */
export interface BestUsedModel {
  make: string;
  name: string;
  modelPath: string;
  /** The model's years to avoid, and why. */
  avoidPage: string;
  years: BestUsedYear[];
  /** The newest of them, in more detail. */
  lead: BestUsedYear & {
    bodyStyle: string;
    /** NHTSA's overall crash rating, best of its versions. */
    stars?: number;
    /** Combined fuel use, L/100 km, the thriftiest of its versions. */
    lPer100km?: number;
    /** Range on a charge, km, for an electric car. */
    rangeKm?: number;
    recalls?: number;
  };
}

/** /api/best-used/suvs-under-15000. */
export interface BestUsedList {
  /** "suvs", as in the address. */
  body: string;
  budget: number;
  models: BestUsedModel[];
  /** Models that fit, before the list's limit. */
  total: number;
  asOf?: string;
}

/** /api/best-used: every list, with how many models each holds. */
export interface BestUsedIndex {
  bodies: string[];
  budgets: number[];
  counts: Record<string, number>;
}
