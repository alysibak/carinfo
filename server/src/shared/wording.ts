/**
 * How the words both sides use are said: in the reader's language in the app,
 * which passes its own t(), and in English on the pages and emails the server
 * writes. The French of a text passed to t() here is in the client's
 * dictionary, whose coverage test reads the server's files too.
 */
export interface Wording {
  t(text: string, vars?: Record<string, string | number>): string;
  /** A number as the reader writes it: "1.5" or "1,5", "7,599" or "7 599". */
  number(value: number, decimals?: number): string;
}

/**
 * Marks a text the server sends as it is and the app translates where it
 * shows it, as msg() does in the client.
 */
export function msg(text: string): string {
  return text;
}

/** English, for what the server writes. */
export const ENGLISH: Wording = {
  t: (text, vars) =>
    text.replace(/\{(\w+)\}/g, (match, key: string) =>
      vars && key in vars ? String(vars[key]) : match,
    ),
  number: (value, decimals = 0) =>
    value.toLocaleString('en-CA', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }),
};
