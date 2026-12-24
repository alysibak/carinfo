export type ProvenanceSource = 'epa' | 'nrcan' | 'nhtsa' | 'estimated' | 'curated';
export type Provenance = Record<string, ProvenanceSource>;

/** Forced induction. Naturally aspirated engines carry no value. */
export type Aspiration = 'turbocharged' | 'supercharged' | 'turbocharged and supercharged';

export type FuelType =
  | 'gasoline'
  | 'diesel'
  | 'electric'
  | 'hybrid'
  | 'plug-in hybrid'
  | 'hydrogen'
  /** Dedicated compressed natural gas (EPA atvType "CNG"); economy is per gasoline-gallon equivalent. */
  | 'natural gas';
export type DriveType = 'FWD' | 'RWD' | 'AWD' | '4WD';
export type BodyStyle =
  'sedan' | 'suv' | 'coupe' | 'convertible' | 'hatchback' | 'wagon' | 'truck' | 'van' | 'minivan';

export type VehicleCategory = 'car' | 'suv' | 'truck' | 'van';

export type ShoppingSegment =
  | 'hot-hatch'
  | 'sport-compact'
  | 'sport-sedan'
  | 'muscle'
  | 'sports-car'
  | 'supercar'
  | 'luxury'
  | 'mainstream'
  | 'utility'
  | 'ev'
  | 'truck';

export interface OwnershipProfile {
  label: string;
  tags: string[];
  bestFor: string[];
}

export interface CarSpecs {
  make: string;
  model: string;
  year: number;
  trim?: string;
  /**
   * A trim EPA leaves out of the model name, named from the engine ("GT" for
   * a V8 Mustang, "Type R", "STI"). See utils/performance-trims.ts.
   */
  variant?: string;
  countryOfOrigin?: string;
  epaId?: number;
  /**
   * Set on a listing EPA gives twice: the ID of the one that stands for both
   * (utils/twin-listings.ts). Its page opens by its ID; no list holds it.
   */
  twinOf?: string;
  provenance: Provenance;
  vehicleCategory?: VehicleCategory;
  shoppingSegment?: ShoppingSegment;
  ownershipProfile?: OwnershipProfile;

  /**
   * Seating capacity from the maker (curated): standard, and seatsMax when a
   * third row is optional. EPA publishes none.
   */
  seats?: number;
  seatsMax?: number;
  /**
   * Maximum conventional towing capacity in pounds when properly equipped,
   * from the maker (curated). EPA publishes none.
   */
  towingCapacityLb?: number;

  engine: {
    displacement?: number;
    horsepower?: number;
    torque?: number;
    fuelType: FuelType;
    cylinders?: number;
    configuration?: string;
    /**
     * Forced induction, from EPA's turbo/supercharger flags. Absent means
     * naturally aspirated (or electric), or a record from before the field.
     */
    aspiration?: Aspiration;
    /**
     * Where a horsepower figure that is not EPA's test-car rating came from:
     * the manufacturer's published rating, or the same engine in the same
     * model (a sibling or an adjacent year).
     */
    horsepowerBasis?: 'manufacturer' | 'sibling';
    /**
     * A 12-48 V mild hybrid (EPA's "Mild Hybrid"): the motor assists the
     * engine but never drives the car, so the fuel type is the engine's.
     */
    mildHybrid?: boolean;
  };

  performance?: {
    zeroToSixty?: number;
    topSpeed?: number;
    quarterMile?: number;
  };

  dimensions?: {
    length?: number;
    width?: number;
    height?: number;
    wheelbase?: number;
    curbWeight?: number;
  };

  fuelEconomy: {
    city?: number;
    highway?: number;
    combined?: number;
  };

  /** EPA-only supplemental fields (verified when present). */
  epa?: {
    co2?: number;
    annualFuelCost?: number;
    rangeMiles?: number;
    kWhPer100Mi?: number;
    charge120Hours?: number;
    charge240Hours?: number;
    vClass?: string;
    /** Greenhouse-gas score 1–10 (higher = cleaner). EPA, ~2013+ records only. */
    ghgScore?: number;
    /** EPA 5-yr fuel save/spend vs. the average new vehicle, USD (signed: + = saves). */
    fuelSavings5yrUsd?: number;
    /** Petroleum consumption, barrels of oil per year. */
    barrelsPerYear?: number;
    /** EPA interior passenger volume, cubic feet (cars only; none for SUVs, pickups, vans). */
    passengerVolumeCuFt?: number;
    /** EPA luggage volume, cubic feet: the trunk, or a hatchback's or wagon's cargo space. */
    luggageVolumeCuFt?: number;
    /** EPA rates it on premium gasoline: its fuel is costed at premium's price. */
    premiumFuel?: boolean;
    /** Plug-in hybrid dual-mode economy (EPA: gas vs. electric operating modes). */
    phev?: {
      gasMpg?: number;
      electricMpge?: number;
      electricRangeMi?: number;
      chargeL2Hours?: number;
      blendedMpge?: number;
    };
  };

  transmission: {
    type: 'manual' | 'automatic' | 'cvt' | 'dual-clutch';
    speeds?: number;
    description?: string;
  };

  driveType: DriveType;
  bodyStyle: BodyStyle;

  /**
   * NHTSA's 5-star ratings (2011 on) from the tests that describe this car's
   * body and drivetrain that model year (utils/nhtsa-ratings.ts). Where
   * several do (a pickup's cabs), each score is the lowest of them.
   */
  safetyRating?: {
    overall?: number;
    frontal?: number;
    side?: number;
    rollover?: number;
    /** NHTSA's chance of a rollover in a single-vehicle crash: 0.14. The highest where several. */
    rolloverRisk?: number;
    /** NHTSA's ids for the tested vehicles. */
    nhtsaIds?: number[];
  };

  /** Transport Canada's measurements for the configurations that describe it (utils/canadian-specs.ts). */
  size?: VehicleSize;

  /** The recommended safety technology NHTSA lists for the tested configurations. */
  safetyTech?: {
    /** Electronic stability control. */
    esc?: SafetyAvailability;
    /** Forward collision warning. */
    fcw?: SafetyAvailability;
    /** Lane departure warning. */
    ldw?: SafetyAvailability;
  };

  /**
   * Estimated yearly running cost, CAD, Ontario baseline (energy, insurance,
   * maintenance, tires, registration), set when the database is built so
   * searches can sort by it. The car page computes its own by region.
   */
  runningCostCad?: number;

  price?: {
    msrp?: number;
    min?: number;
    max?: number;
    isEstimated?: boolean;
    confidence?: 'low' | 'medium' | 'high';
    confidenceLabel?: string;
    /**
     * The value is a floor: a tuner's conversion valued as the car it is built
     * on, what the conversion adds not on file. No price cap includes it.
     */
    atLeast?: boolean;
  };

  /**
   * A photo of a car of this model year, make, model and body from Wikimedia
   * Commons (utils/car-photos.ts), with the credit its licence asks for.
   */
  photo?: CarPhoto;
  productionYears?: {
    start: number;
    end?: number;
  };
}

export type Car = CarSpecs & { id: string };

export interface CarPhoto {
  /** About 500 px wide, on Wikimedia's servers. */
  src: string;
  /** The file's page on Commons: its author, licence and full size. */
  page: string;
  /** Author and licence: "Jane Doe, CC BY-SA 4.0". */
  credit: string;
  licenseUrl?: string;
  /** The file's name, which says what it shows: "2021 BMW M3 Competition Automatic 3.0 Front". */
  caption: string;
  /** The car's generation, from Wikipedia: "BMW M3 (G80)". */
  generation?: string;
  /**
   * Set when the photo is of another model year of the car's generation, as
   * none of its own is on file: that year, and the generation's first and last.
   */
  otherYear?: { year: number; generation: [number, number] };
}

export interface CarFilter {
  make?: string[];
  model?: string[];
  year?: {
    min?: number;
    max?: number;
  };
  countryOfOrigin?: string[];
  bodyStyle?: string[];
  fuelType?: string[];
  transmission?: string[];
  driveType?: string[];
  price?: {
    min?: number;
    max?: number;
  };
  horsepower?: {
    min?: number;
    max?: number;
  };
  displacement?: {
    min?: number;
    max?: number;
  };
  fuelEconomy?: {
    min?: number;
    max?: number;
    /** The EPA city or highway rating the bounds apply to; combined when absent. */
    basis?: 'city' | 'highway';
  };
  cylinders?: number[];
  /** "turbocharged", "supercharged" (a car with both matches either). */
  aspiration?: string[];
  /**
   * Minivans, passenger vans and three-row SUVs, by model: EPA records no
   * seating. False keeps to models sold without a third row ("5 seater").
   */
  threeRow?: boolean;
  /** EPA's two-seater class. */
  twoSeater?: boolean;
  /** Where the engine sits, by model (utils/engine-position.ts): EPA records none. */
  enginePosition?: 'front' | 'mid' | 'rear';
  /** Doors, from the model name or the body style. */
  doors?: number;
  /** EPA range in miles (EVs and plug-in hybrids' electric range). */
  rangeMiles?: { min?: number; max?: number };
  /** NHTSA overall crash-test stars; a car NHTSA has not rated never matches. */
  safety?: { min?: number; max?: number };
  /** Competitive sets ("compact-suv", "midsize-car"), any of which a car must be in. */
  classes?: string[];
  /** Shopping segments ("sports-car", "muscle"), any of which a car must be in. */
  segments?: string[];
  /** Luxury makes only. */
  luxury?: boolean;
  /** 12-48 V mild hybrids only ("mild hybrid" in a search). */
  mildHybrid?: boolean;
  /** EPA's automated manuals (dual-clutch gearboxes, mostly) only. */
  automatedManual?: boolean;
  /** Engine layouts ("Flat-4", "I6", "W12"), any of which a car must have. */
  layout?: string[];
  /** An engine family by name ("hemi", "ecoboost": utils/engine-families.ts). */
  engineFamily?: string;
  /** Safety technology NHTSA lists for the car, standard on every version tested if asked. */
  safetyTech?: { features: Array<'esc' | 'fcw' | 'ldw'>; standard?: boolean };
  /** On Équité's list of Canada's most stolen vehicles (true), or off it (false). */
  theftListed?: boolean;
  /**
   * No Transport Canada recall that can cover the car (by its powertrain) for
   * its model year. Only cars whose model's recall records are matched pass:
   * a model with none on file is not counted as recall-free.
   */
  noRecalls?: boolean;
  /**
   * Transport Canada's curb weight, kilograms: every version measured within
   * it (the lightest at least the minimum, the heaviest at most the maximum).
   * A car it never measured is left out.
   */
  curbWeightKg?: { min?: number; max?: number };
  /**
   * Model lines by their pages' names ("Honda Civic"): every version of every
   * year, whatever EPA calls it ("Civic 4Dr", "Civic Hatchback").
   */
  modelLine?: string[];
}

/** A make's model line with a page of its own, for the filter's model picker. */
export interface ModelLineSummary {
  /** "Honda Civic", the filter's value. */
  label: string;
  /** "Civic". */
  name: string;
  path: string;
  first: number;
  last: number;
}

export interface SearchQuery {
  query?: string;
  filters?: CarFilter;
  sort?: {
    field: string;
    order: 'asc' | 'desc';
  };
  limit?: number;
  offset?: number;
  /**
   * Keep highest-ranking trim per make+model before pagination (true), or per
   * make+model+year (false). "auto" decides from the query: one per model for
   * a kind of car or a make ("cheap truck", "toyota"), one per year for a
   * model ("honda civic"). Omitted, every configuration is kept.
   */
  collapseByModel?: boolean | 'auto';
  /**
   * Set by the query parser, not the client: equivalent spellings of a trim
   * the query ended in ("type r", "r t"/"rt"). Results must carry one as
   * words of their model name or derived variant.
   */
  trimForms?: readonly string[];
  /**
   * Set by the query parser: the body, fuel, drive and induction words it read
   * into filters. Every result has them, so ranking leaves them out.
   */
  filterWords?: readonly string[];
  /** Set by the query parser: what it read into filters or sorting. */
  interpretation?: SearchInterpretation;
  /**
   * Set by the search itself on a retry: read "sport sedan" or "luxury" as
   * words ("Saab 9-3 Sport Sedan" is a model), not as a kind of vehicle.
   */
  keepClassWords?: boolean;
  /** Set by the search itself on a retry: leave the years in the words out. */
  ignoreYearWords?: boolean;
  /**
   * Set by the search itself on a retry: "camry theft" found nothing on the
   * most-stolen list, so the Camry is shown and the results say it is off it.
   */
  ignoreTheftWords?: boolean;
}

/** How the server read a free-text query, for the results page to state. */
export interface SearchInterpretation {
  /**
   * Words dropped because nothing matched with them, usually trim levels EPA
   * does not record ("TRD Pro", "EX-L", "Platinum").
   */
  ignored?: string[];
  /**
   * "suv for yellowknife winters": words nothing on file matched, beside a
   * kind of car the query did ask for, left out so that kind could be found.
   */
  unmatched?: string[];
  /** "reliable car in ontario": places, which narrow no search, as typed. */
  places?: string[];
  /** "japanese suv": the brands' countries searched, as on file. */
  origins?: string[];
  /** A price limit read from the query ("under 30k"), estimated CAD value. */
  price?: { min?: number; max?: number };
  /** An order read from the query: "cheapest", "most fuel efficient", "fastest", "safest". */
  sortedBy?:
    'price' | 'fuelEconomy' | 'horsepower' | 'range' | 'safety' | 'runningCost' | 'luggage';
  /** "300 mile range", "400 km range": the least EPA range kept, in miles. */
  minRangeMiles?: number;
  /** With no year given, "cheapest" keeps to model years from this one. */
  recentFrom?: number;
  /** "new camry": model years from this one. */
  newestFrom?: number;
  /** "third row suv", "7 seater": matched by model name. */
  threeRow?: boolean;
  /** "5 seater": models sold with a third row left out. */
  twoRow?: boolean;
  /** "2 seater": EPA's two-seater class. */
  twoSeater?: boolean;
  /** "mid engine": where the engine sits, read by model. */
  enginePosition?: 'front' | 'mid' | 'rear';
  /** "e46 m3", "2nd gen tacoma": the generation read, "E46 BMW 3 Series, 1999–2006". */
  generation?: string;
  /** "2 door": doors asked for, read from names and body styles. */
  doors?: number;
  /** "accord vs camry": the searches shown together. */
  compared?: string[];
  /** The base configuration each side names, for the compare page. */
  compareWith?: Array<{ id: string; label: string }>;
  /** "compact suv", "sports car", "luxury sedan": the kind of vehicle read. */
  vehicleClass?: string;
  /** "telsa model s": the words as typed and as searched, respelt as the site knows them. */
  corrected?: { from: string; to: string };
  /** "honda civic": the results are all one model, which has a page of every year. */
  modelPage?: { label: string; path: string };
  /** "best", "reliable": words no data on file can measure, set aside. */
  unmeasured?: string[];
  /** "good gas mileage": EVs left out of an MPG order. */
  gasMileage?: boolean;
  /** A cheapest-first order left out hydrogen and natural gas. */
  rareFuelsLeftOut?: boolean;
  /**
   * "2005 honda ridgeline": nothing that year, so every year is shown; these
   * are the years asked for and the years on file for what was found.
   */
  otherYears?: {
    asked: { min?: number; max?: number };
    /** Runs of consecutive model years: the Ranger is 1995-2011 and 2019-2026. */
    onFile: Array<{ min: number; max: number }>;
  };
  /** "cars like a camry": the car whose rivals are listed. */
  similarTo?: { id: string; label: string };
  /** "car for snow": kept to all- and four-wheel drive. */
  snow?: boolean;
  /**
   * "2017 cr-v problems": recalls and owner complaints were asked for. The
   * car whose page lists them, where the results are one model year.
   */
  records?: { carId?: string; label?: string };
  /** "civic years to avoid": the model's years-to-avoid page, or every model's. */
  yearsToAvoid?: { path: string; label?: string };
  /** "rav4 transmission problems": the part asked about, whose ranking of model years has a page. */
  problem?: { slug: string; label: string };
  /** "suv with collision warning": kept to cars NHTSA lists with it (standard, if asked). */
  safetyTech?: { features: Array<'esc' | 'fcw' | 'ldw'>; standard: boolean };
  /**
   * "most stolen suv": kept to the models on Équité's list of Canada's most
   * stolen, in its order; "least stolen": those left out. Where the results
   * are one model, its place, or null where it is off the list.
   */
  theft?: {
    least: boolean;
    year: number;
    url: string;
    model?: { label: string; rank: TheftRank | null };
  };
  /** "mild hybrid": kept to 12-48 V mild hybrids, which are listed by their fuel. */
  mildHybrid?: boolean;
  /** "dual clutch", "dct": kept to EPA's automated manuals. */
  automatedManual?: boolean;
  /** "first car", "teenager": the First car preset's price, MPG and year limits. */
  firstCar?: {
    minYear: number;
    minStars: number;
    maxHp: number;
    minMpg: number;
    minWeightKg: number;
  };
  /**
   * "over 30 mpg", "under 7 l/100km", "40 mpg highway": the EPA rating asked
   * for, in the unit asked. Electric cars are left out of an MPG or L/100 km
   * bound (see gasMileage).
   */
  fuelEconomy?: {
    min?: number;
    max?: number;
    unit: 'MPG' | 'MPGe' | 'L/100 km';
    basis?: 'city' | 'highway';
  };
  /** "over 300 hp": cars with no rating on file are left out. */
  horsepower?: { min?: number; max?: number };
  /** "boxer", "straight six": the engine layouts kept. */
  layouts?: string[];
  /** "f150 5.0": the engine size kept, in litres. */
  engineSize?: number;
  /** "hemi", "ecoboost": what the engine name was read as. */
  engineFamily?: string;
}

/** Response body of the search endpoints. */
export interface SearchResults {
  results: Car[];
  total: number;
  hasMore: boolean;
  /**
   * Set only on an empty result whose requested years (typed, like "1985
   * corvette", or filtered) fall wholly outside the model years on file, so
   * the UI can say so instead of suggesting a spelling problem.
   */
  yearCoverage?: { min: number; max: number };
  interpretation?: SearchInterpretation;
  /** Whether the rows are one per model (true) or per model year (false), when collapsed. */
  onePerModel?: boolean;
  /** How many versions of its model year each collapsed row stands for, by car id, where more than one. */
  versions?: Record<string, number>;
  /**
   * The models a search by year found, the most relevant first, each with its
   * page and the years found: "f-150" is the F-150's thirty-odd years and the
   * F-150 Lightning's four. Left out when it found many models.
   */
  models?: FoundModel[];
  /** Each collapsed row's model page, by car id, where it has one. */
  modelPaths?: Record<string, string>;
  /**
   * "civic": a model the search found every year of, with those years as its
   * page's year chooser has them, so the chooser shows above the rows.
   */
  modelYears?: { label: string; path: string; years: ModelYearChoice[] };
}

/** A model a search found, with the years of it found. */
export interface FoundModel {
  label: string;
  path: string;
  from: number;
  to: number;
  /** How many model years of it were found. */
  years: number;
  /** How many model years of it are on file. */
  onFile: number;
}

/** A model year as a year chooser offers it: its base car, versions and generation. */
export type ModelYearChoice = Pick<
  ModelYearSummary,
  'year' | 'carId' | 'configurations' | 'generation'
>;

/**
 * Transport Canada's measurements of a car, each as [least, most] across the
 * configurations measured that describe it: one figure where they agree, a
 * span where they differ (a pickup's cabs and boxes).
 */
export interface VehicleSize {
  lengthCm: [number, number];
  widthCm: [number, number];
  heightCm: [number, number];
  wheelbaseCm: [number, number];
  curbWeightKg: [number, number];
  /** Transport Canada's names of the vehicles measured: "CR-V 4DR AWD". */
  measured: string[];
}

/** A car's model-year records in brief: null where the model's records are not matched. */
export interface CarRecordsSummary {
  recalls: number | null;
  complaints: number | null;
  /** The part complained of most, by NHTSA's name. */
  complaintPart: string | null;
  /** The model's place on Équité's list of Canada's most stolen vehicles. */
  theft: TheftRank | null;
}

/** A rival NHTSA's records put ahead on safety. */
export interface SaferAlternative {
  id: string;
  /** "2018 Mazda CX-5". */
  label: string;
  /** Its overall stars. */
  stars: number;
  /** As many stars as the car, but with forward collision warning standard. */
  warns?: true;
}

/**
 * One of NHTSA's defect investigations covering a model year: a preliminary
 * evaluation (PE), engineering analysis (EA), recall query (RQ), defect or
 * recall petition (DP, RP) or audit query (AQ).
 */
export interface NhtsaInvestigation {
  /** NHTSA's number: "PE19003". */
  id: string;
  kind: string;
  /** "2019-03-11". */
  opened: string;
  /** Absent while it is open. */
  closed?: string;
  /** NHTSA's component name: "ENGINE". */
  component: string;
  subject: string;
  summary?: string;
  /** The recall it led to, by NHTSA's campaign number: "20V123000". */
  recall?: string;
}

/**
 * One of the makers' technical service bulletins NHTSA files: the maker's
 * repair instructions to dealers for a problem it knows about. Not a recall.
 */
export interface ServiceBulletin {
  /** NHTSA's number for it. */
  id: string;
  /** The maker's own number, which a dealer looks it up by: "19-001". */
  number?: string;
  /** When the maker issued it: "2019-03-01". */
  date?: string;
  /** NHTSA's systems it is filed under: "POWER TRAIN". */
  parts: string[];
  /** NHTSA's summary, cut to about two sentences; often in capitals. */
  summary: string;
  /** A warranty extension or a free repair program, by its own words. */
  kind?: 'warranty' | 'program';
}

/** A model year's service bulletins: how many, on which parts, and those worth reading. */
export interface BulletinSummary {
  total: number;
  /** How many name each system, most first. */
  parts: Array<[string, number]>;
  /**
   * Newest first: every warranty extension and free repair program, then
   * the newest on the parts owners complain about most.
   */
  shown: ServiceBulletin[];
}

/**
 * Where a model stands on Équité Association's list of Canada's most stolen
 * vehicles (config/most-stolen.ts): "Toyota RAV4", 1st of 10 in 2024.
 */
export interface TheftRank {
  rank: number;
  of: number;
  /** The model as Équité names it. */
  model: string;
  /** The year the thefts were counted. */
  year: number;
  url: string;
}

/** Standard, optional, or standard on some versions and optional on others. */
export type SafetyAvailability = 'standard' | 'optional' | 'some';

/** One vehicle NHTSA crash-tested, as its 5-Star Safety Ratings list it. */
export interface NhtsaRating {
  /** NHTSA's id for the tested vehicle. */
  id: number;
  /** The configuration NHTSA tested, as it names it: "2020 Toyota Camry 4 DR FWD". */
  tested: string;
  overall?: number;
  frontal?: number;
  side?: number;
  rollover?: number;
  /** NHTSA's chance of a rollover in a single-vehicle crash: 0.14. */
  rolloverRisk?: number;
  esc?: SafetyAvailability;
  fcw?: SafetyAvailability;
  ldw?: SafetyAvailability;
}

/** A recall Transport Canada lists for a model year, in its own words. */
export interface CanadianRecall {
  /** Transport Canada's recall number, which its database and the maker know it by: "2021702". */
  number: string;
  date: string;
  /** "Brakes", "Airbag": the system, as Transport Canada files it. */
  system: string;
  kind: 'safety' | 'compliance';
  /** Vehicles affected in Canada. */
  units?: number;
  /** "Issue: ... Safety risk: ... Corrective action: ..." */
  summary: string;
  /** The same in Transport Canada's French, for a page in French (?lang=fr). */
  french?: string;
}

/** Owner complaints to NHTSA (U.S.) about a model year. Not adjusted for how many were sold. */
export interface ComplaintSummary {
  complaints: number;
  crashes: number;
  fires: number;
  injuries: number;
  deaths: number;
  /** The parts complained of most, by NHTSA's names, with their counts. */
  parts: Array<[string, number]>;
  /**
   * Complaints by the distance on the clock when the fault came, in the bands
   * of shared/km-bands.ts, of those that give one; absent where too few do.
   */
  km?: number[];
  /** The same for each of the three parts complained of most, by NHTSA's names. */
  partKm?: Record<string, number[]>;
}

/** One model year of a model, across its configurations: a row of the model's page. */
export interface ModelYearSummary {
  year: number;
  /** The year's base configuration: the cheapest, two-wheel drive before AWD. */
  carId: string;
  configurations: number;
  /** Estimated value, CAD, cheapest and dearest configuration. */
  price?: { min: number; max: number };
  /** EPA combined MPG, the thriftiest configuration that burns fuel. */
  combinedMpg?: number;
  /** EPA range, the longest-range electric configuration. */
  rangeMiles?: number;
  horsepower?: { min: number; max: number };
  /** NHTSA overall stars, the best rated configuration. */
  safetyStars?: number;
  fuelTypes: FuelType[];
  bodyStyles: BodyStyle[];
  /** "XV70 · 8th generation (2018–2024)", where the generation is known. */
  generation?: string;
  /** Transport Canada recalls, where its records for the model are matched to the site's. */
  recalls?: number;
  /** Owner complaints to NHTSA, where its records for the model are matched. */
  complaints?: number;
  /** The part complained of most, by NHTSA's name: "ENGINE", "AIR BAGS". */
  complaintPart?: string;
  /**
   * Safety technology NHTSA lists as standard on every configuration of the
   * year it tested; absent where NHTSA tested none.
   */
  standardTech?: Array<'fcw' | 'ldw'>;
  /**
   * What changed from the model year before, from the records
   * (services/year-changes.ts); absent where nothing did, or the year before
   * is not on file.
   */
  changes?: YearChange[];
  /**
   * The engine or gearbox new on at least half the year's versions
   * (services/year-changes.ts): beside complaints about that part, the
   * verdict names it.
   */
  newParts?: Array<'engine' | 'gearbox'>;
}

/** An engine as EPA lists it. */
export interface EngineSpec {
  /** Displacement, to a tenth of a litre: 1.5. */
  litres: number;
  cylinders: number;
  /** EPA's turbo and supercharger flags, as most of its listings that year have them. */
  aspiration?: Aspiration;
}

/** A gearbox as EPA codes it (shared/vehicle-labels.ts gearboxOf). */
export interface GearboxSpec {
  type: 'automatic' | 'automated-manual' | 'cvt' | 'manual';
  /** Forward gears, where the code gives them; never for a CVT. */
  speeds?: number;
}

/**
 * One thing that changed from a model year to the next: `now` alone was
 * added, `was` alone dropped, and both are one in place of the other.
 */
export type YearChange =
  | { kind: 'generation' }
  | { kind: 'fuel'; now?: FuelType; was?: FuelType }
  | { kind: 'engine'; fuel: FuelType; now?: EngineSpec; was?: EngineSpec }
  | { kind: 'gearbox'; fuel: FuelType; now?: GearboxSpec; was?: GearboxSpec }
  | { kind: 'drive'; now?: DriveType; was?: DriveType }
  | { kind: 'standard'; feature: 'fcw' | 'ldw' };

/** A model across every year on file: the model's page ("/models/toyota/camry"). */
export interface ModelOverview {
  make: string;
  /** "Camry", "F-150", "3 Series". */
  name: string;
  path: string;
  first: number;
  last: number;
  onSale: boolean;
  /** The newest year's base configuration, for the picture and photo. */
  lead: Car;
  /** Newest first. */
  years: ModelYearSummary[];
  /**
   * Runs of years in one generation, newest first, where generations are
   * known. `from` is the generation's first year for this model.
   */
  generations: Array<{ label: string; from: number; to: number }>;
  /** Models shoppers compare it with, each with its own page. */
  rivals: Array<{ make: string; name: string; path: string }>;
  /** Its place on Équité's list of Canada's most stolen vehicles, where it is on it. */
  theft?: TheftRank;
  /**
   * NHTSA's investigations still open into any of its years, newest first,
   * with the years each covers; absent where none are.
   */
  investigations?: OpenModelInvestigation[];
  /**
   * What owners complained of most across its years: NHTSA's complaints by
   * problem area (shared/problem-areas.ts), most first; absent where none.
   */
  problems?: Array<{ slug: string; label: string; complaints: number; years: number }>;
}

/** One of NHTSA's open investigations into a model: what, since when, which of its years. */
export interface OpenModelInvestigation extends Pick<
  NhtsaInvestigation,
  'id' | 'kind' | 'opened' | 'component' | 'subject'
> {
  /** The model's years it covers, as runs: [[2024, 2026]]. */
  years: Array<[number, number]>;
}

/**
 * One model year of a family with several configurations: "/models/honda/civic/2024".
 * Built on the same model-family keys as ModelOverview (not raw EPA carlines), so
 * "Civic 4Dr" and "Civic 5Dr" share a page. Years with a single configuration stay
 * on the car dossier instead.
 */
export interface ModelYearOverview {
  make: string;
  name: string;
  /** "/models/honda/civic/2024" */
  path: string;
  /** "/models/honda/civic" */
  modelPath: string;
  year: number;
  summary: ModelYearSummary;
  /** Every configuration of that year, cheapest / base first. */
  cars: Car[];
  /** Where the year stands in its model's "Which year to buy", as on CarDashboard. */
  yearStanding?: 'best' | 'avoid' | 'too-new' | 'even';
}

/** One of Canada's best sellers, with its model's newest year on file (config/popular-models.ts). */
export interface BestSeller {
  rank: number;
  /** As the sales are counted: "Ford F-Series". */
  sales: string;
  sold: number;
  /** The model page it links: "Ford F-150", "/models/ford/f-150". */
  label: string;
  path: string;
  newest: ModelYearSummary;
  /** The newest year's base configuration's photo, where Commons has one. */
  photo?: CarPhoto;
}

export interface BestSellers {
  year: number;
  source: { name: string; url: string };
  models: BestSeller[];
}

/** Rivals to compare in one tap, the same model year of each. */
export interface Matchup {
  label: string;
  year: number;
  cars: Array<{ label: string; carId: string }>;
}

/** A make's page, "/makes/toyota": its models, on sale first. */
export interface MakeOverview {
  make: string;
  path: string;
  first: number;
  last: number;
  models: MakeModel[];
}

/** One model on its make's page, as its newest year on file reads. */
export interface MakeModel {
  name: string;
  path: string;
  first: number;
  last: number;
  /** Its newest year is current (this year's or last year's). */
  onSale: boolean;
  bodyStyles: BodyStyle[];
  fuelTypes: FuelType[];
  /** EPA combined MPG of the newest year's thriftiest version that burns fuel. */
  combinedMpg?: number;
  /** EPA range of the newest year's longest-range electric version. */
  rangeMiles?: number;
  photo?: CarPhoto;
}

/** A make in the A–Z list. */
export interface MakeIndexEntry {
  make: string;
  path: string;
  models: number;
  onSale: number;
}

/** Two models side by side, at "/compare/toyota-rav4-vs-honda-cr-v". */
export interface VsPage {
  /** Its address; a popular match-up's pair in the match-up's order. */
  path: string;
  /** "Toyota RAV4 vs Honda CR-V" */
  label: string;
  /** A pair from the popular match-ups: the ones search engines may index. */
  curated: boolean;
  /** The model year both are shown in, when they have one in common. */
  year: number | null;
  /** Each on the version its model page opens that year. */
  cars: Array<{
    label: string;
    carId: string;
    year: number;
    modelPath: string;
    summary: ModelYearSummary;
    /** Its place on Équité's list of the most stolen, when it has one. */
    theft?: TheftRank;
  }>;
  /** Popular pairs with either model in them, its own match-up's first. */
  related: Array<{ label: string; path: string }>;
}

/**
 * What the estimates rest on that depends on the car: the region's prices and
 * distance, the app has. The texts sent with an estimate, these included, are
 * English marked with msg(), and translated where they are shown.
 */
export interface OwnershipAssumptions {
  /** "an everyday car", "a heavy electric truck". */
  insuranceTier: string;
  depreciationCurve: string;
}

export interface BatteryHealthEstimate {
  factor: number;
  label: string;
  chemistryNote: string;
}

export interface ConditionValueBand {
  label: string;
  low: number;
  high: number;
}

export interface AnnualCostBreakdown {
  energy: number | null;
  insurance: number;
  maintenance: number;
  tires: number;
  registration: number;
  total: number | null;
  totalLow: number | null;
  totalHigh: number | null;
}

export interface ResaleImpact {
  currentValue: { low: number; high: number; mid: number };
  projectedResale5Year: { low: number; high: number; mid: number };
  estimatedLoss5Year: { low: number; high: number; mid: number };
  note: string;
}

export interface DerivedComparisonMetric {
  fuelCostPerMile: number | null;
  effectiveCostPerMile: number | null;
  disclaimer: string;
}

export interface TcoEstimate {
  low: number;
  high: number;
  depreciation: number;
  energy: number;
  insurance: number;
  maintenance: number;
  tires: number;
  registration: number;
  mode?: 'full' | 'operating';
  disclaimer?: string;
}

export interface MarketValueEstimate {
  low: number;
  high: number;
  mid: number;
  confidence: 'low' | 'medium' | 'high';
  confidenceLabel: string;
  conditionBands?: ConditionValueBand[];
  batteryHealth?: BatteryHealthEstimate;
  retentionTier?: 'A' | 'B' | 'C';
  msrpAnchor?: number;
  retainedFraction?: number;
  /** A conversion's value, as the car it is built on: a floor. */
  atLeast?: boolean;
}

export interface OwnershipEconomics {
  marketValue: MarketValueEstimate;
  annualCost: AnnualCostBreakdown;
  resaleImpact: ResaleImpact;
  derivedComparison: DerivedComparisonMetric | null;
  tco5Year: TcoEstimate | null;
  assumptions: OwnershipAssumptions;
  warnings: string[];
  practicalityNote: string;
  /**
   * Set for cars the site does not value (utils/unvalued.ts): collector cars
   * and cars never sold to the public. The figures above are computed but
   * must not be shown as the car's value or cost.
   */
  unvalued?: UnvaluedReason;
}

/** Why a car carries no market value or running cost. */
export interface UnvaluedReason {
  kind: 'collector' | 'not-retailed';
  /** "Collector car", "Lease or fleet only". */
  label: string;
  /** With "{why}" in it for a car never sold to the public. */
  note: string;
  /** Who had it: "Honda leased it only, with no option to buy". */
  why?: string;
}

export interface AnnualCostRange {
  low: number;
  high: number;
  mid: number;
}

export interface TcoRange {
  low: number;
  high: number;
  mid: number;
}

/**
 * How a car sits against its class: rivals in the same competitive set within
 * a model year of it, one figure per model line so a model sold in forty
 * configurations counts once. Medians, not means, so one supercar in a class
 * does not move the middle.
 */
export interface ClassComparison {
  /** "Sport compact": the class the rivals are drawn from. */
  className: string;
  /** Rival model lines behind the medians. */
  models: number;
  /** Model years the rivals are drawn from. */
  years: { min: number; max: number };
  /** Combined fuel use; kWh/100 km among electric rivals only. Lower is better. */
  fuel?: { unit: 'L/100 km' | 'kWh/100 km'; car: number; median: number; models: number };
  /** Yearly running cost, CAD, on the default region's basis for car and class alike. */
  annualCost?: { car: number; median: number; models: number };
  /** Estimated value, CAD. */
  value?: { car: number; median: number; models: number };
  horsepower?: { car: number; median: number; models: number };
  /**
   * EPA luggage volume, cubic feet: the trunk, or cargo space with every seat
   * up. A trunk is set against rivals' trunks, cargo space against theirs.
   */
  luggage?: { car: number; median: number; models: number };
  /** EPA passenger volume, cubic feet (cars; EPA gives none for SUVs, pickups and vans). */
  passenger?: { car: number; median: number; models: number };
  /** Transport Canada's measurements, centimetres; a span's midpoint for car and rivals alike. */
  length?: { car: number; median: number; models: number };
  width?: { car: number; median: number; models: number };
  height?: { car: number; median: number; models: number };
  /** Curb weight, kilograms. */
  weight?: { car: number; median: number; models: number };
}

export interface CarDashboard {
  car: Car;
  /** The car against its class (utils/class-comparison.ts); absent when it has no class. */
  classComparison?: ClassComparison;
  segmentCount: number;
  ownership: OwnershipEconomics;
  dealRating: string | null;
  annualRunningCost: AnnualCostRange | null;
  tco5Year: TcoRange | null;
  evCharge?: {
    charge120Hours?: number;
    charge240Hours?: number;
    kWhPer100Mi?: number;
    rangeMiles?: number;
  };
  fieldProvenance: Provenance;
  zeroToSixty?: {
    value: number;
    method: 'actual' | 'predicted';
    confidence: string;
  };
  /** The class it is shopped in ("Compact SUV"), from utils/competitive-sets.ts. */
  competitiveClass?: string;
  /** Its generation, from utils/generations.ts: "E46 · 4th generation (1999–2006)". */
  generation?: string;
  /** Where the engine sits, when not in front (utils/engine-position.ts). */
  enginePosition?: 'mid' | 'rear';
  /** The page of every year of its model: "Honda Civic", "/models/honda/civic". */
  modelPage?: { label: string; path: string };
  /**
   * Transport Canada's recalls for the model year, newest first. Absent where
   * its records for the model are not matched to the site's: an empty list
   * says none are listed, which only a matched model can say.
   */
  recalls?: CanadianRecall[];
  /** Owner complaints to NHTSA (U.S.) about the model year, where matched. */
  complaints?: ComplaintSummary;
  /** NHTSA's defect investigations that cover the model year, newest first; absent where none. */
  investigations?: NhtsaInvestigation[];
  /** The makers' service bulletins for the model year, where any are on file. */
  bulletins?: BulletinSummary;
  /** Where the year stands among its model's years on file by complaints: 1st of 30. */
  complaintRank?: { position: number; of: number };
  /**
   * Where this year stands in its model's "Which year to buy" (the model
   * page's verdict): one of its best bets, one to watch out for, too new to
   * judge, or weighed and neither. Absent where the model page names none.
   */
  yearStanding?: 'best' | 'avoid' | 'too-new' | 'even';
  /**
   * Its engine or gearbox where the model first had it this year, on at least
   * half the year's versions (services/year-changes.ts).
   */
  newThisYear?: Array<'engine' | 'gearbox'>;
  /** Each vehicle NHTSA tested that describes this car, where its ratings are matched. */
  nhtsaTests?: NhtsaRating[];
  /** Its model's place on Équité's list of Canada's most stolen vehicles, where it is on it. */
  theft?: TheftRank;
  /** Cars shopped against it that NHTSA rated higher, or as high with collision warning standard. */
  saferAlternatives?: SaferAlternative[];
  /** The day each set of government records was fetched: "2026-10-20". */
  recordDates?: {
    recalls?: string;
    complaints?: string;
    investigations?: string;
    bulletins?: string;
    ratings?: string;
  };
}
