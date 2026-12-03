import { useLayoutEffect, type RefObject } from 'react';

/** On a phone, a row of choices is one line that swipes; wider, it wraps. */
export const SWIPE_ROW =
  '-mx-4 px-4 sm:mx-0 sm:px-0 flex sm:flex-wrap gap-2 overflow-x-auto sm:overflow-visible scrollbar-none overscroll-x-contain';

/**
 * Brings a swiping row's chosen chip into view: "Seats and seat belts" sits
 * at the far end. Chips with a hidden word for screen readers need `relative`,
 * or the word escapes the row and widens the page.
 */
export function useChosenInView(ref: RefObject<HTMLElement | null>, chosen: string) {
  useLayoutEffect(() => {
    const row = ref.current;
    const chip = row?.querySelector<HTMLElement>('[aria-current="page"], [aria-pressed="true"]');
    if (!row || !chip) return;
    const rowBox = row.getBoundingClientRect();
    const box = chip.getBoundingClientRect();
    if (box.left < rowBox.left || box.right > rowBox.right) {
      row.scrollLeft += box.left - rowBox.left - 16;
    }
  }, [ref, chosen]);
}
