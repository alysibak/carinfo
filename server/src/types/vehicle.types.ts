import type { VehicleKindSlug } from '../shared/vehicle-kinds.js';

/**
 * Motorcycles, motorhomes, trailers and the other kinds past the cars EPA
 * rates (shared/vehicle-kinds.ts): Transport Canada's recalls for each make,
 * model and model year, and NHTSA's owner complaints where its names match.
 * scripts/build-vehicles.ts writes data/vehicles.json in this shape.
 */

export interface VehicleRecallRecord {
  /** When Transport Canada recorded it: "2018-09-04". */
  date: string;
  /** "Brakes", "Electrical", as Transport Canada files it. */
  system: string;
  kind: 'safety' | 'compliance';
  /** How many are affected in Canada, as Transport Canada records it. */
  units?: number;
  /** The maker's own number for it, where Transport Canada gives one: "0167". */
  maker?: string;
  /** "Issue: … Safety risk: … Corrective actions: …", in Transport Canada's words. */
  summary: string;
}

export interface VehicleComplaintYear {
  complaints: number;
  crashes: number;
  fires: number;
  injuries: number;
  deaths: number;
  /** The parts complained of most, by NHTSA's names, with their counts. */
  parts: Array<[string, number]>;
}

export interface VehicleModelRecord {
  /** "Street Glide (FLHX)". */
  name: string;
  /** "street-glide". */
  slug: string;
  /** The maker's codes and other names it is filed under: "FLHX", "FLHXS". */
  aka?: string[];
  /** Its recalls, newest first, each with the model years it takes in, and a tire's sizes. */
  recalls: Array<{ number: string; years: number[]; sizes?: string[] }>;
  /** NHTSA's owner complaints by model year, where its names for the model match. */
  complaints?: Record<string, VehicleComplaintYear>;
  /** The names NHTSA files those complaints under: "FLHX", "STREET GLIDE". */
  filedAs?: string[];
  /** The model years EPA certified it for, where it is on file from EPA's records alone. */
  years?: [number, number];
}

export interface VehicleMakeRecord {
  /** "Harley-Davidson". */
  name: string;
  /** "harley-davidson". */
  slug: string;
  models: VehicleModelRecord[];
}

export interface VehiclesFile {
  source: string;
  complaintsSource: string;
  builtAt: string;
  /** The newest recall's date: how far Transport Canada's file runs. */
  newest?: string;
  recalls: Record<string, VehicleRecallRecord>;
  kinds: Partial<Record<VehicleKindSlug, VehicleMakeRecord[]>>;
}

/** A photo on Wikimedia Commons, with whose it is and its licence. */
export interface VehiclePhoto {
  /** About 500 px wide, on Wikimedia's servers. */
  src: string;
  /** The file's page on Commons. */
  page: string;
  artist: string;
  license: string;
  licenseUrl?: string;
}

/** What a model is, from its Wikipedia article (scripts/build-vehicle-info.ts). */
export interface VehicleModelInfo {
  /** The article: "Honda Gold Wing", which may be the model's family. */
  title: string;
  url: string;
  /** Its first sentences. */
  extract?: string;
  /** Its infobox's facts: [["Engine", "1833 cc flat-six"], …]. */
  facts: Array<[string, string]>;
  photo?: VehiclePhoto;
}

/** NHTSA's grades for a tire line (UTQGS). */
export interface VehicleTireGrades {
  /** The line as NHTSA names it. */
  line: string;
  /** The lowest and highest treadwear grades across its sizes. */
  treadwear: [number, number];
  /** The traction grades it has: "AA", "A", "B", "C". */
  traction: string[];
  /** The temperature grades it has: "A", "B", "C". */
  temperature: string[];
  /** How many of its sizes NHTSA lists. */
  sizes: number;
}

/** What EPA's certification records say of a model's engine: its size, and the years certified. */
export interface VehicleEngineFacts {
  /** Displacement, cubic centimetres: the smallest and largest certified for the model. */
  cc: [number, number];
  /** The model years EPA certified it for. */
  years?: [number, number];
  /** "ATV", "Snowmobile", "Class III"…, where EPA's file says. */
  type?: string;
  cylinders?: number;
  /** "4-Stroke", "2-Stroke". */
  cycle?: string;
  /** "Fuel injection", "Carburetor". */
  fuelSystem?: string;
  /** Rated power, kilowatts, where EPA tested this model itself. */
  powerKw?: number;
  /** "6-speed manual", where EPA tested this model itself. */
  gearbox?: string;
  /** The certificates behind it. */
  certificates: number;
}

/** A make's maker, from its Wikipedia article: what it is, when and where it began, its website. */
export interface VehicleMakeInfo {
  title: string;
  url: string;
  extract?: string;
  /** [label, text]: "Founded", "Headquarters", "Parent company"… */
  facts: Array<[string, string]>;
  website?: string;
}

/** A model EPA certified with no recall on file: listed all the same, with what EPA says of it. */
export interface VehicleCatalogModel {
  kind: VehicleKindSlug;
  make: string;
  makeSlug: string;
  name: string;
  slug: string;
  /** The model years EPA certified it for. */
  years: [number, number];
}

export interface VehicleInfoFile {
  builtAt: string;
  source: string;
  tireSource: string;
  /** By the model's page: "/motorcycles/honda/gl1800". */
  models: Record<string, VehicleModelInfo>;
  tires: Record<string, VehicleTireGrades>;
  /** EPA's engine records, by the model's page, where collected. */
  engines?: Record<string, VehicleEngineFacts>;
  engineSource?: string;
  /** The models EPA certified that have no recall on file, listed with the rest. */
  catalog?: VehicleCatalogModel[];
  /** Each make's maker, by make slug: shown where a model has no article of its own. */
  makes?: Record<string, VehicleMakeInfo>;
  /** A photo from Commons for a model whose article gave none, by the model's page. */
  photos?: Record<string, VehiclePhoto>;
}

// What the API serves (services/vehicles.service.ts).

export interface VehicleKindSummary {
  kind: VehicleKindSlug;
  makes: number;
  models: number;
  recalls: number;
  /** The makes with the most models on file, for a first look. */
  topMakes: Array<{ name: string; slug: string }>;
}

export interface VehicleIndex {
  kinds: VehicleKindSummary[];
  /** The newest recalls of every kind. */
  latest?: VehicleRecentRecall[];
  /** The newest recall on file: how far Transport Canada's file runs. */
  newest?: string;
}

export interface VehicleMakeSummary {
  name: string;
  slug: string;
  path: string;
  models: number;
  recalls: number;
  first: number;
  last: number;
}

export interface VehicleKindPage {
  kind: VehicleKindSlug;
  makes: VehicleMakeSummary[];
  /** The kind's newest recalls. */
  latest?: VehicleRecentRecall[];
  recalls: number;
  newest?: string;
}

export interface VehicleModelSummary {
  name: string;
  slug: string;
  path: string;
  aka?: string[];
  recalls: number;
  complaints: number;
  first: number;
  last: number;
  /** The newest recall's date. */
  latest?: string;
  /** Listed from EPA's records alone: no recall, complaint, article or photo on file. */
  epaOnly?: boolean;
  /** Engine size, cubic centimetres, as EPA certified it: the smallest and largest. */
  cc?: [number, number];
  /** A small photo for the list, from Commons. */
  thumb?: string;
}

export interface VehicleMakePage {
  kind: VehicleKindSlug;
  name: string;
  slug: string;
  path: string;
  models: VehicleModelSummary[];
  recalls: number;
  /** Its maker, from Wikipedia. */
  maker?: VehicleMakeInfo;
}

export interface VehicleRecall extends VehicleRecallRecord {
  number: string;
  years: number[];
  sizes?: string[];
}

export interface VehicleModelPage {
  kind: VehicleKindSlug;
  make: { name: string; slug: string; path: string };
  name: string;
  slug: string;
  path: string;
  aka?: string[];
  /** Every model year on file, oldest first: those with a recall or a complaint. */
  years: Array<{ year: number; recalls: number; complaints: number }>;
  first: number;
  last: number;
  /** Every recall, newest first. */
  recalls: VehicleRecall[];
  complaints?: Record<string, VehicleComplaintYear>;
  filedAs?: string[];
  /** What it is, from its Wikipedia article, where one was found. */
  info?: VehicleModelInfo;
  /** NHTSA's grades for a tire line. */
  tireGrades?: VehicleTireGrades;
  /** EPA's records of its engine. */
  engine?: VehicleEngineFacts;
  /** A photo from Commons, where its article gave none. */
  photo?: VehiclePhoto;
  /** Its maker, from Wikipedia. */
  maker?: VehicleMakeInfo;
  /** The make's other models, for a way on. */
  siblings: Array<{ name: string; path: string; recalls: number }>;
  /** When the records were built, and the newest recall on file. */
  builtAt?: string;
  newest?: string;
}

/** One of the newest recalls: when, what is wrong, and the models it takes in. */
export interface VehicleRecentRecall {
  number: string;
  date: string;
  system: string;
  summary: string;
  units?: number;
  kind: VehicleKindSlug;
  /** The first few models it takes in, the one with the most years first. */
  models: Array<{ make: string; name: string; path: string; first: number; last: number }>;
  /** How many more models it takes in. */
  more: number;
  /** The first model's newest year it takes in. */
  path: string;
}

export interface VehicleSearchResult {
  kind: VehicleKindSlug;
  make: string;
  name: string;
  path: string;
  /** For a make, its models; for a model, its recalls. */
  count: number;
  type: 'make' | 'model';
  first?: number;
  last?: number;
  /** The query is its very name ("street glide", "flhx", "harley-davidson"). */
  exact?: boolean;
}
