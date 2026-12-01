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

/** A class's name inside a sentence: "Compact SUV" reads "compact SUV", "Electric SUV" "electric SUV". */
export function inSentence(name: string): string {
  return name
    .split(' ')
    .map((word) => (/^[A-Z0-9]{2,}$/.test(word) ? word : word.toLowerCase()))
    .join(' ');
}
