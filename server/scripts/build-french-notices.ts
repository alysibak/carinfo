/**
 * Transport Canada writes every recall notice in English and in French. The
 * site's records keep the English; this keeps the French, by recall number,
 * for its pages in French:
 *
 *   data/recalls-canada-fr.json
 *
 * It covers the recalls in data/recalls-canada.json and data/vehicles.json, so
 * it runs after the scripts that build those.
 *
 * Usage: tsx scripts/build-french-notices.ts <folder with the public data>
 */
import { readFileSync, writeFileSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { recallRows } from './lib/recall-rows.js';
import { plainNotice } from './lib/vehicle-names.js';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const DATA = resolve(scriptDir, '..', 'data');
const folder = resolve(process.argv[2] ?? join(DATA, 'public'));

/** The recalls one of the site's files holds, by number. */
function numbersIn(file: string): string[] {
  const { recalls } = JSON.parse(readFileSync(join(DATA, file), 'utf8')) as {
    recalls: Record<string, unknown>;
  };
  return Object.keys(recalls);
}

async function main(): Promise<void> {
  const wanted = new Set([...numbersIn('recalls-canada.json'), ...numbersIn('vehicles.json')]);
  const notices: Record<string, string> = {};
  for await (const row of recallRows(folder)) {
    const number = row.RECALL_NUMBER_NUM?.trim();
    if (!number || !wanted.has(number) || notices[number]) continue;
    const text = plainNotice(row.COMMENT_FTXT ?? '');
    if (text) notices[number] = text;
  }
  writeFileSync(
    join(DATA, 'recalls-canada-fr.json'),
    JSON.stringify({
      source: 'https://ouvert.canada.ca/data/fr/dataset/1ec92326-47ef-4110-b7ca-959fab03f96d',
      builtAt: new Date().toISOString(),
      notices,
    }),
  );
  console.log(
    `Recall notices in French: ${Object.keys(notices).length} of the ${wanted.size} recalls on file`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
