import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import { builtFilesIn, keepPreviousBuild } from './keep-previous-build';

/** A live site as the build sees it: its pages and its built files. */
const LIVE: Record<string, string> = {
  '/': '<script type="module" crossorigin src="/assets/index-AAAAAAAA.js"></script><link rel="stylesheet" crossorigin href="/assets/index-BBBB_BBB.css">',
  '/sw.js':
    'const BUILD = {"version":"1","shell":["/index.html","/assets/index-AAAAAAAA.js"],"vin":["/assets/VinDecoder-CCCC-CCC.js","/assets/vinWork.worker-HHHHHHHH.js"],"garage":[],"ocr":"/ocr/x"};',
  '/assets/index-AAAAAAAA.js':
    'const m=["assets/ui-EEEEEEEE.js"];import("./Landing-DDDDDDDD.js");const c="text-12345678.js";',
  '/assets/index-BBBB_BBB.css':
    '@font-face{src:url(/assets/archivo-latin-400-normal-FFFFFFFF.woff2) format("woff2")}',
  '/assets/VinDecoder-CCCC-CCC.js': 'import{a}from"./index-AAAAAAAA.js";',
  '/assets/vinWork.worker-HHHHHHHH.js': 'self.onmessage=()=>{};',
  '/assets/Landing-DDDDDDDD.js': 'export default 1;',
  '/assets/archivo-latin-400-normal-FFFFFFFF.woff2': 'wOF2',
  '/assets/ui-EEEEEEEE.js': 'import("./deep-GGGGGGGG.js");',
  '/assets/deep-GGGGGGGG.js': 'export const deep=1;',
};

const fromLive = (site: Record<string, string>) => async (url: string) => {
  const path = url.replace('https://live.example', '');
  return path in site
    ? { ok: true, body: Buffer.from(site[path]) }
    : { ok: false, body: Buffer.from('') };
};

let dir = '';
afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
});

describe('builtFilesIn', () => {
  it('finds the built files a page, a worker or code names, however it names them', () => {
    expect(builtFilesIn(LIVE['/'])).toEqual(['index-AAAAAAAA.js', 'index-BBBB_BBB.css']);
    expect(builtFilesIn(LIVE['/sw.js'])).toEqual([
      'index-AAAAAAAA.js',
      'VinDecoder-CCCC-CCC.js',
      'vinWork.worker-HHHHHHHH.js',
    ]);
    expect(builtFilesIn(LIVE['/assets/index-BBBB_BBB.css'])).toEqual([
      'archivo-latin-400-normal-FFFFFFFF.woff2',
    ]);
  });
});

describe('keepPreviousBuild', () => {
  it('copies the live build’s files the new build lacks, following its code', async () => {
    dir = mkdtempSync(join(tmpdir(), 'assets-'));
    // The new build has one of the live build's files already: same name, same content.
    writeFileSync(join(dir, 'ui-EEEEEEEE.js'), LIVE['/assets/ui-EEEEEEEE.js']);
    writeFileSync(join(dir, 'index-NEWNEWNE.js'), 'new build');

    const result = await keepPreviousBuild('https://live.example', dir, fromLive(LIVE));

    expect(readdirSync(dir).sort()).toEqual([
      'Landing-DDDDDDDD.js',
      'VinDecoder-CCCC-CCC.js',
      'archivo-latin-400-normal-FFFFFFFF.woff2',
      // Named only by a file the new build already had.
      'deep-GGGGGGGG.js',
      'index-AAAAAAAA.js',
      'index-BBBB_BBB.css',
      'index-NEWNEWNE.js',
      'ui-EEEEEEEE.js',
      'vinWork.worker-HHHHHHHH.js',
    ]);
    expect(result.kept).toBe(7);
    expect(readFileSync(join(dir, 'index-AAAAAAAA.js'), 'utf8')).toBe(
      LIVE['/assets/index-AAAAAAAA.js'],
    );
    // The new build's own files are left as they are.
    expect(readFileSync(join(dir, 'index-NEWNEWNE.js'), 'utf8')).toBe('new build');
  });

  it('adds nothing, and does not throw, when the live site cannot be reached', async () => {
    dir = mkdtempSync(join(tmpdir(), 'assets-'));
    const result = await keepPreviousBuild('https://live.example', dir, async () => null);
    expect(result).toEqual({ kept: 0, bytes: 0 });
    expect(readdirSync(dir)).toEqual([]);
  });

  it('stops at its limit on files', async () => {
    dir = mkdtempSync(join(tmpdir(), 'assets-'));
    const result = await keepPreviousBuild('https://live.example', dir, fromLive(LIVE), {
      files: 2,
      bytes: 1e9,
      requestMs: 1000,
      totalMs: 10_000,
    });
    expect(result.kept).toBe(2);
  });
});
