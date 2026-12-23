export const MAX_COMPARE = 5;

/** Parse a comma-separated compare/share list. Dedupes and caps at max. */
/**
 * The cars a shared garage's link holds: a free garage's ten, with room over
 * for a Pro one's, and the link still short enough for any server to take.
 */
export const MAX_SHARED_CARS = 50;

export function parseCompareIds(raw: string | null | undefined, max = MAX_COMPARE): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const part of raw.split(',')) {
    const id = part.trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
    if (ids.length >= max) break;
  }
  return ids;
}

export function formatCompareIds(ids: string[], max = MAX_COMPARE): string {
  return parseCompareIds(ids.join(','), max).join(',');
}
