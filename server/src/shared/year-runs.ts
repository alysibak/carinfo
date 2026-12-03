/** Consecutive years as runs: 2003, 2004, 2005, 2008 → [[2003, 2005], [2008, 2008]]. */
export function yearRuns(years: number[]): Array<[number, number]> {
  const sorted = [...new Set(years)].sort((a, b) => a - b);
  const runs: Array<[number, number]> = [];
  for (const year of sorted) {
    const last = runs[runs.length - 1];
    if (last && year === last[1] + 1) last[1] = year;
    else runs.push([year, year]);
  }
  return runs;
}

/** [[2003, 2008], [2016, 2016]] → "2003–2008, 2016". */
export const yearRunsText = (runs: Array<[number, number]>) =>
  runs.map(([from, to]) => (from === to ? `${from}` : `${from}–${to}`)).join(', ');
