import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

/**
 * Vercel refuses a deployment outright, before building, when a function's
 * file pattern runs past 256 characters: every deploy failed in a second.
 */
describe('vercel.json', () => {
  it('keeps each function’s file patterns within the 256 characters Vercel accepts', () => {
    const config = JSON.parse(readFileSync(join(__dirname, '../../vercel.json'), 'utf8')) as {
      functions?: Record<string, Record<string, unknown>>;
    };
    for (const [name, fn] of Object.entries(config.functions ?? {})) {
      for (const key of ['includeFiles', 'excludeFiles']) {
        const pattern = fn[key];
        if (typeof pattern === 'string') {
          expect(pattern.length, `${name} ${key}`).toBeLessThanOrEqual(256);
        }
      }
    }
  });
});
