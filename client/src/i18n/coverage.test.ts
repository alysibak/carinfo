import { readFileSync, readdirSync, statSync } from 'fs';
import { join, relative } from 'path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import fr from './fr';

/**
 * Every text marked for translation has a French entry, and each entry keeps
 * its English's placeholders ({count}) and element tags (<0>…</0>). Only
 * literal text can be checked, which is why labels kept in lists are marked
 * with msg('…') where they are written. The server marks the sentences it
 * sends, and the words both sides share, the same way.
 */
const SRC = join(__dirname, '..');
const SERVER = join(SRC, '../../server/src');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    // i18n/ itself only shows how to call t() in its comments.
    if (statSync(path).isDirectory()) {
      return ['i18n', 'test'].includes(name) ? [] : sourceFiles(path);
    }
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

function unescape(body: string): string {
  return body.replace(/\\(u\{?[0-9a-fA-F]+\}?|.)/g, (_, code: string) => {
    if (code === 'n') return '\n';
    if (code === 't') return '\t';
    if (code[0] === 'u') return String.fromCodePoint(parseInt(code.replace(/[u{}]/g, ''), 16));
    return code;
  });
}

const STRING = String.raw`(['"\x60])((?:\\.|(?!\1)[^\\])*?)\1`;
const MARKED = new RegExp(String.raw`\b(?:t|msg)\(\s*${STRING}`, 'g');
const PLURAL = new RegExp(
  String.raw`\btp\(\s*[^,()]+,\s*${STRING}\s*,\s*${STRING.replace(/\\1/g, '\\3')}`,
  'g',
);
/** One text or another: t(count === 1 ? 'car' : 'cars'). */
const EITHER = new RegExp(
  String.raw`\b(?:t|msg)\(\s*[^'"\x60()]*\?\s*${STRING}\s*:\s*${STRING.replace(/\\1/g, '\\3')}`,
  'g',
);

function marked(): Map<string, string> {
  const found = new Map<string, string>();
  for (const file of [...sourceFiles(SRC), ...sourceFiles(SERVER)]) {
    const code = readFileSync(file, 'utf8');
    const where = relative(SRC, file);
    for (const match of code.matchAll(MARKED)) {
      if (match[1] === '`' && match[2].includes('${')) continue;
      found.set(unescape(match[2]), where);
    }
    for (const pattern of [PLURAL, EITHER]) {
      for (const match of code.matchAll(pattern)) {
        found.set(unescape(match[2]), where);
        found.set(unescape(match[4]), where);
      }
    }
  }
  return found;
}

/** Attributes whose text people read or hear, ours and the browser's. */
const READ =
  /^(?:aria-label|alt|title|placeholder|label|hint|note|heading|subtitle|description|detail|message|suffix|unit|backLabel|confirmLabel)$/;

/** Names, units and codes that are the same in both languages. */
const SAME =
  /^(?:NHTSA:?|CarInfo|Pro|\(?CC BY-SA 4\.0\)?|English|Français|L\/100 km|km|\/kWh|\/L)$/;

/** The literals an expression in the page renders: loading ? '…' : 'Search'. */
function rendered(node: ts.Expression | undefined): ts.LiteralLikeNode[] {
  if (!node) return [];
  if (ts.isStringLiteralLike(node)) return [node];
  if (ts.isParenthesizedExpression(node)) return rendered(node.expression);
  if (ts.isConditionalExpression(node)) {
    return [...rendered(node.whenTrue), ...rendered(node.whenFalse)];
  }
  if (ts.isTemplateExpression(node)) {
    return [
      node.head,
      ...node.templateSpans.flatMap((span) => [...rendered(span.expression), span.literal]),
    ];
  }
  if (ts.isBinaryExpression(node)) {
    const { left, operatorToken, right } = node;
    if (operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) return rendered(right);
    return ['||', '??', '+'].includes(operatorToken.getText())
      ? [...rendered(left), ...rendered(right)]
      : [];
  }
  return [];
}

/** "components/SearchBar.tsx:269: Search", for each text on a page that never goes through t(). */
function untranslated(file: string): string[] {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const found: string[] = [];
  const check = (node: ts.LiteralLikeNode) => {
    const text = node.text
      .replace(/&[a-z]+;/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!/\p{L}{2}/u.test(text) || SAME.test(text)) return;
    const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
    found.push(`${relative(SRC, file)}:${line + 1}: ${text}`);
  };
  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node)) check(node);
    else if (ts.isJsxExpression(node) && !ts.isJsxAttribute(node.parent)) {
      rendered(node.expression).forEach(check);
    } else if (ts.isJsxAttribute(node) && READ.test(node.name.getText(source))) {
      const value = node.initializer;
      if (value && ts.isStringLiteral(value)) check(value);
      else if (value && ts.isJsxExpression(value)) rendered(value.expression).forEach(check);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

const shape = (text: string) => [...text.matchAll(/\{(\w+)\}|<\/?(\d+)>/g)].map((m) => m[0]).sort();

/** Entries whose English is put together in code: a part's name, and "a typical compact SUV". */
const BUILT = /^(?:part:|a typical )/;

describe('French coverage', () => {
  it('has a French entry for every text marked for translation', () => {
    const missing = [...marked()].filter(([text]) => !(text in fr));
    expect(missing.map(([text, file]) => `${file}: ${text}`)).toEqual([]);
  });

  it('sends every text written in a page through t()', () => {
    // The search button said "Search" to French readers.
    const pages = sourceFiles(SRC).filter((file) => file.endsWith('.tsx'));
    expect(pages.flatMap(untranslated)).toEqual([]);
  });

  it('keeps each entry’s placeholders and element tags', () => {
    const broken = Object.entries(fr).filter(([en, french]) => {
      return JSON.stringify(shape(en)) !== JSON.stringify(shape(french));
    });
    expect(broken.map(([en]) => en)).toEqual([]);
  });

  it('translates each text once: a second entry in another file silently won', () => {
    // The theme named "Light" read "Lampe", the camera's.
    const files = import.meta.glob<{ default: Record<string, string> }>('./fr/!(index).ts', {
      eager: true,
    });
    const count = new Map<string, number>();
    for (const { default: entries } of Object.values(files)) {
      for (const text of Object.keys(entries)) count.set(text, (count.get(text) ?? 0) + 1);
    }
    expect(count.size).toBe(Object.keys(fr).length);
    expect([...count].filter(([, n]) => n > 1).map(([text]) => text)).toEqual([]);
  });

  it('keeps no entry for a text the site no longer says', () => {
    const texts = marked();
    expect(Object.keys(fr).filter((text) => !texts.has(text) && !BUILT.test(text))).toEqual([]);
  });
});
