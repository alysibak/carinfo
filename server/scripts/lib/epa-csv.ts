/**
 * EPA's vehicles.csv, the source of every listing. A refresh has to read EPA's
 * current file: a copy saved by an earlier run silently leaves out every car
 * EPA has certified since, so the scripts download it unless told otherwise.
 */
import { existsSync, mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import { HttpError, fetchBuffer } from './fetch.js';

/**
 * Where EPA serves the file: plain and zipped, under both of fueleconomy.gov's
 * names. The zip answered 503 to the refreshes of December 2026, so one
 * failing address is no reason to give up on the others.
 */
const EPA_URLS = ['https://www.fueleconomy.gov', 'https://fueleconomy.gov'].flatMap((host) => [
  `${host}/feg/epadata/vehicles.csv`,
  `${host}/feg/epadata/vehicles.csv.zip`,
]);

/** The full EPA file is tens of megabytes; allow a slow link, not a hung one. */
const DOWNLOAD_TIMEOUT_MS = 5 * 60_000;

/**
 * Once every address has failed, wait and ask again: an overloaded server
 * often answers a few minutes later.
 */
const RETRY_WAITS_MS = [60_000, 5 * 60_000];

function reasonOf(error: unknown): string {
  if (error instanceof HttpError) return `answered ${error.status}`;
  if (!(error instanceof Error)) return String(error);
  return error.cause instanceof Error ? `${error.message} (${error.cause.message})` : error.message;
}

async function unzipCsv(zip: Buffer, rawDir: string, csvPath: string): Promise<void> {
  const zipPath = join(rawDir, 'vehicles.csv.zip');
  writeFileSync(zipPath, zip);
  const { execSync } = await import('child_process');
  if (process.platform === 'win32') {
    execSync(
      `powershell -Command "Expand-Archive -Path '${zipPath}' -DestinationPath '${rawDir}' -Force"`,
      { stdio: 'inherit' },
    );
  } else {
    execSync(`unzip -o "${zipPath}" -d "${rawDir}"`, { stdio: 'inherit' });
  }
  if (!existsSync(csvPath)) throw new Error(`${zipPath} held no vehicles.csv`);
}

/** Download EPA's current vehicles.csv into `rawDir` and return its path. */
export async function downloadEpaCsv(rawDir: string): Promise<string> {
  mkdirSync(rawDir, { recursive: true });
  const csvPath = join(rawDir, 'vehicles.csv');
  const failures: string[] = [];

  for (const wait of [0, ...RETRY_WAITS_MS]) {
    if (wait > 0) {
      console.log(`Every address failed; asking again in ${wait / 60_000} min...`);
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
    for (const url of EPA_URLS) {
      console.log(`Downloading EPA's current vehicles.csv from ${url}...`);
      try {
        const file = await fetchBuffer(url, DOWNLOAD_TIMEOUT_MS);
        if (url.endsWith('.zip')) await unzipCsv(file, rawDir, csvPath);
        else writeFileSync(csvPath, file);
        return csvPath;
      } catch (error) {
        console.log(`  ${reasonOf(error)}`);
        failures.push(`${url}: ${reasonOf(error)}`);
      }
    }
  }
  throw new Error(`EPA's vehicles.csv could not be downloaded:\n  ${failures.join('\n  ')}`);
}
