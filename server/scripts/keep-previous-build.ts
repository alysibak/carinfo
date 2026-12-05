/**
 * Keeps the live site's code in the new deploy, beside the new build's own,
 * so a page from the build before still finds its code.
 *
 * Every deploy renames the code files: each is named for its content. A tab
 * opened before the deploy, or a phone whose service worker opened the shell
 * it had stored (on a slow connection), asks for the old names. Those went
 * with the old deploy, and the page failed to load ("Something went wrong")
 * until it was reloaded into the new build. With the live build's files
 * carried over, one deploy back keeps working.
 *
 * Runs in Vercel's build, after the client's, against the project's own live
 * site (VERCEL_PROJECT_PRODUCTION_URL; PREVIOUS_BUILD_ORIGIN to try it
 * elsewhere). The live build's files are found from its index.html and its
 * service worker's file lists, then by following its code: each file names
 * the files it loads. A file the new build already has is the same file
 * (same name, same content). Anything that fails is skipped: this never
 * fails a build.
 */
import { existsSync, readFileSync, writeFileSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';

const here = dirname(fileURLToPath(import.meta.url));
const ASSETS = resolve(here, '../../client/dist/assets');

/** A built file's name, as Vite writes it: `name-hash.ext`, the hash 8 characters. */
const BUILT_FILE = /[\w.-]+-[\w-]{8}\.(?:js|css|woff2?|webp|png|svg|wasm)\b/g;
/** Files that name others: code and styles. */
const NAMES_OTHERS = /\.(?:js|css)$/;
const LIMITS = { files: 800, bytes: 80 * 1024 * 1024, requestMs: 15_000, totalMs: 120_000 };
const AT_ONCE = 8;

/** The built files a page, a service worker or a code or style file names. */
export function builtFilesIn(text: string): string[] {
  return [...new Set(text.match(BUILT_FILE) ?? [])];
}

type Get = (url: string) => Promise<{ ok: boolean; body: Buffer } | null>;

async function get(url: string): Promise<{ ok: boolean; body: Buffer } | null> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(LIMITS.requestMs) });
    return { ok: response.ok, body: Buffer.from(await response.arrayBuffer()) };
  } catch {
    return null;
  }
}

/**
 * Copies into `assetsDir` every file of the build live at `origin` that it
 * lacks. Returns how many files it added, and their size.
 */
export async function keepPreviousBuild(
  origin: string,
  assetsDir: string,
  fetchFile: Get = get,
  limits = LIMITS,
): Promise<{ kept: number; bytes: number }> {
  const started = Date.now();
  const seen = new Set<string>();
  const queue: string[] = [];
  const add = (names: string[]) => {
    for (const name of names) {
      if (seen.has(name) || seen.size >= limits.files) continue;
      seen.add(name);
      queue.push(name);
    }
  };
  for (const page of ['/', '/sw.js']) {
    const answer = await fetchFile(`${origin}${page}`);
    if (answer?.ok) add(builtFilesIn(answer.body.toString('utf8')));
  }

  let kept = 0;
  let bytes = 0;
  const within = () => Date.now() - started < limits.totalMs && bytes < limits.bytes;
  const work = async () => {
    while (queue.length && within()) {
      const name = queue.shift()!;
      const local = join(assetsDir, name);
      let body: Buffer;
      if (existsSync(local)) {
        body = readFileSync(local);
      } else {
        const answer = await fetchFile(`${origin}/assets/${name}`);
        // Not every name-like string in code is a file: those are 404s.
        if (!answer?.ok || !answer.body.length) continue;
        body = answer.body;
        writeFileSync(local, body);
        kept += 1;
        bytes += body.length;
      }
      if (NAMES_OTHERS.test(name)) add(builtFilesIn(body.toString('utf8')));
    }
  };
  // Workers take names as the files already read add them; a worker that
  // finds the queue empty while others still read ends, and the rest go on.
  while (queue.length && within()) await Promise.all(Array.from({ length: AT_ONCE }, work));
  return { kept, bytes };
}

async function main(): Promise<void> {
  const override = process.env.PREVIOUS_BUILD_ORIGIN?.trim();
  const live = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  const origin = override || (process.env.VERCEL && live ? `https://${live}` : '');
  if (!origin) {
    console.log('[keep-previous-build] not a Vercel build: nothing to carry over.');
    return;
  }
  if (!existsSync(ASSETS)) {
    console.log('[keep-previous-build] no client build to add to.');
    return;
  }
  try {
    const { kept, bytes } = await keepPreviousBuild(origin.replace(/\/+$/, ''), ASSETS);
    console.log(
      `[keep-previous-build] kept ${kept} files (${(bytes / 1024 / 1024).toFixed(1)} MB) from ${origin}.`,
    );
  } catch (error) {
    console.warn('[keep-previous-build] skipped:', error);
  }
}

if (process.argv[1]?.endsWith('keep-previous-build.ts')) void main();
