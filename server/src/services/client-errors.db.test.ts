import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  closeTestDatabase,
  hasTestDatabase,
  useTestDatabase,
} from '../__tests__/helpers/testDb.js';
import { getPool } from '../db/pool.js';
import { MAX_KINDS, recordClientError } from './client-errors.service.js';

const report = (message: string) => ({ source: 'window' as const, message, path: '/search' });

describe.skipIf(!hasTestDatabase)('crash reports (Postgres)', () => {
  beforeAll(useTestDatabase);
  beforeEach(async () => {
    await getPool().query('TRUNCATE client_errors');
  });
  afterAll(closeTestDatabase);

  const onFile = async () =>
    (
      await getPool().query<{ message: string; count: number }>(
        `SELECT message, count FROM client_errors WHERE message LIKE '%real%' ORDER BY message`,
      )
    ).rows;

  it('counts the same crash once, and another apart', async () => {
    await recordClientError(report('a real crash on line 10'));
    await recordClientError(report('a real crash on line 22'));
    await recordClientError(report('another real crash'));
    expect(await onFile()).toEqual([
      { message: 'a real crash on line 10', count: 2 },
      { message: 'another real crash', count: 1 },
    ]);
  });

  it('takes no new kind past its limit, and goes on counting those it has', async () => {
    await recordClientError(report('a real crash'));
    await getPool().query(
      `INSERT INTO client_errors (fingerprint, source, message, path)
       SELECT 'made-up-' || n, 'window', 'made up', '/' FROM generate_series(1, $1) AS n`,
      [MAX_KINDS],
    );
    await recordClientError(report('one more real crash'));
    await recordClientError(report('a real crash'));
    expect(await onFile()).toEqual([{ message: 'a real crash', count: 2 }]);
  });
});
