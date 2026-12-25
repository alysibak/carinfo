# CarInfo

A full-stack car discovery and comparison platform. **Specs-first** — EPA fuel economy, engine, emissions, and safety (when available) — with clearly labeled **estimated** market value, running cost, and TCO analytics.

- **About 36,800 vehicles** (1995–2027) across **91 makes**: EPA's catalogue, and some 600 cars sold in Canada that EPA never rated, from Natural Resources Canada
- Primary data: [EPA FuelEconomy.gov](https://fueleconomy.gov)
- Secondary: NHTSA crash tests, complaints and investigations; Transport Canada recalls and measurements; EPA Test Car List horsepower; heuristic valuation
- Costs in Canadian dollars for any province, **Ontario** by default
- In English and French (see [English and French](#english-and-french))

---

## Table of contents

1. [Quick start](#quick-start)
2. [What you get](#what-you-get)
3. [Data coverage](#data-coverage)
4. [Data model](#data-model)
5. [Build the database](#build-the-database)
6. [Enrichment system](#enrichment-system)
7. [Taxonomy & fuel-type correction](#taxonomy--fuel-type-correction)
8. [NHTSA crash ratings](#nhtsa-crash-ratings)
9. [API reference](#api-reference)
10. [Routes & pages](#routes--pages)
11. [Navigation & user flows](#navigation--user-flows)
12. [Shortlists](#shortlists)
13. [Front page presets](#front-page-presets)
14. [Front page](#front-page)
15. [Car page](#car-page)
16. [Compare page](#compare-page)
17. [Find a car in 3 questions](#find-a-car-in-3-questions)
18. [Garage & sharing](#garage--sharing)
19. [Spec glossary](#spec-glossary)
20. [KeySpecs groups](#keyspecs-groups)
21. [Ownership & valuation model](#ownership--valuation-model)
22. [Similar vehicles](#similar-vehicles)
23. [Check a car](#check-a-car)
24. [Provenance system](#provenance-system)
25. [Missing-data policy & labels](#missing-data-policy--labels)
26. [Search engines and link previews](#search-engines-and-link-previews)
27. [Shared code between client and server](#shared-code-between-client-and-server)
28. [English and French](#english-and-french)
29. [Where things are](#where-things-are)
30. [Deployment](#deployment)
31. [Scripts reference](#scripts-reference)
32. [Dependencies](#dependencies)
33. [Testing](#testing)
34. [Client bundle](#client-bundle)
35. [Known limitations](#known-limitations)
36. [Outstanding work](#outstanding-work)
37. [Git & deployment notes](#git--deployment-notes)
38. [License](#license)

---

## Quick start

Requires **Node 24** (see `.nvmrc`; 22 also works) and npm.

```bash
npm ci
npm run dev          # client :3000, server :5000 (Vite proxies /api)
```

Production locally:

```bash
npm run build        # server, prebuilt cars-ready.json, client, sitemap
npm run start        # Express serves the API and the built SPA on :5000
```

Before pushing, run what CI runs:

```bash
npm run verify           # lint + typecheck + unit tests
npm run format:check
npm run validate:data    # corpus invariants over cars-ready.json
npm run test:e2e         # Playwright: trust path + axe accessibility sweep
```

The Postgres-backed suites (accounts, billing webhook) run when `TEST_DATABASE_URL`
points at a scratch database and skip otherwise.

---

## What you get

| Data                                                                   | Source              | In UI            | Notes                        |
| ---------------------------------------------------------------------- | ------------------- | ---------------- | ---------------------------- |
| MPG/MPGe, engine, drive, transmission, CO₂, annual fuel cost, EV range | EPA FuelEconomy.gov | Verified         | In `cars.json`               |
| GHG score, barrels/yr, 5-yr fuel savings, PHEV dual-mode               | EPA `vehicles.csv`  | Verified         | `epa-enrichment.json`        |
| Rated horsepower                                                       | EPA Test Car List   | Verified         | `horsepower-enrichment.json` |
| EV horsepower (no test-car match)                                      | Manufacturer, by trim | **Est.**       | `ev-power-estimates.ts`      |
| Crash-test stars and safety technology                                 | NHTSA               | Verified         | `nhtsa-ratings.json`, where a test describes the car |
| Recalls                                                                | Transport Canada    | Verified         | `recalls-canada.json`        |
| Complaints, investigations, makers' bulletins                          | NHTSA               | Verified (U.S.)  | `complaints.json`, `investigations.json`, `bulletins.json` |
| Length, width, height, wheelbase, curb weight                          | Transport Canada    | Verified         | `canadian-specs.json`, 80% of cars |
| Torque, seats, towing                                                  | Makers' spec sheets | Curated          | `curated-maker-specs.json`, 129 models by hand |
| Market value, running cost, TCO, resale                                | Depreciation model  | **Est.**         | CAD, by province             |
| Predicted 0–60                                                         | HP/weight heuristic | **Est.**         | `predictZeroToSixty()`       |
| Shopping segment, ownership profile                                    | Taxonomy rules      | **Est.**         | `vehicle-taxonomy.ts`        |
| Real 0–60, top speed                                                   | No open source      | Omitted          | Compare hides empty rows     |
| Listing photos                                                         | Wikimedia Commons   | When matched     | ~63% after year-borrow; else body-type illustrations |

---

## Data coverage

### Database totals

Counted in December 2026. The weekly refreshes move them; `GET /api/cars/stats/overview` gives today's.

| Metric                                  | Count                             |
| --------------------------------------- | --------------------------------- |
| Vehicles listed                         | 36,779 (EPA repeats 464 more, which open by ID alone: `utils/twin-listings.ts`) |
| From EPA / from NRCan                   | 36,177 / 602                      |
| Year range                              | 1995–2027 (2027 partial: 843)     |
| Makes                                   | 91                                |
| With rated horsepower                   | 31,682 (86%)                      |
| NHTSA vehicles tested                   | 12,982 (2011–2027)                |
| With NHTSA overall stars                | 10,185 (28%; 49% of 2011 and newer) |
| With Transport Canada's measurements    | 29,385 (80%)                      |
| With a photo                            | 23,312 (63%)                      |
| Turbocharged / supercharged             | 11,756                            |

### Body style breakdown

As the site shows them, after the taxonomy below corrects EPA's classes:

| Body style  | Count  |
| ----------- | ------ |
| suv         | 10,991 |
| sedan       | 10,955 |
| truck       | 4,144  |
| coupe       | 3,828  |
| convertible | 2,469  |
| hatchback   | 1,566  |
| wagon       | 1,346  |
| van         | 901    |
| minivan     | 579    |

### Fuel types

Stored in `cars.json` as EPA classifies them (`scripts/reconcile-fuel-types.ts`
re-derives them from EPA's `vehicles.csv`): gasoline, diesel, hybrid, plug-in
hybrid, electric, hydrogen, and natural gas (dedicated CNG, e.g. the Civic GX).
Bi-fuel and flex-fuel vehicles are gasoline, since their EPA figures are
gasoline figures. Mild hybrids (EPA's atvType "Hybrid" with "Mild Hybrid" in
the engine notes: 12-48 V motors that assist but never drive the car, 861
records from Audi S8s to Ram eTorques) are listed by their fuel with
`engine.mildHybrid`, so "hybrid" means a full hybrid; EPA also calls the Lexus
UX 250h "Mild Hybrid", and its Ni-MH pack keeps it a hybrid. The runtime rules in `fuel-type-inference.ts` remain as a
second line of defense and agree with EPA on every record (a test pins that).

### Field coverage in raw `cars.json`

| Field                | Records |
| -------------------- | ------- |
| trim                 | 37,245  |
| engine.configuration | 31,428  |
| engine.aspiration    | 11,794  |
| transmission.speeds  | 23,524  |
| countryOfOrigin      | 37,245  |
| epa.co2              | 19,240  |
| epa.charge240Hours   | 2,216   |
| epa.charge120Hours   | 1       |

Horsepower, EPA's extras, crash ratings, measurements, photos and values are not
in it: the build joins them on (see [Enrichment system](#enrichment-system)).

### Vehicle ID format

Slug derived from EPA record, e.g. `acura-nsx-1995-nsx-2mode-clkup-automatic-4-spd`. Each `id` is unique per EPA configuration (trim/transmission variant).

### Data files

All in `server/data`. "Refreshed by" names the workflow in `.github/workflows` that keeps a file current.

| File                                                                      | Keyed by             | Contents                                                          | Refreshed by               |
| ------------------------------------------------------------------------- | -------------------- | ----------------------------------------------------------------- | -------------------------- |
| `cars.json`                                                               | `id`                 | Every car, from EPA and NRCan                                     | `epa-refresh`, weekly      |
| `epa-enrichment.json`                                                     | `epaId`              | GHG, barrels, PHEV modes, EV kWh, range, charge times, interior room | `epa-refresh`, weekly   |
| `horsepower-enrichment.json`                                              | `epaId`              | EPA test-car rated HP                                             | By hand (`build-horsepower`) |
| `curated-maker-specs.json`                                                | model                | Torque, seats, towing, engine ratings, each with its page         | By hand                    |
| `nhtsa-ratings.json`                                                      | tested vehicle       | Stars, rollover risk, safety technology                           | `public-data`, weekly      |
| `canadian-specs.json`                                                     | measured vehicle     | Transport Canada's sizes and curb weights                         | `public-data`, weekly      |
| `recalls-canada.json`, `complaints.json`, `investigations.json`, `bulletins.json` | model line and year | Transport Canada's recalls; NHTSA's complaints, investigations and makers' bulletins | `public-data`, weekly |
| `vehicles.json`                                                           | kind, make, model    | Recalls for heavy-duty pickups and vans, car seats and tires      | `public-data`, weekly      |
| `recalls-canada-fr.json`                                                  | recall number        | Transport Canada's own French of every notice in those two        | `public-data`, weekly      |
| `vehicle-info.json`                                                       | page address         | What Wikipedia says of the heavy-duty models and their makers     | `vehicle-info`, monthly    |
| `car-photos.json`                                                         | car                  | Commons photos of each car's own model year                       | `car-photos`, monthly      |
| `cars-ready.json`                                                         | `id`                 | All of a car's figures joined: what the server loads              | Built (`build-runtime-db`), gitignored |
| `raw/`, `public/`                                                         | —                    | What the scripts download                                         | Gitignored                 |

Statistics Canada's pump prices are a module, `src/config/pump-prices.ts`, since the browser's calculator uses them too.

---

## Data model

Types live in `server/src/types/car.types.ts`; the client's `car.types.ts` re-exports them.

### `CarSpecs` — core vehicle record

| Field                   | Type                   | Notes                                                                                                                                                                                                                                                                         |
| ----------------------- | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                    | string                 | Unique slug                                                                                                                                                                                                                                                                   |
| `make`, `model`, `year` | string/number          |                                                                                                                                                                                                                                                                               |
| `trim`                  | string?                | EPA trim slug (cleaned for display)                                                                                                                                                                                                                                           |
| `countryOfOrigin` | string? | The brand's home country |
| `epaId`                 | number?                | EPA `vehicles.csv` id                                                                                                                                                                                                                                                         |
| `provenance`            | `Provenance`           | Per-field source map                                                                                                                                                                                                                                                          |
| `vehicleCategory`       | `car\|suv\|truck\|van` | Computed                                                                                                                                                                                                                                                                      |
| `shoppingSegment`       | `ShoppingSegment`      | Computed                                                                                                                                                                                                                                                                      |
| `ownershipProfile`      | object?                | Label, tags, bestFor                                                                                                                                                                                                                                                          |
| `runningCostCad`        | number?                | Yearly running cost (energy, insurance, maintenance, tires, registration), CAD, Ontario baseline, for sorting; absent for hydrogen cars and cars the site does not value |
| `engine`                | object                 | displacement, hp, torque, fuelType, cylinders, configuration (the layout, "V6", "Flat-4", "W12", "Rotary", from the engine family by `utils/engine-layout.ts`: EPA records only a count, and the count alone made every six an "I6"), aspiration, `horsepowerBasis` (`manufacturer` for our manufacturer and EV motor ratings, `sibling` for a copy from the same engine in the same model), `mildHybrid` (a 12-48 V mild hybrid, listed by its fuel) |
| `performance` | object? | zeroToSixty, topSpeed, quarterMile: always empty, as no open source has them (0–60 is predicted) |
| `dimensions` | object? | Always empty: `size` holds what Transport Canada measured |
| `fuelEconomy`           | object                 | city, highway, combined                                                                                                                                                                                                                                                       |
| `epa`                   | object?                | co2, annualFuelCost, rangeMiles, kWhPer100Mi, charge times, vClass, ghgScore, fuelSavings5yrUsd, barrelsPerYear, phev                                                                                                                                                         |
| `transmission`          | object                 | type, speeds, description. EPA's `AV` and `AV-S7` codes are CVTs (the number is the simulated steps a select shift offers), read as `cvt` at load; `speeds` keeps the step count                                                                                              |
| `driveType`             | FWD/RWD/AWD/4WD        |                                                                                                                                                                                                                                                                               |
| `bodyStyle`             | BodyStyle              | May be corrected from EPA VClass                                                                                                                                                                                                                                              |
| `safetyRating` | object? | NHTSA's overall, frontal, side and rollover stars, its rollover risk, and the ids of the tests |
| `price`                 | object?                | msrp, min, max, isEstimated, confidence                                                                                                                                                                                                                                       |
| `size` | object? | Transport Canada's length, width, height, wheelbase (cm) and curb weight (kg), each as lowest and highest |
| `safetyTech` | object? | Stability control, collision warning, lane departure warning: standard or optional, as NHTSA lists them |
| `seats`, `towingCapacityLb` | number? | From the maker, where transcribed |
| `photo` | object? | A Commons photo, its page, author and licence; `otherYear` where it shows another year of the generation |
| `productionYears`       | object?                | start, end                                                                                                                                                                                                                                                                    |

### `CarDashboard` — dossier API response

| Field               | Description                                                                                                                                                                                                                                       |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `car`               | Enriched, normalized `CarSpecs` with display price                                                                                                                                                                                                |
| `segmentCount`      | Cars in its shopping segment                                                                                                                                                                                                                        |
| `ownership`         | Full `OwnershipEconomics`                                                                                                                                                                                                                         |
| `dealRating`        | Always `null` (disabled)                                                                                                                                                                                                                          |
| `annualRunningCost` | low/high/mid or null                                                                                                                                                                                                                              |
| `tco5Year`          | low/high/mid or null                                                                                                                                                                                                                              |
| `evCharge`          | charge120/240, kWh/100mi, range (EV/FCEV)                                                                                                                                                                                                         |
| `fieldProvenance`   | Merged provenance for analytics fields                                                                                                                                                                                                            |
| `zeroToSixty`       | `{ value, method: 'actual'\|'predicted', confidence }`                                                                                                                                                                                            |
| `competitiveClass`  | The class it is shopped in (`"Compact SUV"`), from `utils/competitive-sets.ts`, with a second that qualifies it where it has one (`"Full-size luxury SUV · Off-roader"`, `"Midsize SUV · Three-row SUV"`); absent for the ~1% of listings in none |
| `generation`        | The model's generation, from `utils/generations.ts` (`"E46 · 4th generation (1999–2006)"`, `"2nd generation (2005–2015)"`), for about 30% of listings. Told by name and engine where the year alone would be wrong: the Ram 1500 Classic sold beside the new truck, the two 3 Series of 2006. Absent where those don't tell (a 2004 F-150 with the 4.6 L V8) |
| `enginePosition`    | `"mid"` or `"rear"` from `utils/engine-position.ts`; absent for front-engined and electric cars                                                                                                                                                   |
| `recalls`, `complaints`, `investigations`, `bulletins` | The model year's records, with `recordDates` for the day each set was fetched; absent where the model is not matched to them |
| `yearStanding`, `complaintRank`, `newThisYear` | How this year compares with the model's others |
| `theft`, `saferAlternatives`, `nhtsaTests`, `modelPage` | Its place on Équité's most-stolen list; rivals NHTSA rated higher; the tests behind its stars; its model's page |
| `classComparison`   | The car against its class (`utils/class-comparison.ts`): rivals in its first competitive set within a model year either side, one median per model line (the search's one-per-model key), for fuel use (L/100 km; kWh/100 km against EVs only), running cost, value and power; absent with fewer than three rival lines |

### Enums

**FuelType:** `gasoline` · `diesel` · `electric` · `hybrid` · `plug-in hybrid` · `hydrogen` · `natural gas`

**BodyStyle:** `sedan` · `suv` · `coupe` · `convertible` · `hatchback` · `wagon` · `truck` · `van` · `minivan`

**ShoppingSegment:** `hot-hatch` · `sport-compact` · `sport-sedan` · `muscle` · `sports-car` · `supercar` · `luxury` · `mainstream` · `utility` · `ev` · `truck`

**ProvenanceSource:** `epa` · `nrcan` · `nhtsa` · `estimated` · `curated`

---

## Build the database

### Typical full rebuild

GitHub keeps the data current by itself (below); this is for starting over.

```bash
npm install

# 1. EPA's cars (~30s) → server/data/cars.json
npm run build-verified-db --workspace=server

# 2. The Canadian cars EPA never rated: step 1's file holds EPA's alone
npm run import-nrcan --workspace=server

# 3. EPA's extra figures → epa-enrichment.json
npm run build-enrichment --workspace=server

# 4. Everything joined → cars-ready.json, which the server loads
npm run build-runtime-db --workspace=server
npm run validate:data
```

**Restart the dev server** after rebuilding.

### Refresh on GitHub (`.github/workflows/epa-refresh.yml`)

Every Monday, and on demand from the Actions tab, GitHub's runners add the cars EPA has listed since the last refresh (`backfill-epa-variants`), refresh the Canadian cars from NRCan (`import-nrcan`), check fuel types against EPA, rebuild enrichment and run the tests. It also writes the model-year constants from the data (`update-model-years`: the first and newest model years, and the newest with a full lineup of 1,000 listings or more). What a new year leaves to a person is which models changed generation: cars newer than `GENERATIONS_THROUGH` (`utils/generations.ts`) name none, and the report says so. When the data changed, the result is force-pushed to the `epa-refresh` branch with `epa-refresh-report.txt` (what was added and left out, by model) and the EPA file it read (`server/data/raw/vehicles.csv.gz`), for a look; and the site's files (`cars.json`, `epa-enrichment.json`, `model-years.ts`) go on `main` once they pass the data checks (`check-site-data`: a file that will not read, is older, or lost more than 2% of its records stays main's), `validate:data` and the server tests (`.github/actions/land-on-main`). When nothing changed, no branch is made and the report is in the run's summary.

### Car photos (`.github/workflows/car-photos.yml`)

Monthly, and whenever its scripts change, GitHub's runners run `build-car-photos`. Commons' car photos are mostly named year first ("2021 BMW M3 Competition ... Front.jpg"), so for each make and model year it lists the files named for that year, and picks for each car one of its own model year, make, model, body and version (`server/scripts/lib/year-photos.ts`): not another model or line of the make (a Grand Cherokee for a Cherokee, a Range Rover Sport for a Range Rover), not a variant that looks different (a Raptor, a Carrera 4, an EV), not the inside or a part of the car, a race car, a crash test or a conversion. It also takes only a car sold in North America: Commons says where many photos were taken, and names and categories say more (a British plate or dealer's listing, a European engine, an American date). A photo known to be of another market's car is never taken; in a year the model changed generation (by Wikipedia's generations, which it also collects), and for names that are another car abroad (a European Ford Fusion), only one known to be North America's is. A car with no such photo has none: the site never shows another year's or another market's photo in its place. Only photos on Wikimedia Commons are kept, with their author and licence, which the car page credits. A photo the last run had that this run's listing did not see stays, once Commons confirms the file is still there with a licence: Commons' search fails now and then, and one run's came back empty for 36 makes' model years, which cost 600 cars their photo. The result goes to the `car-photos` branch, for a look, and on `main` once it passes the data checks, like the EPA refresh.

### `build-verified-database.ts`

- Downloads EPA's current `https://fueleconomy.gov/feg/epadata/vehicles.csv` on every run (`--offline` reads the copy saved in `server/data/raw/`, which lacks any car EPA added since)
- Row mapping lives in `scripts/lib/epa-row.ts`, shared with the backfill below
- Maps EPA `VClass` → bodyStyle (sedan, suv, truck, wagon, minivan, van, coupe); EPA's
  "Special Purpose Vehicle" class (most 1990s–2000s SUVs and minivans) is read from the
  model name, and hearse, limousine, livery, taxi and postal conversions are left out
- Keeps one listing per configuration (`configurationKey`: engine, aspiration, fuel, drive,
  transmission). The first listing for a make-model-year-trim keeps the plain ID; another
  engine with the same transmission gets EPA's row ID appended (`…-epa41953`)
- Records turbo/supercharger (`engine.aspiration`) from EPA's flags
- Includes next model year's early certifications (years up to the calendar year + 1)
- Infers fuel type from EPA `fuelType`, `atvType`, `fuelType1`
- Estimates MSRP via `estimatePriceMsrp()` when not in EPA
- Holds EPA's cars alone: run `import-nrcan` after it

```bash
npm run build-verified-db --workspace=server
```

Flags: `--limit=N`, `--offline`

### `build-horsepower-enrichment.ts`

Downloads per-year EPA Test Car List CSVs to `server/data/raw/test-car-data/`, matches by make + engine + carline → `horsepower-enrichment.json`.

```bash
npm run build-horsepower --workspace=server
```

Flags: `--from=2010 --to=2026`, `--offline`, `--refresh`

**Re-run it.** The committed file predates three fixes. Its third matching tier accepted any engine with the same cylinder count when a listing's own engine was untested, so untested engines took a sibling's rating (2013 F-150 5.0 at the 6.2's 415 hp); the tier now tolerates only displacement rounding (±0.15 L). Its last tier took any same-make test car with the same engine size, even one that was plainly another model on file (the 2010 F-150 and Expedition 5.4 at the supercharged Mustang GT500's 540 hp); it now skips those. And the 7,547 listings restored from EPA's data in 2026 have no rating yet. A rebuild in October 2026 (with the 489 listings EPA had added) was not committed: it fixed some ratings (2008–10 Cayenne GTS at 405 hp, not 500 or 225) but broke others (a 2007 Cayenne 3.6 at 415, a 2009 Sport Trac V8 at 248) and moved about 420 existing cars, so it needs a review of its own; the weekly refresh leaves the file alone. Until the file is rebuilt, the runtime drops a rating that two engines of one model and year share (`dropRatingsSharedAcrossEngines`, 102 listings), a turbo rating that merely repeats the non-turbo sibling's (`dropInductionMismatchedHorsepower`, 118), and a rating out of line with the same engine's adjacent model years (`dropYearOverYearOutliers`, 42: a 2008 Titan at 417 hp between 305 and 317, a 2019 Corvette at the ZR1's 638), and a rating no engine of that size and induction makes (`dropImplausibleOutput`, 144: a naturally aspirated engine outside sports cars and luxury makes above 94 hp a litre, such as a 2014 F-150 5.0 at 600 hp, or a turbo from 2008 on below 70, such as a Lexus NX 300 at 112), so those read "not on file" rather than wrong. For best-selling engines the matcher got wrong, `utils/horsepower-corrections.ts` sets the manufacturer's rating (2,569 listings: hybrids and plug-in hybrids at their system output, as makers rate them (a RAV4 Prime read 203 hp for 302, a Wrangler 4xe 270 for 375, a Volvo T8 312 for 455, an SF90 770 for 986), where the test-car list gives the engine alone (a Prius read 96–98 hp for 121–134, a RAV4 Hybrid 176 for 219, an Accord Hybrid 146 for 204, a Tucson, Santa Fe or Sorento Hybrid 177 for 226–231, a Fusion or MKZ Hybrid the 2.0 EcoBoost's 240 for 188), which the segment rules do not read as a sporting engine in a four-door; the 2000–06 Golf GTI 1.8T and Golf TDI, which read the eight-valve 2.0's 115 hp; Porsche's 718 by trim, whose 2.0 turbo base car read the GTS's 361 hp and whose naturally aspirated 4.0 EPA sometimes flags as turbocharged; GM's full-size trucks and SUVs, whose 5.3 and 6.2 V8s and 3.0 Duramax were mostly unrated or off by 5-65 hp, Ram's Pentastar and Hemi, Toyota's i-Force Max hybrids at their system ratings; every 2017–22 CR-V turbo read the CR-V Hybrid's 143 hp engine rating instead of 190, Mazda's 2.5 read 207 instead of 186–191, Hyundai and Kia's 2.5 read 236–241 instead of 191, the STI read the WRX's 268, and the F-150's 5.0 the Raptor R's 650). `utils/maker-ratings.ts` carries the makers' US ratings further, to engines the file never matched or matched to another engine (8,809 listings in all now carry a maker's figure). An October 2026 audit of the whole catalogue (a supercharged or turbo engine at its plain sibling's figure or the reverse, a figure out of line with the same engine the years either side, a performance trim at the plain car's rating) added its own rows, first in the list: the 2008–10 Cayenne GTS read the Turbo's 500 hp, then 225 (405), the 2009–10 Jetta and CC 2.0 TSI the TDI's 140 (200), the 2011–13 Grand Cherokee and Durango 3.6 215 (290), the 2010–13 supercharged Range Rovers the 5.0's 375 (510), the 2009–10 XC70 T6 the 3.2's 235 (281), Buick's and Pontiac's 3800 V6s each other's figures, the 2004–07 STI the WRX's (EPA files both as "Impreza AWD"; the STI's manual has six speeds). The Canadian models NRCan rates (its files give no power) and listings too new for the test-car file take their makers' figures there too. Performance cars fared worst: every 2017–24 Camaro SS read 553 hp for 455, a 2019–23 Charger R/T the Scat Pack's 485 for 370, a 2017–19 Charger Hellcat the 392's 485 for 707, a C7 Corvette Z06 the Stingray's 455 for 650, an F90 M5 the M550i's 455 for 600, a 991 911 GTS the Carrera's 350 for 430 and a GR86 264 for 228; whole lines had no figure, such as every 2015–21 Volvo (EPA names them only by drive, so the supercharger flag tells a T5 from a T6), the 2011–20 Mustang GT and the Genesis V8s. Older best-sellers are covered too (the F-150, Explorer V8, Mustang, Camaro, Camry, Accord V6, Tacoma, Wrangler and GM's trucks and SUVs back to 1995, where a 2001–03 Camry V6 read the 2004 car's 210 hp and a 2001–04 Mustang GT 313), which took rated listings from 89% to 98% of 2015-on cars, 82% to 92% of 2005–14 ones and 47% to 57% of 1995–2004 ones. A row can hold a test (`when`) where one engine came in two tunes the name does not show: a 2010–15 Camaro SS made 426 hp with the manual and 400 with the automatic. Rows cover the years either side of a model change too, since the sibling fill below would otherwise copy a figure across generations (a 2018 A8 L took the 2019 car's 453 hp for 435). Fuel-cell cars (Mirai, Nexo, Clarity) are rated by their motor, as EVs are.

### `build-content-enrichment.ts`

Reads `vehicles.csv` columns:

- `ghgScore`, `youSaveSpend`, `barrels08` → GHG, 5-yr savings, barrels/yr
- PHEV: `comb08`, `combA08`, `city08`, `cityA08`, `highway08`, `highwayA08`, `rangeA`, `charge240`, `phevComb`
- EV: `comb08`, `city08`, `highway08`, `combE`, `range`, `charge120`, `charge240`
- `pv2`/`pv4`/`hpv`, `lv2`/`lv4`/`hlv` → passenger and luggage room, by body
- `fuelType` → whether it takes premium, so its fuel is costed at premium's price

Writes `epa-enrichment.json`.

### `import-nrcan.ts` (Canadian cars EPA never rated)

Natural Resources Canada rates every car sold in Canada, so it has the ones EPA never saw: models built for Canada (Acura 1.6EL, 1.7EL and CSX, Chevrolet Orlando, Pontiac Firefly, Sunrunner and Pursuit, Mercedes A 250 and B-Class, Nissan Micra and X-Trail, VW City Golf and City Jetta, smart fortwo CDI, Kia EV4), years a model stayed on sale here after it left the US (2016 Venza, 2014–17 Rondo, 2013–14 Trax, 2007–09 Montana SV6, 2022 CX-3, 2024 MX-30, 2020 e-Golf) and Canadian names (Kia Magentis for the Optima, Mitsubishi RVR for the Outlander Sport, Nissan Qashqai for the Rogue Sport, Chrysler Grand Caravan for the Voyager, the Chrysler-badged Intrepid and Neon). NRCan's files also repeat most of EPA's catalogue under other spellings ("A8L", "TJ" for the Wrangler, "C1500 Silverado"), so only the models listed in `scripts/lib/nrcan.ts` are imported, each checked against `cars.json`; a row EPA has since listed is skipped and reported. It also fills model years EPA's file is missing though NRCan has them, 88 listings in October 2026: the 2026 GR86, the 2023 Range Rover and Range Rover Sport, the 2026 Cayenne Electric, 2025 911 GT3s, 2023 EQE and EQB, 2024 and 2026 VinFast VF8s, 2026 INEOS Grenadiers, and plug-in hybrids from the Lexus NX and RX 450h+ to the Ferrari 296. And it fills engines EPA's file is missing for models it lists (`missingEngine` entries, checked engine by engine: size, cylinders, plug-in or diesel), 91 listings: EPA's 2024 file left out most of the plug-in hybrids its 2023 and 2025 files have (X3 xDrive30e, X5 xDrive50e, Escape and Niro plug-ins, Mercedes-AMG's E Performance cars, Volvo's S90 and V60 T8), its file has none of Mercedes' 350 BlueTEC diesels, and it lacks the 2024 G70 3.3T, the 2026 Panamera GTS and E-Hybrids, the 2026 Prius and RAV4 plug-ins and the 2020 718s but the Spyder and GT4. Engines only Canada had come in the same way: the CX-5's and CX-30's 2.0, the 2022–23 Rogue's 2.5, the 2024 Trailblazer's 1.2, a V6 C 250 4MATIC, the GLE 550, a gasoline Tonale, the 2014 Fit and the 2015 ILX Hybrid. Before 2023, every NRCan row from 1995 to 2022 was matched against EPA's by name and by engine and fuel use; the real gaps it found are in too (88 listings): model years EPA's file has none of (every 1995–97 Bentley, the 2002 Azure and Continentals, the 2002 Corniche, the 1997 XK8 and XJR, the 1997–98 Prowler, the 2007 Alpina B7, the 2010 SL63, the 2015 ML550, the 2014–16 E 250 BlueTEC, the 2017 Revero, the 2022 I-Pace), years Canada had early or longer (2014 4C, 1999 X5 and Z8, 2012 X1, 2010 B4000) and models only Canada had (the 1995 and 2001–05 320i, the 2007–11 323i, the E 280 and S 450 4MATIC, Suzuki's Swift+, the Transporter and the 1996 EuroVan). NRCan's 2015 S 400 4MATIC row is left out: it gives the 3.0 V6 car a 4.7-litre engine. The other flagged rows are NRCan's names for cars EPA lists ("K1500 Avalanche", "Jeep TJ", the Ford-badged Cougar). Each of those entries names EPA's spelling of the model, so it retires on its own once EPA lists the year, and a year from NRCan takes EPA's spelling of the name where it differs only in spacing ("GR 86" for "GR86", "S580e 4matic" for "S 580e 4MATIC Sedan"). Plug-in hybrids store gas-mode figures as their fuel economy and electric range and MPGe in `epa.phev`, as EPA's do after enrichment.

Its figures are stored in EPA's units (L/100 km as mpg to a tenth, so the litres survive the trip back; Le/100 km as MPGe; g/km as g/mi) and credited to `nrcan`, which the site shows as an "NRCan" chip. IDs follow EPA's pattern with `-ca` at the end. Re-running replaces the Canadian listings with NRCan's current figures and never touches an EPA listing; run it after `backfill-epa-variants`.

```bash
npm run import-nrcan --workspace=server -- [path/to/folder] [--dry-run]   # downloads from open.canada.ca unless given a folder
```

### Public records (`.github/workflows/public-data.yml`)

Every Tuesday, `fetch-public-data.ts` downloads NHTSA's crash tests, complaints, investigations and makers' bulletins, Transport Canada's recalls and measurements, Statistics Canada's pump prices and NRCan's ratings; what it fetched goes to the `public-data-files` branch. Six scripts then build the site's files from it: `build-nhtsa-ratings`, `build-canadian-specs`, `build-safety-records` (recalls, complaints, investigations, bulletins), `build-vehicles`, `build-french-notices` and `build-pump-prices`. Each part runs on its own, so one source being down leaves the others, and a file older or more than 2% smaller than `main`'s is held back (`check-site-data`).

Recalls, complaints, investigations and bulletins are filed under the site's own model names (`modelLineKey` in `car.service.ts`). After renaming a model, rebuild them from the last download, or its cars show no recalls until Tuesday (a test in `safety-records.service.test.ts` fails until then):

```bash
git fetch origin public-data-files
git archive FETCH_HEAD server/data/public | tar x
cd server && npx tsx scripts/build-safety-records.ts && npx tsx scripts/build-french-notices.ts
```

### The live site (`.github/workflows/live-watch.yml`)

After each production deploy, and every four hours, the live site is opened in Safari's engine on an iPhone and in Chrome on a phone and a computer (`e2e/live`). A failure opens an issue, or adds to the one open; the next good run closes it.

---

## Enrichment system

**Where:** `joinCars()` in `server/src/services/car.service.ts`. The build runs it and writes the result to `cars-ready.json` (`build-runtime-db`), which the server loads as it is; without that file (a fresh checkout), the server runs it on `cars.json` as it starts, which takes several seconds.

1. One spelling for each make and model (`unifyMakeSpelling`, `unifyModelSpelling`): EPA filed a 2026 MINI as "Mini", and a 2009 Nissan as "370z" beside the 2010–20 "370Z". Model spellings years apart are left alone, since they name different cars (the 2002–09 TrailBlazer, the 2021 Trailblazer).
2. Photos (`withCarPhotos`), then per car `enrichCar()` (`services/content-enrichment.ts`): EPA's extra figures; EV and plug-in economy put right (`cars.json` holds kWh/100 mi in `combined`); test-car horsepower (`provenance: 'curated'`), or the maker's motor rating for an EV or fuel-cell car (`'estimated'`); torque, seats and towing from makers' sheets.
3. `normalizeCarRecord()`: fuel type, body, drive, the trim EPA leaves out, hydrogen's cost.
4. Horsepower checked across the whole catalogue (`cleanCorpusHorsepower`): impossible and shared ratings dropped, gaps filled from the same engine.
5. NHTSA's crash tests and Transport Canada's measurements, matched by model line, year, body and drivetrain.
6. An ID of its own for each car (`ensureUniqueIds`), and running costs, so a search can sort by them.
7. Listings EPA gives twice, alike in every figure shown, marked with the one that stands for both (`markTwinListings`): a twin opens by its ID, and no list, search or count holds it.

---

## Taxonomy & fuel-type correction

### `vehicle-taxonomy.ts`

**Drive:** a name that says all-wheel drive (`4matic`, `xDrive`, `quattro`, `AWD`) wins over a two-wheel-drive record, as do Land Rovers and the first X5 (`correctDriveType` in `utils/car-normalize.ts`): EPA recorded a 2011 ML350 and R350 4matic, a 2000 X5 and a 2014 Range Rover Sport as rear-wheel drive.

**`canonicalizeDisplayModel()`** — disambiguates EPA slugs (Golf GTI vs Golf, Civic Type R, Cooper S, WRX, etc.). EPA files the Golf and GTI under one base model ("Golf/GTI"), so every trim slug reads "golf-gti": the GTI is told apart by EPA's model name ("GTI", "GTI VR6"), not the slug, which had made 21 Golf TDIs and 2.5-litre Golfs into 200 hp GTIs.

**`inferBodyStyle()`** — corrects the body EPA's class gives. EPA files cars by size and weight, not by shape, so a body the name does not say arrives wrong: hatchbacks as sedans (Micra, Volt, CT 200h, Saab 900), coupes as sedans (330Ci, Camry Solara, Eldorado, GTO), roadsters in the two-seater class as coupes (Boxster, MX-5, S2000, Z4, SL), four-door "Gran Coupes" as coupes, coupe-SUVs (GLE Coupe, Cayenne Coupe) and soft-top SUVs as coupes and convertibles, crossovers as wagons or sedans (CX-3, EX35, RX 300), and wagons as SUVs (Magnum, PT Cruiser, HHR, the first allroad). The rules go by name, with the bodies Transport Canada's lists give and EPA's own two-door, four-door and hatchback volumes bear out. `BODY_IN_YEARS` holds the names that mean one body in some years only: the 2001–05 "Sebring" is the coupe (the sedan is "Sebring 4 Door"), the 2006–13 A3 a hatchback, the 2024–25 Charger Daytona a two-door, the 2026 Leaf an SUV. A model EPA lists once for several bodies (Rio, Accent, Focus, the 1997–98 M3) keeps EPA's, and a liftback sold as a sedan (A7, Model S, Stinger) stays one. A model EPA files in different classes from year to year keeps one body style by name: Audi's Q models, Genesis's GVs, Mercedes' GL models (their Coupes too), the Cayenne and Macan, Volvo's XC40, 60 and 90, Land Rovers, the EV6, Urus, Bentayga, DBX, Levante, Stelvio, the Jaguar Paces and the Purosangue are SUVs (a 2015–19 Q3 read as a "Compact Car" sedan, a 2025 GLC 43 Coupe as a coupe); the AMG GT 43, 53 and 63 four-doors are sedans, the V60 and V90 Cross Country wagons, the Mazda5 a minivan, the 2025-on A5 and S5 (a four-door liftback; EPA's "S5 Sport Sedan" read as a coupe) sedans, the SX4 and every Impreza five-door since 2008 hatchbacks (EPA's "Impreza Wagon", "Impreza Sport" and, since the sedan went in 2024, plain "Impreza": `awd wagon` listed a 2026 Impreza first), and the Avalanche, Escalade EXT, Explorer Sport Trac and Baja, which EPA files as SUVs, pickups. Hatchback names match the make and model only, not the id or trim slugs that repeat a base name ("ioniq-6", "yaris-manual-6-spd"), so the Ioniq 6, Mirage G4 and Yaris iA stay sedans.

**`classifyShoppingSegment()`** — rules based on fuel type, body, names, horsepower, induction and make:

| Segment         | Triggers (simplified)                                                                                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ev`            | electric or hydrogen                                                                                                                                                           |
| `truck`         | bodyStyle truck                                                                                                                                                                |
| `utility`       | suv, van, minivan                                                                                                                                                              |
| `supercar`      | two-door from Ferrari, Lamborghini, McLaren…, or R8, NSX, Ford GT, MC20                                                                                                        |
| `hot-hatch`     | GTI, Type R, ST… on a hatchback or wagon, or a hatchback with 200+ hp (not a luxury make's, nor one of EPA's "Large Cars")                                                     |
| `sport-sedan`   | WRX, Si, GLI, AMG, S/RS/M badges; or a sedan with 250+ hp that is turbocharged, makes 330+ hp or 95+ hp per litre (luxury makes need only the 250 hp, bar the ES, MKZ and RLX) |
| `luxury`        | flagships (S-Class, 7 Series, LS, CL, Genesis, K900…), then every car from a luxury make; luxury two-doors that are not sports cars (430i, E350 coupe, RC 350)                 |
| `muscle`        | Mustang, Camaro, Challenger, Firebird, GTO… with a V8 (4.5 L+ or 400+ hp)                                                                                                      |
| `sports-car`    | sports-car names and makes (911, Corvette, MX-5, Z4, AMG GT, GT-R, F-Type, Lotus…), performance badges, or a non-luxury two-door with 300+ hp                                  |
| `sport-compact` | hatchback with 195+ hp, with the same limits (most compact hatchbacks now make 150–190); two-doors with 180+ hp or a sporty badge (Civic Si coupe, Cobalt SS)                        |
| `mainstream`    | default, including family coupes (Accord, Solara) and city cars (smart)                                                                                                        |

**`ownershipProfileFor()`** — human label + tags + bestFor for sport-compact, sport-sedan, etc.

### `fuel-type-inference.ts`

Reclassifies mislabeled EPA records:

- **Hydrogen:** `isFuelCellVehicle()` patterns
- **PHEV:** name patterns (Volt, Prius Prime, T8, 4xe, etc.), gas displacement + short electric range (<50 mi)
- **BEV:** Tesla, Leaf, Model 3, Ioniq 5, etc.

### `car-normalize.ts`

- Applies effective fuel type
- Sets MPGe vs MPG labels
- Hydrogen: fuel cost from the region's posted pump price (B.C. ~$16.50/kg, HTEC), reading EPA MPGe as miles/kg; left out (not zero) where no price is posted (Ontario)
- Rounds fuel economy display values

---

## NHTSA crash ratings

**File:** `server/src/utils/nhtsa-ratings.ts`

NHTSA rates configurations, not models: "2020 Toyota Camry 4 DR FWD" and "… AWD" are separate tests. Each car takes the tests that describe its own model line, model year, body, drivetrain and powertrain, and where several do (a pickup's cabs) the lowest of each score. A car no test describes gets no stars: a rating borrowed from another body or year would be NHTSA's word on a car it never tested.

`npm run audit:nhtsa --workspace=server` lists what is matched, what is not, and why. NHTSA has tested since model year 2011 under its present method, so older cars have none.

---

## API reference

Base: `/api` (Vite proxies to `:5000` in dev; Vercel routes to `api/index.ts`)

### Endpoints

Cars (`/api/cars`):

| Method | Path | Limits | Description |
| ------ | ---- | ------ | ----------- |
| POST | `/search` | max 500/request | Filtered search |
| GET | `/search` | max 500/request | The same, CDN-cacheable and linkable |
| GET | `/search/suggestions` | max 20 | Autocomplete |
| POST | `/compare` | max 5 IDs | Batch lookup |
| GET | `/:id` | — | One car |
| GET | `/:id/dashboard` | — | Everything the car page shows |
| GET | `/:id/similar` | `?limit=6` | Similar cars |
| GET | `/:id/siblings` | — | The model year's other configurations |
| GET | `/:id/records` | — | The model year's recalls and complaints in brief |
| GET | `/:id/raw` | development only | `{ raw, enriched, normalized }`, a car at each step |
| GET | `/makes` · `/makes/:make/models` · `/makes/:make/lines` | — | Makes, and a make's models and model lines |
| GET | `/makes/:make/overview` · `/make-index` | — | A make's page; every make, A to Z |
| GET | `/models/:make/:model` · `/models/:make/:model/:year` | — | A model's page; one model year |
| GET | `/popular` | — | Canada's best sellers, with their newest year on file |
| GET | `/matchups` · `/vs/:pair` | — | Rivals to compare in one tap; two models side by side |
| GET | `/stats/overview` | — | What is on file: versions, model lines, makes, years, NHTSA coverage |
| GET | `/collections/previews` | — | First three picks of every shortlist |

Records and other vehicles:

| Method | Path | Description |
| ------ | ---- | ----------- |
| GET | `/api/vin/:vin` | VIN decode (`?year=YYYY`) |
| GET | `/api/records/recalls` · `/recalls/latest` · `/recalls/:month` | Transport Canada's recalls |
| GET | `/api/records/report` · `/report/:year` | A year's recalls by maker |
| GET | `/api/records/investigations` | NHTSA's open investigations |
| GET | `/api/problems` · `/problems/:area` | Complaints by what went wrong |
| GET | `/api/years-to-avoid` · `/years-to-avoid/:make/:model` | Model years with the most complaints |
| GET | `/api/best-used` · `/best-used/:slug` | Used cars by budget |
| GET | `/api/vehicles` · `/:kind` · `/:kind/:make` · `/:kind/:make/:model` · `/search` | Heavy-duty pickups and vans, car seats and tires |

Accounts and the site: `/api/me` (status, profile, garage, alerts, export; see [Recall alerts](#recall-alerts)), `/api/billing/checkout` and `/portal` (Pro, where Stripe is configured), `/api/alerts/unsubscribe`, `/api/cron/recall-alerts` and `/crash-digest` (Vercel Cron, with `CRON_SECRET`), `/api/stats/site` and `/visit`, `/api/client-errors`, and `/api/health` (`{ status, carsTotal, dbFound }`).

### Search

**Sort fields:** `make`, `model`, `year`, `horsepower`, `price`, `fuelEconomy`, `range`, `safety`, `evScore`, `runningCost`, `luggage`, `weight`, `relevance`

**Filters:** make, model, year, countryOfOrigin, bodyStyle, fuelType, transmission, driveType, price, horsepower, displacement, fuelEconomy, safety (NHTSA overall stars: `{ min: 5 }`; a car NHTSA has not rated never matches), safetyTech, threeRow, rangeMiles, curbWeightKg, noRecalls, theftListed, modelLine. The GET form has names of its own (`safetyMin`, `priceMax`, `weightMin`, `recalls=none`, `line`: `parseSearchQueryString` in `utils/search-validation.ts`); the search page's URL keeps `nhtsaMin`, `rows` (3 or 2) and `rangeMin` (miles).

**Natural language:** `"2024 camry"`, `"toyota rav4"` → parsed into filters (user filters win over parsed)

**Names EPA does not use** (`utils/fuzzy-search.ts`): model matching ignores hyphens and spaces (`f150`, `f 150` and `f-150` all find EPA's "F150 Pickup" and "F-150 Lightning"); lineup names resolve to the models that follow them (`3 series` → 318i…M340i, M3; `c class` → C300, AMG C43; `g wagon` → the G-Class); renamed models map to their family (`miata` → MX-5, `silverado 1500` → every half-ton Silverado). A make typo must be a near miss of a whole word of the make, so `gle` means the Mercedes GLE, not Eagle.

**Trims EPA leaves out of the name** (`utils/performance-trims.ts`): EPA files a Mustang GT as "Mustang" with a V8, a 2019+ Civic Type R as "Civic 5Dr" with a 2.0 turbo and a manual, and a 2015–21 STI as "WRX" with the 2.5 turbo. The normalizer derives a `variant` from the engine (Mustang GT/EcoBoost/GT500, Camaro SS/ZL1/Z28, Civic Si/Type R, WRX/STI, Challenger and Charger R/T/Scat Pack/Hellcat, Grand Cherokee SRT/Trackhawk, Stinger and K5 GT, Sonata N Line, Taurus SHO, Impala/Cobalt/HHR SS, Wrangler 392, Sentra SR Turbo, the C6 Corvette Z06 and ZR1 and C7 Z06 EPA filed as plain "Corvette"); titles show it and search matches it. A query ending in a trim (`mustang gt`, `civic type r`, `wrx sti`, `charger rt`) prefers cars where the trim follows the model name, so `mustang gt` is the V8 car rather than the Mach-E GT. The trim is peeled off before the make is looked for, because "STI" and "SRT" are also EPA makes.

**Body-style, fuel and drive words** become filters when the phrase is not a model name: `hybrid suv`, `mazda 3 hatchback`, `electric truck`, `awd sedan`, `minivan`. Model names that contain such words still win (`rav4 hybrid`, `bolt ev`), and a glued make splits only when the rest names one of its models (`mazda3`, but not `minivan` as MINI + "van").

**Years outside the data:** an empty search whose years are all off file returns `yearCoverage: { min, max }`, and the results page offers the same search in every year.

**Trim levels EPA does not record:** a search that finds nothing is retried without its last one to three free words, as long as what is left names a vehicle, so `honda civic ex`, `toyota 4runner trd pro` and `ford explorer limited` find the Civic, 4Runner and Explorer instead of nothing. Years, body/fuel/drive words and prices are never dropped. The response says what was set aside in `interpretation.ignored`, and the results page shows it.

**Prices:** `under 30k`, `below $25,000`, `over 40 000`, `less than 20k` filter on the estimated CAD value (an amount needs a `k`, a `$` or four digits outside the model-year range, so `civic under 2015` is not a price); `cheap`, `cheapest`, `affordable` and `budget` sort by estimated value, lowest first, within the last ten model years unless the query gives years. Both come back in `interpretation` for the page to state.

**Years, order, gearbox, engine, seats** (`utils/search-modifiers.ts`): year ranges and open ends (`2015-2018 accord`, `accord 2015 to 2018`, `rav4 2019+`, `civic since 2020`, `corvette before 2000`); `new` means the current model years unless it is part of a name (`new beetle`), and `used`, `certified`, `car` and `vehicle` are ignored; `most fuel efficient`, `best mpg` and `fastest`, `most powerful` sort by combined MPG or horsepower; `manual`, `stick shift`, `automatic`, `cvt` filter the gearbox; `4 cylinder`, `6 cylinder` the cylinder count; `v6`, `v8`, `v12`, `boxer`, `flat six`, `h6`, `straight six`, `inline 6`, `vr6`, `w12` and `rotary` the layout (`filters.layout`, from `engine.configuration`; a `v6` was any six, so BMW straight sixes led `twin turbo v6`, and now takes V6s and Volkswagen's VR6); an engine size with a decimal point (`f150 5.0`, `3.5 liter`, `2.0t`, which asks for a turbo too) the displacement, named in `interpretation.engineSize` and left out of the ranking words (`f150 5.0` had put a model named "F150 5.0L 2WD FFV GVWR>7599 LBS" first); `hemi`, `ecoboost`, `coyote`, `power stroke`, `duramax`, `ecodiesel` and `tdi` an engine family by its make and specifications (`utils/engine-families.ts`, named in `interpretation.engineFamily`: "hemi" matched a Model 3 "Premium" and a Cruze "Premier"); and `turbo`, `supercharged` the induction (after model names, so `911 turbo` stays a model); `third row`, `3 row`, `7 seater`, `8 passenger`, `seats 8` and `seating for 7` keep to minivans, passenger vans and the SUVs sold with a third row (`utils/three-row.ts`: EPA records no seating, so this is by model and year: the 2024 Land Cruiser is a two-row SUV in North America and led `7 seater hybrid`, the Santa Fe gained a third row in 2024 and the Tiguan had one from 2018 to 2024, the Highlander, Pathfinder, Sorento, Outlander and Explorer began with two rows; Lucid names the rows in the Gravity's name, and pickups, the Maybach GLS and the Wagoneer S have two), and `5 seater` or `two row` leave them out (`filters.threeRow: false`; `5 seater suv` had found one Isuzu with "5-passenger" in its name); `2 seater` keeps to EPA's two-seater class; `2 door`, `four-door` and `5 door` read doors from the name ("Wrangler 2dr", "Civic 5Dr") or else the body (coupes and convertibles two, sedans four, wagons five), and an SUV has four doors unless its name says otherwise or it is one of the two-doors named in `car.service.ts` (the Wrangler before "Unlimited" and "4dr", Explorer Sport, Defender 90, Amigo, soft-top Trackers: `2 door suv` had set the count aside), while beside a truck or van word the count is set aside; `mid engine`, `rear engine` and `front engine` keep to where the engine sits, by model (`utils/engine-position.ts`, `filters.enginePosition`: EPA records none, so "mid engine" found nothing and "rear engine" two Ferraris named "Berlinetta"; every McLaren, Lamborghini but the Urus, Ferrari's V8 berlinettas, the Boxster and Cayman, R8, NSX, i8 and the Corvette since 2020 are mid-engined, the 911 and the smart fortwo rear-engined); `rear wheel drive`, `four wheel drive`, `all-wheel drive`, `2wd`, `station wagon` and `twin turbo` read as their short forms, as do `plug in hybrid` and `fuel cell` (which found only models with those words in their names); `longest range` sorts by EPA range and `300 mile range` or `400 km range` sets a minimum. Figures with a unit set bounds, in the unit typed: `suv over 30 mpg`, `40 mpg highway`, `city mpg over 50`, `under 7 l/100km` (a ceiling in litres is a floor in MPG, and a bare figure is a ceiling), `over 100 mpge`, `300+ hp`, `hp over 300`, `200 to 300 horsepower`; a bare `300 hp` or `40 mpg` is a floor. An MPG or L/100 km bound leaves electric cars out (every EV's MPGe clears it), and a horsepower bound leaves out cars with no rating on file. A unit alone orders by it (`suv mpg`, `mustang horsepower`), as does `low fuel consumption`. Figures nothing on file records are set aside by name: `0-60 under 4 seconds` and `0 to 100 km/h` (most powerful first instead), torque in `lb-ft`, towing weights and `lightweight`. Results are ranked by the words left once figures and prices are read, so `camry over 200 hp` ranks by "camry" alone, and without the body, fuel and drive words read into filters, which every result has (`mercedes sedan` led with a 2004 "C320 4matic Sedan"); of equal scores in one year, the plainer name leads (`2004 camry` showed a Camry Solara convertible for its year, `bronco` a Bronco Sport). `honda accord vs toyota camry` searches both and takes results in turn, and names each side's base configuration in `interpretation.compareWith`, which the results page links to the compare page. A model asked for in a year it was not made (`2012 ford ranger`, `2010 tesla model 3`) shows its other years and names the runs on file in `interpretation.otherYears` (the Ranger: 1995–2011 and 2019–2026); years outside everything on file keep the `yearCoverage` notice. An empty search is also retried as one model name across makes (`hummer ev` read "hummer" as the old HUMMER make), and `lightning` covers both Ford trucks of that name.

**Kinds of vehicle** (`utils/search-modifiers.ts`): a size with a body (`compact suv`, `midsize sedan`, `full size truck`, `small suv`, `heavy duty truck`) keeps to that competitive set, mainstream unless `luxury` is said; `sports car`, `muscle car`, `supercar`, `hot hatch`, `sport sedan`, `off road` and `luxury` keep to a segment or to luxury makes. The response names the class in `interpretation.vehicleClass`. What a car is for reads as a kind too: `track car`, `fun to drive` and `driver's car` keep to sports cars and hot hatches ("track car" found the Chevrolet Tracker, "fun to drive" a Cherokee "Active Drive II"), `drift car` to rear-drive sports cars, `tow vehicle` and `truck for towing` to pickups and full-size SUVs (and say no towing capacity is on file), and `car for uber`, `lyft` or `rideshare` to sedans, hatchbacks, SUVs and minivans, cheapest to run first. When the words name a model or trim instead (`saab 9-3 sport sedan`, `cadillac xt5 luxury`), the empty search is retried with the words as words; `premium`, `big` and `large` are read only where they cannot be a trim (`outback premium`, `ram big horn`).

**Everyday words:** words with no search meaning are dropped (`for`, `the`, `my`, `for sale near me`: "for" was read as a prefix of Ford); judgements no data on file can make (`best`, `reliable`, `good`, `roomy`, `for dogs`, `for tall people`, the `work` in `work truck`), uses (`road trip`, which matched a Buick Roadmaster, and `delivery`, which emptied `delivery van`), flex fuel and `e85` (EPA's flex-fuel flag is not carried into the database), words about one car for sale (`like new`, `low mileage`, `one owner`) and equipment, which no source on file records (`sunroof`, `apple carplay`, `heated seats`, `backup camera`: each emptied the search), are set aside and named in `interpretation.unmeasured`; a stop word that begins a model code stays (`lexus is 350`, `i 4`, `a 220`), and codes typed with a space are joined (`rav 4`, `id 4`); words of one or two letters match only at the start of a word (`ix` no longer finds a Matrix); `family` keeps to three-row and mid-size SUVs, minivans or mid-size cars by the body word wherever it stands (`suv for my family`); and `safest` sorts by NHTSA overall stars. `snow`, `winter` and `icy` keep to all- and four-wheel drive (`interpretation.snow`); `first car`, `teenager`, `student` and `new driver` apply the First car preset's limits where the query sets none (`config/first-car.ts`, shared with the Browse preset: under $18,000, 28 MPG or better, 2010 or newer, no hydrogen or natural gas, cheapest first); `most`, `very` and `really` left over after the orders are read are dropped (`most reliable suv` matched a Mach-E and a Montero). Price ranges read `between 20k and 30k`, `20-30k` and `20,000 to 30,000 dollars` as well as dollar-sign amounts, and `dollars`, `cad` and `grand` mark an amount (`under 25k cad` read "cad" as Cadillac, `under 20000 dollars` found nothing). `cheap to run`, `cheapest suv to own`, `lowest running cost` and `cheap insurance` sort by `runningCostCad`, each car's yearly running cost at the Ontario baseline, set when the database is built (`utils/running-cost.ts`; hydrogen cars, whose fuel has no price, carry none); a cheapest-first order or a price ceiling (`honda under 10 grand` listed a lease-only FCX Clarity) leaves out hydrogen and natural gas unless asked (`interpretation.rareFuelsLeftOut`), and `gas`, `gasoline` and `petrol` now mean gasoline. `mild hybrid`, `mhev`, `48v` and `etorque` keep to mild hybrids (`interpretation.mildHybrid`); `hybrid` alone means full hybrids and plug-ins. `dual clutch`, `dct`, `dsg`, `pdk` and `automated manual` keep to EPA's automated manuals (`interpretation.automatedManual`), which are labelled "7-Speed Automated Manual" rather than "Automatic".

**Rivals:** `cars like a camry`, `alternatives to the rav4`, `similar to a model 3` and `miata competitors` list the rivals of the base configuration of the car named (the cheapest in its newest matching year, two-wheel drive at a tie), as its page lists them (`utils/similar-vehicles.ts`), and name it in `interpretation.similarTo` with its id. The car page's six rivals link to this search ("More rivals of the 2026 Honda Civic"). Words before `like` narrow the rivals (`awd cars like a camry`, `cheapest suvs like the cr-v`), as do the request's filters; `like new` is a condition, not a comparison.

**Plain words mean what they say:** a query made only of body, fuel, drive or induction words is read as filters before any model lookup (`truck` is every pickup, not the 1990s models EPA calls "Truck"), and a word that is a whole model name is never read as a typo or prefix of a make (`beetle` found every Bentley).

**Generations** (`utils/generations.ts`): chassis codes, nicknames and generation numbers set the model years, in North American years, and are named in `interpretation.generation` ("Read as the E46 BMW 3 Series, 1999–2006"): `e46 m3`, `w204 c63`, `b8 s4`, `mk7 gti`, `c7 corvette`, `s550 mustang`, `fk8 type r`, `nd miata`, `jl wrangler`, `996`, `new edge mustang`, `bugeye wrx`, `2nd gen tacoma`, `third generation prius` ("e46 m3" and "mk7 gti" found nothing, "c7 corvette" a 2026 C8). The one on sale has no last year (`c8 corvette` is 2020 on), and BMW's M cars have codes and years of their own (`f80` is the M3 of 2015–2018). A code alone names its line (`e46` is a BMW 3 Series, `fk8` a Civic Type R, `jk` a Wrangler) unless it is itself a model's name or the rest of the query names another vehicle (`s550` stays a Mercedes, `mercedes e53` an AMG, `e85` is ethanol); a trim beside a code is that line's (`wk2 srt` is a Grand Cherokee SRT, `s550 gt` a Mustang GT); two-letter codes need the model beside them (`na miata`). Word matching reads the make, model and derived trim, not EPA's trim slug ("golf-gti-automatic" on a 2019 e-Golf put it in `gti`), and `porsche 911` covers the 2003–09 cars EPA named "Carrera 2 Coupe", "Targa" and "Turbo 4 911".

**Badges and bare trims:** a trim typed after the model also finds names with words between them (`911 gts` found only the 2011–12 "911 GTS"; it now finds the Carrera, Carrera 4 and Targa 4 GTS, newest first, and `accord sport` the 2023-on Accord Hybrid Sport) when some name begins with the phrase; badge-first names match without the badge (`g63` finds 2013–15 "G63 AMG" and 2016+ "AMG G63"; `viper` finds the 2013–14 "SRT Viper"), and a trim that names one car on its own (`gt500`, `hellcat`, `type r`, `trackhawk`, `zl1`) is searched as a trim, so `gt500` includes the 2007–14 cars EPA files as plain "Mustang". Generic trims (`gt`, `ss`, `si`, `rt`, `sti`) are not. Typo tolerance applies only when the exact words find nothing: `gt500` used to include the Mercedes G500. Searches made only of body/fuel/drive words (`electric pickup`) list newest first.

### Response envelope

```json
{ "success": true, "data": { ... } }
```

### Server indexes (`car.service.ts`)

Loaded once at startup into memory:

- `idIndex`, `makeIndex`, `modelIndex`, `bodyStyleIndex`, `fuelTypeIndex`
- `transmissionIndex`, `driveTypeIndex`, `countryIndex`
- Pre-computed `cachedMakes`, `cachedStats`

**Fallback:** 2 hardcoded cars (Camry, Mustang) if `cars.json` missing (Vercel safety net).

**One row per model** (`collapseByModel`, on by default for one-word searches): the best-ranked car of each model line. An engine code is not a model, so BMW's 330i, M340i and 330e are one 3 Series and Mercedes' E350 and E450 one E-Class (`bmw` listed 122 "models", now 44; `mercedes` 140, now 62); models that share a first word stay apart (`audi rs` showed one row for the RS 3, 5, 6, 7 and Q8, and `jeep` hid the Grand Cherokee under the Grand Wagoneer), as do the Mach-E, Bronco Sport, Santa Cruz, GR 86, Corolla Cross, Camry Solara, Eclipse Cross, Discovery Sport, the electric Equinox, Blazer, Silverado and A6, each AMG line, the Maybachs and the EQS and EQE SUVs; EPA's "New" generations join their line (the 2023 "New Range Rover Sport" is a Range Rover Sport), and Range Rovers split only into the Sport, Evoque and Velar, not by engine.

**Pagination:** the server caps `limit` at 500 per request; clients page with `offset`. Search is also available as `GET /api/cars/search?q=…&make=…&sort=price:asc`, which is CDN-cacheable and linkable.

---

## Routes & pages

| Route | File | What it is |
| ----- | ---- | ---------- |
| `/` | `Landing.tsx` | Search, ways in, presets, best sellers, latest recalls (outside the app shell: it never loads the sign-in client) |
| `/search` | `Search.tsx` | Results with filters; `?q=` reads plain words |
| `/car/:id` | `CarDetail.tsx` | One car: verdict, safety, problems, costs, specs, alternatives |
| `/car/:id/checklist` | `CarChecklist.tsx` | The car's records as a list to take to a viewing, on a phone or printed |
| `/models/:make/:model` | `ModelPage.tsx` | A model's years and records |
| `/models/:make/:model/:year` | `ModelYearPage.tsx` | One model year's configurations |
| `/makes` · `/makes/:make` | `MakesIndex.tsx` · `MakePage.tsx` | Every make; one make's models |
| `/compare` · `/compare/:pair` | `Compare.tsx` | Up to five cars side by side; `/compare/toyota-rav4-vs-honda-cr-v` |
| `/find` | `Find.tsx` | Three questions that become a search |
| `/vin` | `VinDecoder.tsx` | Check a car: by VIN, or from a screenshot of its ad (`?by=ad`) |
| `/recalls` · `/recalls/:month` | `Recalls.tsx` | Transport Canada's recalls by month |
| `/recall-report` · `/recall-report/:year` | `RecallReport.tsx` | A year's recalls by maker |
| `/investigations` | `OpenInvestigations.tsx` | NHTSA's open investigations |
| `/problems` · `/problems/:area` | `Problems.tsx` | Owners' complaints by what went wrong |
| `/years-to-avoid` · `/years-to-avoid/:make/:model` | `YearsToAvoid.tsx` · `ModelYearsToAvoid.tsx` | Model years with the most complaints |
| `/best-used` · `/best-used/:slug` | `BestUsed.tsx` | Used cars by budget, on the records |
| `/vehicles` | `Vehicles.tsx` | Recall check: heavy-duty pickups and vans, child car seats, tires |
| `/heavy-duty`, `/car-seats`, `/tires`, then `/:make/:model/:year` | `VehicleRoute.tsx` | A kind, a make, a model's recalls |
| `/car-seat-check` | `SeatCheck.tsx` | A car seat's label read from a photo: its recalls and its expiry |
| `/garage` | `DreamGarage.tsx` | Saved cars (free account) |
| `/shared-garage` | `SharedGarage.tsx` | `?cars=id1,id2` |
| `/install` | `InstallApp.tsx` | Putting the site on a phone's home screen |
| `/methodology` | `Methodology.tsx` | Sources, and how the estimates are made |
| `/privacy` · `/terms` | `Privacy.tsx` · `Terms.tsx` | What is kept and for how long; terms of use |
| `/unsubscribe` | `Unsubscribe.tsx` | Turns recall alerts off from an email's link |
| `/account` | `Account.tsx` | Garage sync, plan, password, sign-out, delete |
| `/sign-in` · `/sign-up` | `SignIn.tsx` · `SignUp.tsx` | Google, Apple, Microsoft, a code by email, or a password |
| `/forgot-password` · `/reset-password` | `ForgotPassword.tsx` · `ResetPassword.tsx` | A reset link by email (when email is configured), and where it lands |

`Layout.tsx` gives every route but the front page `SiteHeader` and, on phones and tablets, `MobileTabBar`; the front page draws both itself.

**Old addresses** of pages since cut or merged redirect (`App.tsx`): `/home` to `/search` (with its query), `/browse` to the front page's presets (`/#start`), `/collection/:id` to that shortlist's search (`CollectionMoved.tsx`), `/smart-search` to `/find`, `/rental-check` to `/vin` and `/check-ad` to `/vin?by=ad`, `/battle` to `/compare`, `/value-matrix` and `/vehicles/:category/:subcategory` to `/search`, `/explore/:category` to `/`, and `/car/:id/window-card` back to the car. The nine vehicle kinds no longer covered (motorcycles, motorhomes, trailers, off-road vehicles, snowmobiles, three-wheelers, scooters, commercial trucks, buses) show "No longer covered" with a link to the Government of Canada's recall search; the server answers their addresses with **410 Gone** so search engines drop them.

**Who sees what.** Everything is open to visitors but the garage, which asks for a free account (`RequireAccount.tsx`). Pro lifts the garage's 10-car limit, and is shown only where Stripe is configured. A deployment without accounts configured gates nothing.

### UI conventions

- **Records first:** every page leads with what EPA and NHTSA recorded (fuel use or range, crash ratings) and rated power, each marked with its source (`ProvenanceChip`: EPA, NHTSA, Curated, Est.). Estimated value and running costs follow, labelled as estimates, with the region picker (`RegionSelect`) beside them; they no longer lead a card, a car page, a shortlist or a comparison.
- **One accent**, `--color-accent` in the `@theme` block of `client/src/index.css` (#34d399): main buttons, active filters and nav, "better than its class", compare's "Best", focus rings. Everything else stays neutral.
- **Type roles** in `index.css`: nothing under 12px; labels and buttons in sentence case; capitals only for `.eyebrow` section labels; figures in the text face with tabular numerals (`.tabular-nums`), not the monospace face.
- **Canadian units first:** fuel use in L/100 km (kWh/100 km for EVs, kg/100 km for hydrogen) with EPA's MPG as the secondary line (`utils/efficiency.ts`); range in km; money in CAD, said once per section (`utils/money.ts`) rather than "CAD (est.)" on each figure.
- **Results** (`CarCard.tsx`): a thumbnail, fuel use or EPA range, power and the NHTSA rating, the estimated value in small type beneath, a "why this matched" line (`utils/matchReasons.ts`) and a compare toggle, as a grid or a list (`useResultsView`; phones start on the list). The garage and shared garages use the same card.
- **Filters** (`Search.tsx`): a bar under the search box, sticky while the results scroll, with a Filters button, the filters in use (tap to remove) and one-tap common filters (`utils/quickFilters.ts`: SUV, Sedan, Pickup, Hybrid, Electric, NHTSA 5 stars, AWD, 2020+, Three rows, Manual). On a phone or tablet the button opens every filter full screen (`FilterSheet`), applied as they are tapped, with a button that counts the results ("Show 49 models"); a wide screen shows them beside the results (`FilterSidebar`). Records first: vehicle type, make, model year, powertrain, EPA fuel use (and EPA range once Electric is picked), NHTSA stars (with the share of versions NHTSA has rated), power, drive, seats and gearbox, then the estimated value, then origin, engine size and shortcuts. On a phone the filters used to be a "Show" link above the results that scrolled away with them and opened a 6,000-pixel panel in front of them; Make was under "More filters", and there was no filter for crash ratings, power, seats or gearbox.
- **Visits** are still counted once per session (`useRecordVisit`, readable at `GET /api/stats`) but no longer printed in every footer.

---

## Navigation & user flows

### Site header links

Search · Compare (badge) · Check a car · Recalls · Garage (badge). The menu adds "Find a car in 3 questions" and Methodology. On phones and tablets a bar along the bottom holds Home, Search, Scan (Check a car) and Garage, with the menu beside them; a phone held sideways uses the header's menu. The region ("Costs for") is chosen where estimates are shown, in a car page's costs and Compare's estimates, not in the header.

### Primary flows

1. **Front page** → a search, a body-style chip or a preset → **Search** → filters and sort → **Car page**
2. **Car page** → safety, problems, costs (the calculator for one's own figures), specs → an alternative, or **Compare**
3. **Compare** → up to five cars, records first; Share copies `/compare?cars=id1,id2`
4. **Find a car in 3 questions** → the search those answers make
5. **Check a car** → a VIN typed, scanned or read from an ad's screenshot → what the car was built as, its model year's record, any recall that says not to drive it
6. **Recalls** → this month's, a year's report by maker, NHTSA's open investigations
7. **Garage** → save cars (free account) → share a link → Shared Garage; recall alerts by email

---

## Shortlists

Defined in `server/src/shared/collections.ts` (re-exported by `client/src/config/collections.ts`), with each list's ranking. They no longer have pages of their own: an old `/collection/:id` address opens the list's search, one car per model (`CollectionMoved.tsx`), and an empty garage suggests each list's leading pick (`GET /api/cars/collections/previews`, the first three picks, worked out once per data version). Each list ranks one car per model on the records, by what it promises: EPA fuel economy, NHTSA stars, curb weight, EPA range, newer model years among equals. Our estimated prices neither rank nor bound one. Beside each pick the garage shows the record the list ranks on (`utils/rankedFigure.ts`), where the estimated price was.

| ID                 | Title                   | Search                                                        | Ranked by                          |
| ------------------ | ----------------------- | ------------------------------------------------------------- | ---------------------------------- |
| `goldilocks`       | Safe and thrifty        | Gas and hybrid cars and SUVs, 2021 on, five NHTSA stars       | EPA fuel economy                   |
| `family-fortress`  | Family fortress         | Three rows, 2020 on                                           | NHTSA stars, then EPA fuel economy |
| `clean-record`     | Clean recall record     | No recall in Canada for the powertrain, 2019–2023             | NHTSA stars, then EPA fuel economy |
| `gas-savers`       | Gas savers              | Gas and hybrid, 2019 on, 5.9 L/100 km or less                 | EPA fuel economy                   |
| `future-proof`     | Future-proof            | EVs, 2022 on, 400+ km of range, carmakers still in business   | EPA range                          |
| `work-horses`      | Work horses             | Full-size four-wheel-drive pickups, 2019 on                   | EPA fuel economy                   |
| `weekend-warriors` | Weekend warriors        | Sports cars from carmakers (not tuners), gasoline, 2018 on    | Curb weight, lightest first        |
| `luxury-less`      | Luxury, a few years old | Ten luxury makes, 2018–2023                                   | NHTSA stars, then the newest       |

A star outweighs any difference in fuel use, so a 4-star hybrid never leads the 5-star cars in "the best crash ratings".

The search API reads `filters.threeRow` and `filters.rangeMiles` from a request body as well as from words; it dropped them before, so "Family fortress" listed every car of 2020 on.

---

## Front page presets

Defined in `client/src/config/browseTaxonomy.ts`. Each opens a search with its filters.

### Start from what it's for (8)

| ID | Label | Search |
| -- | ----- | ------ |
| `daily-driver` | Daily driver | Sedans, hatchbacks and SUVs from 2020 on, 7.8 L/100 km or less |
| `first-car` | First car | 2015 on, 4+ crash-test stars, not small or too powerful (`config/first-car.ts`) |
| `family` | Family hauler | Minivans and three-row SUVs |
| `commuter` | Long commute | 5.9 L/100 km or less |
| `work-truck` | Work and tow | Full-size four-wheel-drive pickups |
| `weekend` | Weekend fun | Sports cars, roadsters and muscle cars |
| `eco` | Go electric | Electric, hybrid and plug-in, 2018 on |
| `luxury-value` | Luxury, a few years old | Premium brands, 2018 to 2023 |

### A clean record (4)

Five NHTSA crash-test stars · collision warning standard (as NHTSA lists it) · no recalls in Canada (model years 2019 to 2023) · not on Équité Association's list of the 10 most stolen.

The search's filter panel (`FilterSidebar`) uses the same file's price and year buckets, body types and top makes; the search page's empty state uses its popular searches.

---

## Front page

**File:** `client/src/pages/Landing.tsx`

- The headline ("Compare cars with facts you can check") and one box for a make, model or VIN; a 17-character VIN goes to Check a car. The last search is a link back.
- Body-style and fuel chips (SUVs, Sedans, Pickups, Hatchbacks, Minivans, Electric, Hybrids) and every make A to Z; on a wide screen, Canada's best sellers beside them (`FeaturedCluster`).
- Ways in: Check a car, Help me choose a car (`/find`), Recall check (`/vehicles`), and putting the site on a phone's home screen.
- Recently viewed cars, kept on the device.
- `#start`: the presets above, pages of records for when no name is known yet (Search by problem, Years to avoid, Best used by budget), Canada's best sellers, and the latest recalls.

---

## Car page

**File:** `client/src/pages/CarDetail.tsx`. The chapters are linked under the verdict (`OnThisPage`, in the order `hooks/usePageSections.ts` gives); a chapter shows only when it has something in it.

1. **Top** — breadcrumbs; the name large beside the photo (or a drawing of its body type); Add to compare and Save to garage.
2. **Verdict** (`CarScorecard`) — each figure with a verdict, and what to check. Once it scrolls away, `PinnedCarBar` keeps the name, fuel use, crash rating, compare and garage in reach.
3. **Safety** — NHTSA's crash tests (`CrashTests`), then the model year's recalls (`SafetyRecords`): whether the work was done is a safety matter.
4. **Problems** — owners' complaints (the model year's, not this configuration's), the makers' own fixes (`KnownFixes`), and thefts where the model is on the list.
5. **Costs** — city and highway fuel use (energy use and charging for an EV; both modes for a plug-in), then running costs: the estimated value, yearly and five-year costs for the chosen region, and "Work out my own costs", the calculator (`TCOCalculator`). The calculator also prices a trip and, where the car has a hybrid twin, how long the hybrid takes to pay back, at its own fuel prices and distance.
6. **Size and specs** — Transport Canada's measurements (`SizeAndSpace`), more specs (`KeySpecs`), and one line saying how many figures on the page are records and how many estimates, with a link to the methodology (`DataTrustPanel`).
7. **Alternatives** (`SimilarCars`) — up to six similar cars, each with how it differs and a compare toggle; the car the visitor drives leads the list once they say "This is my car" on its page (`stores/myCarStore.ts`, kept on the device).
8. Recently viewed.

### Missing-data rules

- No NHTSA chip or KeySpecs group when unrated: the crash-rating figure says "Not rated"
- No "not on file" rows in KeySpecs (`pushIf` skips empty)
- A car with no estimate (a collector car, one never sold to the public) says why in place of its value and costs

---

## Compare page

**File:** `client/src/pages/Compare.tsx` · max 5 cars from `carStore`

On load, fetches a full `CarDashboard` per compared car (same depth as the dossier), in the reader's cost region. The current set is persisted locally and synced to `/compare?cars=id1,id2` so a refresh or share keeps the same lineup.

**In short** (`utils/compareSummary.ts`): a sentence per car on what it has that the others do not ("The SUV: the only AWD (better in snow) and the only one NHTSA has rated (5/5)"), from the records; near-ties crown nobody, and the cheapest or cheapest to run is not a reason. It replaced "Body styles: sedan, suv" and "Different shape — the sedan in this set".

### Rows, records first (rows with no data for any car are dropped)

**From EPA and NHTSA:** Fuel use, City, Highway (L/100 km or kWh/100 km, the EPA figure beneath) · EPA range (km) · NHTSA rating · Power · Torque · Engine · Gearbox · Drive · Fuel · Body · CO₂ (g/km) · Origin.

**Estimates** (CAD, the reader's region, with the region picker in the group heading): Est. value · Yearly cost · Fuel a year · 5-year cost · 0–60 mph. EPA's US-dollar fuel cost and the Year row (the column heading says it) are gone.

"Best" marks a record ahead of the runner-up by 5% or more, and only across one unit; estimates get no "Best". On a phone the label column is pinned and narrow, so two cars show whole; more scroll sideways (the second car used to be cut off mid-word).

---

## Find a car in 3 questions

**File:** `client/src/pages/Find.tsx` (`/find`; the old quiz's `/smart-search` redirects here)

Three questions on what the records hold: what it will carry, what it should run on, and how new, with optional must-haves. The count of models that fit follows the answers, and "Show them" opens the search with those filters; when nothing fits them all, it says so and asks to take one away. The quiz it replaced asked for price bands on an estimate.

---

## Garage & sharing

### Dream Garage (`/garage`)

- Zustand + `localStorage` key `dreamGarage`
- Add/remove/clear; a summary of NHTSA 5-star cars, the most power and the makes, with the estimated total value last (an "Avg MPG" averaged an EV's MPGe with a pickup's MPG); saved cars as result cards (`CarCard`) with Remove
- Empty: the leading pick of each shortlist, each savable in one tap (it showed a padlock)
- **Share:** copies `/shared-garage?cars=id1,id2,...`

### Shared Garage (`/shared-garage`)

- Parses `?cars=` comma-separated IDs
- Fetches via `compareCars()` API
- Option to merge into local garage

### Recall alerts

- **Opt-in** on `/account` (`PUT /api/me/alerts`), only for a confirmed address and only where
  email is set up. Turning them on watches the garage afresh: recalls already listed are noted
  without an email (the garage page shows them), so no backlog is ever sent.
- **Daily run:** Vercel Cron calls `GET /api/cron/recall-alerts` (`vercel.json`, 14:00 UTC) with
  `CRON_SECRET` as a bearer token. Each recipient gets one email listing every recall that is
  new for their saved cars, by Transport Canada's number; a recall is noted once sent, and a
  Postgres advisory lock keeps overlapping runs from sending twice. A run stops starting new
  recipients after 45 s and the next carries on.
- **Watching:** a car saved while alerts are on is watched from then; one the run finds unwatched
  is watched silently. Removing a car, or turning alerts off, deletes what was kept for it
  (`recall_watches`, `recall_notices`).
- **Unsubscribe:** every email links to `/unsubscribe?token=…` (asks before acting, so mail
  scanners following links change nothing) and sends `List-Unsubscribe` + one-click
  `List-Unsubscribe-Post` headers for mail clients (`POST /api/alerts/unsubscribe`). The token is
  an HMAC of the user id under `BETTER_AUTH_SECRET` and does not expire.
- **By hand:** `npm run recall-alerts --workspace=server -- --dry-run` lists who would get what.
- **Data download:** `GET /api/me/export` (the account page's "Download my data") returns the
  profile, sign-in methods, sessions, garage and alert history as JSON — never a password hash
  or a token.

### Compare store

- `carStore.comparedCars` — max 5, persisted in `localStorage` (`carinfo-compare`) and mirrored to `/compare?cars=`

---

## Spec glossary

**File:** `client/src/utils/specGlossary.ts`

Click `?` via `SpecExplain.tsx` (what + why from `getSpecEntry`)

### Keys

`engine` · `displacement` · `configuration` · `cylinders` · `horsepower` · `torque` · `drivetrain` · `transmission` · `fuel` · `body` · `category` · `epaClass` · `mpgCity` · `mpgHighway` · `mpgCombined` · `mpge` · `epaRange` · `co2` · `ghgScore` · `annualFuelCost` · `barrelsPerYear` · `fuelSavings5yr` · `kwhPer100mi` · `charge240` · `charge120` · `phevElectricRange` · `phevGasMpg` · `phevElectricMpge` · `phevBlendedMpge` · `zeroToSixty` · `safetyOverall` · `safetyFrontal` · `safetySide` · `safetyRollover` · `countryOfOrigin` · `trim` · `shoppingSegment` · `msrp` · `power` · `efficiency` · `range` · `luggageVolume` · `passengerVolume` · `seats` · `towing` · `rolloverRisk` · `stabilityControl` · `collisionWarning` · `laneDepartureWarning` · `wheelbase` · `curbWeight` · `variant` · `competitiveClass` · `generation` · `enginePosition`

---

## KeySpecs groups

**File:** `client/src/components/KeySpecs.tsx` · only rows with data

| Group              | Fields (when present)                                                                                                                |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| **Powertrain**     | Engine, displacement, layout, engine position, cylinders, horsepower, torque, drivetrain, transmission, fuel                         |
| **Vehicle**        | Trim, body, EPA size class, brand origin, the class it competes in, generation                                                       |
| **Size and space** | Seats, towing, wheelbase, cargo and passenger room                                                                                   |
| **Market**         | Estimated value and its confidence                                                                                                   |
| **Fuel economy**   | A plug-in's two modes, blended figure and charge time; an EV's consumption and charge times; EPA's annual fuel cost                   |
| **Crash safety**   | NHTSA overall, frontal, side, rollover                                                                                               |
| **Performance**    | 0–60 mph, predicted                                                                                                                  |
| **Emissions**      | CO₂, EPA's greenhouse rating, oil use, five-year fuel against the average                                                             |

---

## Ownership & valuation model

**Files:** `ownership-economics.ts`, `vehicle-valuation.ts`, `regional-assumptions.ts`

### Outputs (all CAD; any province, Ontario by default)

- **Market value** — low/high/mid, confidence, condition bands, battery health (EV), retention tier
- **Annual cost** — energy, insurance, maintenance, tires, registration, total range
- **Resale** — 5-year projected resale, estimated loss
- **TCO** — 5-year or operating-only mode
- **Derived** — fuel cost/mile, effective cost/mile

### Regional assumptions include

Insurance by body style (coupes and convertibles share the two-door rate; luxury-brand two-doors take the luxury-performance tier for insurance, maintenance and tires) + luxury multipliers + a value factor (above 30,000 CAD the premium rises 0.4% per 1,000 of value, to at most half again: collision and comprehensive cover grow with value, liability does not; it used to step up a fifth at 110,000 only) + Tesla, Lucid, Rivian and Polestar at 1.27× for repair costs (Bankrate: a Model 3 costs 27% more to insure than the average car) · maintenance by fuel type + age · tire costs · registration · energy prices (gas, diesel, electricity, hydrogen note) · depreciation curves by segment, with one listing-fitted EV curve · CAD FX from USD EPA fuel costs

Calibration sources are cited next to each figure in `regional-assumptions.ts`: Statistics Canada pump prices, each province's average premiums (FSRA in Ontario, ICBC in B.C., and so on), and the AAA/CAA driving-cost studies for maintenance and tires. Ontario registration is $0 (plate renewal fees ended March 2022); B.C.'s licence-fee figure has not been re-checked against the weight-based fee regulation.

### 0–60 prediction

`predictZeroToSixty()` — server `market-intelligence.ts` only; method `predicted` with confidence string. (A divergent client copy that returned a fabricated 0.0 s when data was missing was removed — it had no callers.)

---

## Similar vehicles

**File:** `server/src/utils/similar-vehicles.ts`

Scores candidates first by competitive set (`utils/competitive-sets.ts`: about thirty classes shoppers compare within, such as compact cars, midsize sedans, compact and three-row SUVs, full-size pickups, off-roaders, pony cars and premium sports cars, covering 99% of listings since 2005, Canada's own names such as the Magentis, Qashqai and City Golf among them), then shopping segment affinity, body style, brand tier (except for sports cars; Tesla's Model 3 and Model Y count in both tiers, so a Model Y meets an Ioniq 5 and an EV6 as well as a Q4), price, horsepower, fuel type and model year. EPA's size class counts only when no set is known: it measures interior volume, so a Civic and a Camry are both "Midsize".

Suggestions leave out the anchor's own model line (a Huracán Sterrato for a Huracán, a Model 3 Performance for a Model 3), collector cars and cars never sold to the public (they carry no estimate, and a leased Fit EV is no alternative to a Leaf) and tuners' versions of other makes' cars (a Roush F-150); keep one car per model line and two per make; and cross between exotics and other cars only at 60% of the price or closer.

The car page shows six (`GET /api/cars/:id/similar`), each with its largest measured difference from the car (`utils/differentiateCars.ts`), and links to the rest as a search ("cars like …"). The car the visitor drives leads the list on every other car's page once they have said which it is.

---

## Check a car

**Route:** `GET /api/vin/:vin?year=YYYY`  
**Page:** `/vin`  
**Source:** NHTSA vPIC (free)

A VIN typed or pasted, scanned with the phone's camera, or read from a screenshot of the ad (`?by=ad`; a screenshot shared from another app arrives the same way). The page gives what the car was built as, its model year's record, and any recall that says not to drive it. The rental check and the ad check, once pages of their own, are these ways in now.

### Decoded fields

VIN, year, make, model, trim, series, body class, vehicle type, drive type, doors, engine (HP, kW, cylinders, displacement, turbo, fuel, electrification), transmission, plant country/city, manufacturer

HP often absent in VIN record — UI explains this is "not on file", not zero power.

The front page's search box sends a 17-character VIN to `/vin`.

---

## Provenance system

`car.provenance` maps field paths to source:

| Source      | Meaning              |
| ----------- | -------------------- |
| `epa`       | EPA FuelEconomy.gov  |
| `nrcan`     | Natural Resources Canada's fuel consumption ratings (cars EPA never rated) |
| `nhtsa`     | NHTSA crash tests    |
| `curated`   | EPA test-car or manufacturer HP |
| `estimated` | Model/heuristic      |

`ProvenanceChip.tsx` shows the source beside key figures on car pages. Dashboard adds `fieldProvenance` for analytics fields (`analytics.annualCost`, `price.msrp`, etc.).

---

## Missing-data policy & labels

**File:** `client/src/utils/dataValue.ts`. A figure the site does not have reads "Not on file" (`UNAVAILABLE_LABEL`), never a zero, a dash that could be a value, or a plausible default.

**Car page:** a slot with nothing in it is left out, except where its absence is worth knowing: a car NHTSA never tested says "Not rated"\
**Compare:** "Not on file" where one car has the figure and another does not; a row no car has is dropped

---

## Search engines and link previews

The site is a single-page app, so before this existed every URL served the
same empty `<div id="root">` with a generic title. Link unfurlers (Slack,
iMessage, X, Facebook) never run JavaScript, so a shared vehicle link always
previewed as "CarInfo".

`server/src/seo/` now renders the HTML shell for the pages that get shared and
indexed. The SPA is unchanged — it boots from the same `index.html` and replaces
the server-rendered content on mount.

| Route | What the server adds |
| ----- | -------------------- |
| `/car/:id` | Title, description, canonical, Open Graph, schema.org `Car` JSON-LD, and a readable spec summary inside `#root` (also what visitors without JavaScript see). Unknown ids get a real **404** with `noindex` |
| `/models/…`, `/makes`, `/makes/:make`, `/compare/:pair` | The same for a model, a model year, a make and two models side by side |
| `/recalls`, `/recall-report`, `/investigations`, `/problems`, `/years-to-avoid`, `/best-used` and the pages under them | The records themselves, readable without JavaScript |
| `/vehicles`, `/heavy-duty`, `/car-seats`, `/tires` | Recalls by make, model and year; the kinds no longer covered answer **410 Gone** |
| `/compare?cars=a,b` | "Compare: X vs Y" for link previews, a normalized canonical, `noindex` (combinations of indexed pages). Fewer than two known cars serves the plain shell |

Addresses in capitals or with a trailing slash redirect to the page's own. Recalls also come as a feed, `/recalls.xml`.

Structured data deliberately has **no `offers`**: our prices are estimates, and
schema.org `Offer` asserts a real sale price.

The build writes `robots.txt` and a chunked `sitemap.xml` into `client/dist`. Both need an absolute origin — set
`SITE_URL` (or `APP_ORIGIN`; Vercel's production domain is used otherwise).

On Vercel, `vercel.json` rewrites these addresses to the API function (a new
page needs its line there), and the rendered HTML is CDN-cached (`s-maxage`), so the function runs once per
page per cache period rather than per visit.

---

## Shared code between client and server

The client reuses server modules through three Vite/TypeScript aliases. Each
points at a directory whose modules must stay **pure** (no Node APIs, no I/O):

| Alias             | Directory           | Holds                                                                       |
| ----------------- | ------------------- | --------------------------------------------------------------------------- |
| `@carinfo/types`  | `server/src/types`  | The API contract. `client/src/types/car.types.ts` only re-exports it.       |
| `@carinfo/config` | `server/src/config` | Regional assumptions (prices, km, insurance tiers), model years, popular models. |
| `@carinfo/shared` | `server/src/shared` | Logic both sides run: `energy-cost.ts`, the single fuel/energy cost engine; `vehicle-labels.ts`, how a car is named; `collections.ts`, the shortlists; `wording.ts`, for words both sides say. |

Two ESLint rules keep the boundary honest: the client may not import server code
by relative path, and `server/src/shared` may not import Node built-ins or
server-only modules (it is bundled into the browser).

This replaced hand-maintained copies that had drifted: the client's types were
an 18-line-diff copy of the server's, and its cost function priced hydrogen as
gasoline, so the dossier and its own TCO calculator showed different totals.

---

## English and French

The language switch sits in the header and the footer. The English text is its own key: `t('Compare')` returns the French entry for "Compare" when French is on, and the English otherwise. The French lives in `client/src/i18n/fr/`, a file per part of the site, and only French readers download it.

- **In a component:** `t('Save to garage')`; with a figure, `t('{count} km of range', { count })`; by number, `tp(count, '{count} recall', '{count} recalls')`.
- **In a list or constant:** mark it where it is written, `label: msg('Family hauler')`, and translate it where it is shown, `t(item.label)`. `t` at module scope runs before the French has loaded.
- **Words the server sends:** mark them with `msg()` from `server/src/shared/wording.ts` and pass them through `t()` in the client. What fills their blanks goes beside them (`vars`), not into the text.
- **Numbers, dates and money:** `client/src/i18n/format.ts`, which writes 7,6 and 1 234 $ in French.

`client/src/i18n/coverage.test.ts` fails on marked text without French, page text that skips `t()`, a placeholder lost in translation, and French nothing uses any more. It cannot see an unmarked word in a server response.

Pages for search engines, emails and the API are in English.

---

## Where things are

| Path | Holds |
| ---- | ----- |
| `client/src/pages` | One file per route (see [Routes & pages](#routes--pages)) |
| `client/src/components` | The pages' parts |
| `client/src/utils` · `hooks` | Display logic and React hooks; each file says what it is for at the top |
| `client/src/stores` | Zustand stores: compare (`carStore`, kept as `carinfo-compare`), garage (`dreamGarage`), region, recently viewed, the last search, the visitor's own car, recent VINs, watched vehicles |
| `client/src/i18n` | `t()` and `msg()`, and the French strings (`fr/`) |
| `client/src/config` | Shortlists (re-exported from the server) and the front page presets |
| `server/src/routes` · `controllers` · `services` | The API: routing, request handling, the in-memory database and its queries |
| `server/src/seo` | Server-rendered pages for search engines and link previews |
| `server/src/utils` | Search, taxonomy, valuation, similar cars, class comparison |
| `server/src/shared` · `config` · `types` | Code, settings and types the client uses too (see [Shared code](#shared-code-between-client-and-server)) |
| `server/src/auth` · `db` | Better Auth and Postgres: accounts, garage sync, alerts |
| `server/scripts` | Data builds and checks (see [Scripts reference](#scripts-reference)) |
| `server/data` | The data the server loads (`cars-ready.json`, recalls, complaints, investigations, bulletins, NHTSA ratings, other vehicles) |
| `e2e` | Playwright specs |
| `api/index.ts` · `vercel.json` | Vercel's entry (the Express app) and its routes, rewrites and cron |

---

## Deployment

### Local dev

```bash
npm run dev      # concurrently: client :3000, server :5000
```

Vite proxy: `/api` → `http://localhost:5000`

### Production local

```bash
npm run build
npm run start    # Express on :5000 serves API + client/dist
```

### Vercel

`vercel.json` uses `rewrites` (not the legacy `routes`, which Vercel does not
allow alongside `headers`):

- `/api/*` and the pages the server renders (see [Search engines and link
  previews](#search-engines-and-link-previews)) go to the Express function
  (`api/index.ts`); everything else is the SPA shell. Missing `/assets/*` files
  are real 404s, never the HTML shell.
- The function bundles `client/dist/index.html` and the eight data files the
  server reads (`functions` in `vercel.json`; about 63 MB, 46 of them
  `cars-ready.json`); inputs such as `cars.json` stay out. A new data file needs
  its name there.
- A deploy keeps the build before it: `keep-previous-build` carries its code
  files over, so a tab opened before the deploy still finds its own.
- Hashed assets are cached for a year; security headers (HSTS, nosniff, frame
  denial, a baseline CSP) apply to every response.
- Node is pinned by `engines` (`>=22 <25`, so Vercel runs 24 and never jumps a
  major unannounced).

### Monitoring

- **Crashes:** the browser reports uncaught errors, unhandled rejections and
  error-boundary catches to `POST /api/client-errors` (at most five a page,
  each once; queries stripped from paths and stacks, since reset and
  unsubscribe links carry tokens). The server logs one JSON line per report,
  `"msg":"client error"`, without the IP address; search the function logs
  for it. Chunk-load failures after a deploy are left to the stale-build
  reload and not reported.
- **Traffic and speed:** Vercel Web Analytics and Speed Insights load after the
  page, from the site's own `/_vercel/` paths (no CSP change, no cookies), with
  queries stripped from every address. Turn both on in the Vercel project's
  Analytics and Speed Insights tabs; until then their scripts 404 harmlessly.

### Environment variables

[`.env.example`](.env.example) is the annotated source of truth. In summary:

| Variable                                                          | Default                                                               | Purpose                                                                                                                        |
| ----------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `SITE_URL`                                                        | `APP_ORIGIN`, then Vercel's production domain                         | Public origin for canonical URLs, Open Graph, sitemap, robots.txt. Without one, absolute URLs are omitted rather than guessed. |
| `APP_ORIGIN`                                                      | —                                                                     | Public origin for Stripe return URLs and the CORS allowlist. **Required in production.**                                       |
| `ADDITIONAL_ORIGINS`                                              | —                                                                     | Extra browser origins allowed to call the API (comma-separated)                                                                |
| `BETTER_AUTH_SECRET`                                              | —                                                                     | With `DATABASE_URL`, turns on accounts (32+ random characters: `openssl rand -base64 32`)                                      |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`                       | —                                                                     | Adds "Continue with Google"                                                                                                    |
| `APPLE_CLIENT_ID` / `APPLE_TEAM_ID` / `APPLE_KEY_ID` / `APPLE_PRIVATE_KEY` | —                                                            | Adds "Continue with Apple"; the server signs Apple's client secret from the key                                                |
| `MICROSOFT_CLIENT_ID` / `MICROSOFT_CLIENT_SECRET`                 | —                                                                     | Adds "Continue with Microsoft" (Outlook, Hotmail, work and school accounts)                                                    |
| `RESEND_API_KEY` / `EMAIL_FROM`                                   | —                                                                     | Sign-in codes, password reset and email confirmation, sent through Resend                                                      |
| `BETTER_AUTH_URL`                                                 | the request's host, if one of the site's                              | Fixes the sign-in origin (only needed behind an unusual proxy)                                                                 |
| `DATABASE_URL`                                                    | —                                                                     | Postgres for accounts, sessions and garages; tables are created on first use                                                   |
| `DATABASE_SSL`                                                    | unset: TLS **without** certificate verification (warns in production) | Set `verify` in production (plus `DATABASE_CA_CERT` for a private CA); `false` for local Postgres                              |
| `DATABASE_POOL_MAX` / `DATABASE_CONNECT_TIMEOUT_MS`               | `5` / `5000`                                                          | Per-instance pool size and connect timeout                                                                                     |
| `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` / `STRIPE_PRICE_ID` | —                                                                     | CarInfo Pro billing                                                                                                            |
| `CRON_SECRET`                                                     | —                                                                     | What Vercel Cron signs its calls with; without it recall alerts and the crash digest stay off                                  |
| `CRASH_REPORTS_TO`                                                | —                                                                     | Address for a daily email of browsers' crash reports                                                                           |
| `VITE_CONTACT_EMAIL`                                              | —                                                                     | Where privacy requests go, shown on `/privacy` and `/terms`                                                                    |
| `VITE_API_BASE_URL` / `VITE_API_TIMEOUT_MS`                       | `/api` / `60000`                                                      | Client API origin and request timeout                                                                                          |
| `SLOW_REQUEST_MS`                                                 | `1000`                                                                | Log requests slower than this                                                                                                  |
| `DISABLE_RATE_LIMIT`                                              | `false`                                                               | Tests and load tests only                                                                                                      |
| `VPIC_URL`                                                        | NHTSA's vPIC API                                                      | The end-to-end tests' stand-in for NHTSA's VIN decoder (`e2e/stubs/vpic.mjs`)                                                  |
| `PORT`                                                            | `5000`                                                                | `npm start` port                                                                                                               |

The public catalog needs none of these.

### Enabling accounts

Sign-in runs in this server with [Better Auth](https://better-auth.com), its
accounts and sessions in the site's own Postgres: no sign-in service to pay per
user, and the sign-in pages are the site's own. It turns on once two values exist:

1. **Postgres** — create a free database (Neon, Vercel Postgres, or Supabase) and copy its connection string. Tables are created automatically on first request; no migration step.
2. **Vercel** — Project → Settings → Environment Variables, add:
   - `DATABASE_URL` = the Postgres connection string
   - `BETTER_AUTH_SECRET` = 32 or more random characters (`openssl rand -base64 32`); changing it signs everyone out

   Then redeploy. For local dev, put the same two in a root `.env`.

3. **Google, Apple and Microsoft sign-in (optional, each on its own)** — each button appears once its keys are set:
   - **Google:** in Google Cloud Console → APIs & Services → Credentials, create an OAuth client ID (Web application) with the redirect URI `https://<your domain>/api/auth/callback/google`, then add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
   - **Apple** (needs an Apple Developer membership): under Certificates, Identifiers & Profiles, make a Services ID with Sign in with Apple, its domain and the return URL `https://<your domain>/api/auth/callback/apple` (Apple accepts no localhost), and a key with Sign in with Apple. Add the Services ID as `APPLE_CLIENT_ID`, the key's ID as `APPLE_KEY_ID`, your team ID as `APPLE_TEAM_ID`, and the downloaded `.p8` file's text as `APPLE_PRIVATE_KEY`. The server signs Apple's six-month client secret itself and renews it.
   - **Microsoft:** in the Azure portal → Microsoft Entra ID → App registrations, register an app for "Accounts in any organizational directory and personal Microsoft accounts" with the Web redirect URI `https://<your domain>/api/auth/callback/microsoft`, then add a client secret. Add the Application (client) ID as `MICROSOFT_CLIENT_ID` and the secret's value as `MICROSOFT_CLIENT_SECRET`; renew the secret before the expiry Entra shows.
4. **Email (optional)** — for sign-in codes (no password needed), "Forgot your password?" and address confirmation, add a [Resend](https://resend.com) `RESEND_API_KEY` and an `EMAIL_FROM` on a domain verified there (`CarInfo <accounts@your-domain>`).
5. **Stripe (optional, for Pro)** — add `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID`, and `STRIPE_WEBHOOK_SECRET` with a webhook pointed at `/api/billing/webhook`.

Accounts made under Clerk, which this replaced, are kept: signing up again with
the same address moves their garage, plan and Stripe customer across once the
address is confirmed (by Google, Apple or Microsoft, a sign-in code, or the emailed link).

**Accounts API:** `/api/auth/*` (Better Auth: sign-in, sign-up, sign-out, password reset, sign-in codes, Google's, Apple's and Microsoft's callbacks), `GET /api/me/status`, `GET/PUT /api/me/garage`, `POST /api/billing/checkout`, `POST /api/billing/portal`, `POST /api/billing/webhook`.

No `.env` required for local development of the public catalog.

---

## Scripts reference

### Root

| Script                    | What it does                                          |
| ------------------------- | ----------------------------------------------------- |
| `dev`                     | Client (:3000) and server (:5000) together            |
| `build`                   | Server, prebuilt `cars-ready.json`, client, sitemap   |
| `start`                   | Express serves the API and `client/dist`              |
| `verify`                  | `lint` + `typecheck` + `test`                         |
| `lint` / `lint:fix`       | ESLint (CI fails on any warning)                      |
| `format` / `format:check` | Prettier                                              |
| `typecheck`               | Server `src/` and `scripts/`, and the client          |
| `test` / `test:watch`     | Vitest (server `node` + client `jsdom` projects)      |
| `test:e2e`                | Playwright: trust path and axe accessibility sweep    |
| `validate:data`           | Corpus invariants over what ships (`cars-ready.json`) |
| `build:sitemap`           | `sitemap.xml` + `robots.txt` for `SITE_URL`           |

### Server data pipeline

| Script                                    | What it does                                                                                                                                                                                                                                                       |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `build-verified-db`                       | Rebuild `cars.json` from EPA's current file, EPA's cars alone. Needs network access to fueleconomy.gov; `-- --offline` reads the last copy saved |
| `build-horsepower`                        | Horsepower from EPA's Test Car List, with placeholder ratings filtered out                                                                                                                                                                                         |
| `build-enrichment`                        | EPA extras (GHG, PHEV modes, interior room, premium fuel)                                                                                                                                                                                                                     |
| `reconcile-fuel-types`                    | Re-derive fuel types from EPA's `vehicles.csv` and fix `cars.json` in place (`-- --write`)                                                                                                                                                                         |
| `backfill-epa-variants`                   | Add EPA listings `cars.json` is missing (other engines, Special Purpose SUVs/minivans, next model year) without touching existing IDs, and record aspiration. Downloads EPA's current file unless given one: `-- [path/to/vehicles.csv] [--dry-run]`. Reports, by model, what it adds, what it leaves out and why (before 1995, specialty conversions, no fuel economy), and cars whose EPA row is gone, so `--dry-run` checks the site is missing nothing; then run `build-enrichment -- --csv=…` and `build-runtime-db` |
| `import-nrcan`                            | Add the Canadian cars EPA never rated from NRCan's fuel consumption ratings (`scripts/lib/nrcan.ts` lists them); downloads NRCan's current files unless given a folder: `-- [path/to/folder] [--dry-run]`. Run after `backfill-epa-variants` |
| `build-runtime-db`                        | Enrich + normalize into `cars-ready.json` (format 2: provenance maps interned)                                                                                                                                                                                     |
| `build-car-photos`                        | Commons photos of each car's own model year (see [Car photos](#car-photos-githubworkflowscar-photosyml)) |
| `build-vehicle-info`                      | What Wikipedia says of the heavy-duty models and their makers |
| `audit:nhtsa`                             | Which of NHTSA's tests match a car on the site, and which do not |
| `recall-alerts`                           | The daily recall emails, by hand (`-- --dry-run` lists who would get what) |
| `keep-previous-build`                     | In Vercel's build: carries the live build's code files into the new one |

The scripts the workflows call by file name (`fetch-public-data.ts`, `build-safety-records.ts` and the rest) say how to run them at the top of each.

## Dependencies

- **Client:** React 19, React Router 7, Zustand, the
  Better Auth client (lazy), `@zxing` (VIN scanner, lazy), self-hosted `@fontsource`
  fonts. HTTP is a small typed wrapper over `fetch` (`services/http.ts`).
- **Server:** Express 5, helmet, express-rate-limit, compression, `pg`, Stripe,
  Better Auth. Data scripts use `csv-parse` and `exceljs`, and `fetch` for
  downloads.
- **Tooling:** TypeScript 5.9, Vite 6, Vitest 4 (+ coverage), Playwright,
  axe-core, ESLint 10, Prettier.

## Testing

**Runner:** Vitest (root `vitest.config.ts`; server `node` and client `jsdom`
projects). **CI** (`.github/workflows/ci.yml`, Node 24): static checks (lint,
typecheck, format), unit tests with a Postgres service and coverage, build with
the bundle budget and `validate:data`, Playwright E2E, and `npm audit`.

Highlights:

| Suite                                                                    | Pins                                                                                                                    |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| `fuel-type-inference.test.ts`                                            | Rules agree with EPA on every record; stale-label corrections (Cayenne, Karma, i3 REx)                                  |
| `validate-data.ts` (CI)                                                  | IDs, enums, physics: CO₂ × MPG vs fuel, BEVs without engines, plausible horsepower                                      |
| `energy-cost.test.ts` / `tco.test.ts`                                    | One cost engine for dossier and calculator; natural gas and hydrogen from EPA's figure                                  |
| `runtime-db.test.ts`                                                     | `cars-ready.json` format 2 round-trip; shared provenance frozen                                                         |
| `seo.test.ts`                                                            | Server-rendered shells, JSON-LD, escaping, real 404s                                                                    |
| `billing.webhook.test.ts`, `user-store.test.ts`, `me.controller.test.ts` | Real Postgres, per-file schema                                                                                          |
| `auth/auth.test.ts`                                                      | Sign-in, cross-site refusal, password reset, account deletion, the Clerk-era account move, the tables Better Auth needs |
| `i18n/coverage.test.ts`                                                  | Every text marked for translation has its French, and no page text skips it                                             |
| `carStore.test.ts`, `SearchBar.test.tsx`, `garageStore.test.ts`          | Latest-wins search, suggestion cancellation, garage sync rollback                                                       |
| `e2e/accessibility.spec.ts`                                              | Zero WCAG 2.2 A/AA axe violations on every kind of page, desktop and phone, dark and light                              |
| `e2e/trust-flow.spec.ts`                                                 | Search → dossier → compare, provenance labels throughout                                                                |
| `e2e/accounts.spec.ts`                                                   | Visitors see the gate on each tool; sign-up returns to the tool; sign-in and sign-out; axe on the sign-in pages         |
| `e2e/french.spec.ts`                                                     | A French browser gets French pages and Transport Canada's French recall notices; the switch brings the English          |

## Client bundle

Route pages are code-split; the sign-in client and the VIN scanner load only where
used. `scripts/check-bundle-size.mjs` fails CI if the critical path (entry chunk
plus modulepreloads) exceeds **102 KB gzip**; it is ~101.3 KB today, most of it
React 19 and React Router, and each page adds about 0.1 KB. After a deploy,
a tab still running the previous build reloads once instead of failing on a
renamed chunk (`utils/staleBuildRecovery.ts`).

## Known limitations

| Gap                                      | Detail                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NHTSA safety                             | `nhtsa-ratings.json` holds 12,982 tests (2011–2027, December 2026). Stars attach only when a test describes that car’s body and drivetrain (`withNhtsaRatings`); many EPA configs still have none because NHTSA never tested them.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Horsepower                               | 86% coverage: 48% EPA test-car ratings, 22% makers' figures (`utils/horsepower-corrections.ts`, `utils/maker-ratings.ts`), 3% EV and fuel-cell motor ratings, and 12% the rating of the same engine in the same model from a sibling or a year either side (`fillHorsepowerFromSiblings`, when those agree within 10%). Cylinder counts EPA mistyped are put back first (`correctCylinderCount` in `utils/car-normalize.ts`: the 2025 M340i, M440i and X3 M50 listed their 3.0-litre straight six as a four, which also kept other years' ratings from filling them; the 2025 Panamera E-Hybrids, a 2019 S560e, a 2007 Sebring and a 2000 LX 470 likewise). Most of the 5,038 listings still without one are older trucks, vans and SUVs, and cars from the 7,547 listings restored from EPA, until `build-horsepower` is re-run against EPA's test-car files, which are keyed by EPA ID. The matcher now compares aspiration (carline text + the car’s own flag) and picks the upper/lower cluster when NA and turbo still share a carline (`scripts/lib/horsepower-match.ts`); re-run `build-horsepower` when EPA test-car files are reachable to refresh the enrichment file. `dropInductionMismatchedHorsepower` remains as a safety net for older enrichment files. 31 placeholder ratings (999, 1, 11 hp…) were dropped.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Torque, seats, towing, real 0–60 | No open source has them all: torque is on file for 7% of cars, seats for 8%, towing for 4%, from makers' sheets by hand; 0–60 is predicted. Sizes and curb weights cover 80% (Transport Canada) |
| Tire grades | The page for a tire line can show NHTSA's grades (UTQGS), but the listings on data.transportation.gov that `build-vehicle-info` reads answer 403 and 410, so none have been on file |
| Market value                             | Calibrated against Canadian MSRPs and listing averages (`valuation-calibration.test.ts`, 74 references across compact cars and SUVs, minivans, luxury, performance, supercars, pickups, plug-in hybrids and EVs, all within 25%). Size class is a coarse price signal; trims are distinguished only where the engine gives them away (Mustang GT, Camaro ZL1, Challenger Hellcat, Civic Type R). Exotics, flagships (S-Class, 7 Series, A8, G90), Land Rovers, Cadillac V and Alfa Quadrifoglio models are priced by model line (a 570S apart from a 765LT, a Maybach S 680 apart from an S 450); flagships, big luxury SUVs and Range Rovers then lose value on an age-ramped penalty fitted to US listing averages at the ~1.2 Canada/US listing ratio the reference cars show (a 2018 S 560 ~US$37,200, a 2023 S 580 ~US$79,000, a 2019 Q7 ~US$20,400); full-size SUVs without a V8 have model anchors, since the size class priced a 2024 Expedition at $40,000 against a $66,849 CarGurus.ca average and a 2024 Sequoia at $52,000 against ~$90,500 (both now within 5%, and in `valuation-calibration.test.ts`), as do Maserati's Grecale by trim and Karma, a thin market kept at low confidence, and the Avalanche and Explorer Sport Trac, pickups that anchored on SUV classes (a 2012 Avalanche read $12,000 against ~$15,000); older Tacomas, JK and TJ Wranglers, the FJ Cruiser and the 370Z hold level late in life (a 2010 FJ Cruiser read $12,000 against ~US$20,600, a 2008 Tacoma $11,250 against ~US$13,300), and a Civic EPA filed as a subcompact no longer falls on the economy curve (a 2008 read $4,900 against ~US$6,500); C5 and C6 Corvettes hold value like the later cars and anchor at today's prices (a 2008 read $17,000 against a ~US$33,000 average, a C6 Z06 was priced as a base car), in `valuation-calibration.test.ts` at the ~1.2 Canada/US listing ratio; supercars, BMW M2/M3/M4 and the GT-R follow a flatter curve than the exotic one (a 2017 Huracán keeps ~80% of today's sticker, a Bentayga ~30%), checked against a handful of US listing averages, and are never labelled better than medium confidence. Collector cars (`utils/collector-cars.ts`: first-gen NSX, MkIV Supra, air-cooled 911, limited-run 911s, SLS, Elise, Lancer Evolution, STI S209, Viper (Dodge's and SRT's), Chevrolet SS, Ford GT, 20-year-old Ferraris and Lamborghinis, hypercars…, and the first RAV4 EV, whose 328 retail cars trade among enthusiasts) are deliberately not valued, and neither are cars never sold to the public (`utils/not-retailed.ts`: the leased EV1, EV Plus, Fit EV, Clarity EV and fuel-cell cars, the MINI E and ActiveE trials, fleet cars such as the Ranger EV, EPIC minivans, BYD e6, Lordstown Endurance and Motional's Ioniq 5 robotaxi, and the Postal Service's Explorers): with no used market, the depreciation figure (a 1999 EV1 read $8,750) is a price nobody can pay. Both carry `ownership.unvalued` (`utils/unvalued.ts`) with the reason, which the car page shows in place of its value and costs. |
| Hydrogen and natural gas fuel cost       | EPA's own annual figure, converted to CAD; the calculator's price inputs do not apply                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Rate limits                              | In-memory per instance; on serverless each instance counts separately                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| CSP                                      | Locked down: `script-src 'self' 'wasm-unsafe-eval'` (VIN OCR), Wikimedia for images, mirrored in `vercel.json`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Photos                                   | 16,598 own-year Commons files in `car-photos.json`; after nearest-year borrow within a generation, 23,648 cars (63%) show a photo. The rest use body-type illustrations. No dealer/listing photos. Monthly `car-photos` workflow can raise the own-year rate.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `server/data/raw/`                       | Gitignored; the data pipeline needs network access to EPA and NHTSA                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

## Outstanding work

### Data

- [x] Aspiration-aware horsepower matcher (`scripts/lib/horsepower-match.ts`); re-run
      `npm run build-horsepower --workspace=server` when EPA test-car files are reachable
      (this environment got HTTP 403 from epa.gov) to refresh `horsepower-enrichment.json`
- [x] NHTSA coverage documented against live `nhtsa-ratings.json` (12,982 tests); further
      gains need another `fetch-public-data.ts nhtsa-ratings` pass on GitHub Actions, then
      `build-nhtsa-ratings` + `build-runtime-db` (not `build-enrichment`, which is EPA-only)
- [ ] A source for torque, seats and towing beyond the makers' sheets, and for sizes beyond Transport Canada’s 80%
- [ ] Raise Commons photo attach rate via the monthly `car-photos` workflow

### Product and platform

- [x] Model-year landing pages under `/models/:make/:model/:year`, using existing model-family
      keys (not raw EPA carlines). Only years with ≥2 configurations get a page or sitemap entry.
- [x] `script-src 'self'` CSP (plus `'wasm-unsafe-eval'` for self-hosted VIN OCR), mirrored in
      `vercel.json`. Vercel's analytics load from the site's own `/_vercel/` paths, so they
      need no exception.
- [x] Regional cost assumptions for every province (StatCan pump prices + province-specific
      insurance, electricity, registration)
- [x] Garage shortlist diffs, recall alert banner (Dream Garage and Shared Garage)
- [x] Model-year SEO/SSR shells so Vercel share/unfurl hits do not soft-404
- [ ] Shared rate-limit store if abuse appears on serverless

## Git & deployment notes

CI runs on pushes to `main`, on pull requests, and on manual dispatch.

---

## License

ISC
