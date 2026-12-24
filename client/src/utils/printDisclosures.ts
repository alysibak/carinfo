/**
 * Paper cannot open a disclosure, so what a closed one held went missing from
 * a printed page: a car's full specifications, a recall's remedy, a part's
 * known fixes. Each closed <details> opens for the print and closes again
 * after it; one hidden on paper (the version picker) is left as it was.
 */
export function installPrintDisclosures(): void {
  let opened: HTMLDetailsElement[] = [];
  window.addEventListener('beforeprint', () => {
    opened = [
      ...document.querySelectorAll<HTMLDetailsElement>('details:not([open]):not(.print\\:hidden)'),
    ];
    for (const details of opened) details.open = true;
  });
  window.addEventListener('afterprint', () => {
    for (const details of opened) details.open = false;
    opened = [];
  });
}
