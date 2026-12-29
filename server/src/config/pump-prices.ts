/**
 * Statistics Canada's monthly average retail pump prices, self-serve, in
 * dollars per litre: each city's average over 2025-12 to 2026-11, and
 * 2026-11 alone. Table 18-10-0001-01, under the Statistics Canada Open
 * Licence. Written by scripts/build-pump-prices.ts; do not edit by hand.
 */
export const PUMP_PRICES = {
  table: '18-10-0001-01',
  url: 'https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1810000101',
  from: '2025-12',
  through: '2026-11',
  cities: {
    'Calgary, Alberta': {
      latest: {
        regular: 1.276,
        premium: 1.539,
        diesel: 2.137,
      },
      regular: 1.5,
      premium: 1.76,
      diesel: 1.879,
    },
    Canada: {
      latest: {
        regular: 1.55,
      },
      regular: 1.637,
    },
    'Charlottetown and Summerside, Prince Edward Island': {
      latest: {
        regular: 1.678,
        premium: 1.867,
        diesel: 2.395,
      },
      regular: 1.772,
      premium: 1.894,
      diesel: 2.225,
    },
    'Edmonton, Alberta': {
      latest: {
        regular: 1.26,
        premium: 1.534,
        diesel: 2.175,
      },
      regular: 1.464,
      premium: 1.726,
      diesel: 1.858,
    },
    'Halifax, Nova Scotia': {
      latest: {
        regular: 1.634,
        premium: 1.813,
        diesel: 2.434,
      },
      regular: 1.679,
      premium: 1.809,
      diesel: 2.164,
    },
    'Montréal, Quebec': {
      latest: {
        regular: 1.688,
        premium: 1.958,
        diesel: 2.71,
      },
      regular: 1.766,
      premium: 2.032,
      diesel: 2.365,
    },
    'Ottawa-Gatineau, Ontario part, Ontario/Quebec': {
      latest: {
        regular: 1.498,
        premium: 1.803,
        diesel: 2.36,
      },
      regular: 1.59,
      premium: 1.893,
      diesel: 2.044,
    },
    'Québec, Quebec': {
      latest: {
        regular: 1.701,
        premium: 1.968,
        diesel: 2.745,
      },
      regular: 1.731,
      premium: 1.995,
      diesel: 2.352,
    },
    'Regina, Saskatchewan': {
      latest: {
        regular: 1.396,
        premium: 1.655,
        diesel: 2.328,
      },
      regular: 1.567,
      premium: 1.829,
      diesel: 1.914,
    },
    'Saint John, New Brunswick': {
      latest: {
        regular: 1.638,
        premium: 1.961,
        diesel: 2.476,
      },
      regular: 1.671,
      premium: 1.853,
      diesel: 2.192,
    },
    'Saskatoon, Saskatchewan': {
      latest: {
        regular: 1.444,
        premium: 1.709,
        diesel: 2.345,
      },
      regular: 1.549,
      premium: 1.811,
      diesel: 1.933,
    },
    "St. John's, Newfoundland and Labrador": {
      latest: {
        regular: 1.773,
        premium: 1.834,
        diesel: 2.494,
      },
      regular: 1.811,
      premium: 1.87,
      diesel: 2.222,
    },
    'Thunder Bay, Ontario': {
      latest: {
        regular: 1.568,
        premium: 1.875,
      },
      regular: 1.602,
      premium: 1.905,
    },
    'Toronto, Ontario': {
      latest: {
        regular: 1.559,
        premium: 1.874,
        diesel: 2.31,
      },
      regular: 1.615,
      premium: 1.924,
      diesel: 2.008,
    },
    'Vancouver, British Columbia': {
      latest: {
        regular: 1.851,
        premium: 2.113,
        diesel: 2.623,
      },
      regular: 1.928,
      premium: 2.188,
      diesel: 2.322,
    },
    'Victoria, British Columbia': {
      latest: {
        regular: 1.874,
        premium: 2.143,
        diesel: 2.587,
      },
      regular: 1.89,
      premium: 2.152,
      diesel: 2.262,
    },
    'Whitehorse, Yukon': {
      latest: {
        regular: 1.853,
        premium: 1.99,
        diesel: 2.575,
      },
      regular: 1.828,
      premium: 1.964,
      diesel: 2.12,
    },
    'Winnipeg, Manitoba': {
      latest: {
        regular: 1.407,
        premium: 1.67,
        diesel: 2.39,
      },
      regular: 1.535,
      premium: 1.801,
      diesel: 1.965,
    },
    'Yellowknife, Northwest Territories': {
      latest: {
        regular: 1.73,
        premium: 1.98,
        diesel: 2.336,
      },
      regular: 1.68,
      premium: 1.92,
      diesel: 1.937,
    },
  },
} as const;

export type PumpPriceCity = keyof typeof PUMP_PRICES.cities;
