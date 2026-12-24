import type { VehicleKindSlug } from '../shared/vehicle-kinds.js';

/**
 * Heavy-duty pickups and vans, child car seats and tires, past the cars EPA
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
  /** The same in Transport Canada's French, for a page in French (?lang=fr). */
  french?: string;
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
  /** "F-250". */
  name: string;
  /** "f-250". */
  slug: string;
  /** Other names it is filed under. */
  aka?: string[];
  /** Its recalls, newest first, each with the model years it takes in, and a tire's sizes. */
  recalls: Array<{ number: string; years: number[]; sizes?: string[] }>;
  /** NHTSA's owner complaints by model year, where its names for the model match. */
  complaints?: Record<string, VehicleComplaintYear>;
  /** The names NHTSA files those complaints under: "F-250", "F-250 SD". */
  filedAs?: string[];
}

export interface VehicleMakeRecord {
  /** "Mercedes-Benz". */
  name: string;
  /** "mercedes-benz". */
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
  /** The article: "Ford Super Duty", which may be the model's family. */
  title: string;
  url: string;
  /** Its first sentences. */
  extract?: string;
  /** Its infobox's facts: [["Engine", "6.7 L Power Stroke V8"], …]. */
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

/** A make's maker, from its Wikipedia article: what it is, when and where it began, its website. */
export interface VehicleMakeInfo {
  title: string;
  url: string;
  extract?: string;
  /** [label, text]: "Founded", "Headquarters", "Parent company"… */
  facts: Array<[string, string]>;
  website?: string;
}

export interface VehicleInfoFile {
  builtAt: string;
  source: string;
  tireSource: string;
  /** By the model's page: "/heavy-duty/ford/f-250". */
  models: Record<string, VehicleModelInfo>;
  tires: Record<string, VehicleTireGrades>;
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
  /** The same in Transport Canada's French, for a page in French (?lang=fr). */
  french?: string;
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
  /** The query is its very name ("f-250", "f-250 sd", "ford"). */
  exact?: boolean;
}
