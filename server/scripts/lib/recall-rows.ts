import { createReadStream } from 'fs';
import { join } from 'path';
import { createGunzip } from 'zlib';
import { parse } from 'csv-parse';

/** Transport Canada's recall database, where fetch-public-data.ts puts it. */
export function recallsPath(folder: string): string {
  return join(folder, 'canada-recalls', 'vrdb_full_monthly.csv.gz');
}

/**
 * Its rows: one for each model and year a recall covers, with the whole notice
 * on every one, in English (COMMENT_ETXT) and French (COMMENT_FTXT).
 */
export function recallRows(folder: string): AsyncIterable<Record<string, string>> {
  return createReadStream(recallsPath(folder))
    .pipe(createGunzip())
    .pipe(parse({ columns: true, bom: true, relax_column_count: true, relax_quotes: true }));
}
