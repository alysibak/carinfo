/**
 * The last item, or undefined for none: what `.at(-1)` gives, for the browsers
 * the client is built for. Safari before 15.4 and Chrome before 92 have no
 * `.at()`, and Node 20's types had declared it for the client all the same.
 */
export function lastItem<T>(items: readonly T[]): T | undefined {
  return items[items.length - 1];
}
