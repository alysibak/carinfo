import { describe, expect, it } from 'vitest';
import { installPrintDisclosures } from './printDisclosures';

describe('installPrintDisclosures', () => {
  it('opens closed disclosures for the print, and closes them after', () => {
    document.body.innerHTML = `
      <details id="specs"><summary>All specifications</summary><p>Wheelbase</p></details>
      <details id="recall" open><summary>Recall</summary><p>Remedy</p></details>
      <details id="versions" class="print:hidden"><summary>Change version</summary></details>`;
    const [specs, recall, versions] = ['specs', 'recall', 'versions'].map(
      (id) => document.getElementById(id) as HTMLDetailsElement,
    );
    installPrintDisclosures();

    window.dispatchEvent(new Event('beforeprint'));
    expect([specs.open, recall.open, versions.open]).toEqual([true, true, false]);

    window.dispatchEvent(new Event('afterprint'));
    // The one the reader had opened stays open.
    expect([specs.open, recall.open, versions.open]).toEqual([false, true, false]);
  });
});
