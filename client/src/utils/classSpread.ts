/** Laying out a class spread (components/AgainstRivals.tsx). */

/** Where the car stands: the larger of "more than n" and "less than n", or the middle. */
export function standing(
  car: number,
  rivals: number[],
): { side: 'more' | 'less' | 'middle'; n: number } {
  const under = rivals.filter((v) => v < car).length;
  const over = rivals.filter((v) => v > car).length;
  if (under === over) return { side: 'middle', n: 0 };
  return under > over ? { side: 'more', n: under } : { side: 'less', n: over };
}

/**
 * Dots set along a line by value, each lifted into the nearest free lane
 * where it would cover another: 0, then one below, one above, and so on.
 */
export function lanes(xs: number[], taken: Array<[number, number]> = [], gap = 3.4): number[] {
  const placed = [...taken];
  return xs.map((x) => {
    // Two lanes either side at most: past that, dots share the middle.
    for (const lane of [0, 1, -1, 2, -2]) {
      if (placed.every(([px, pl]) => pl !== lane || Math.abs(px - x) >= gap)) {
        placed.push([x, lane]);
        return lane;
      }
    }
    return 0;
  });
}

/** A class's name inside a sentence: "Compact SUV" reads "compact SUV", "Electric SUV" "electric SUV". */
export function inSentence(name: string): string {
  return name
    .split(' ')
    .map((word) => (/^[A-Z0-9]{2,}$/.test(word) ? word : word.toLowerCase()))
    .join(' ');
}
