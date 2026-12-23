import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { usePageMeta } from './pageMeta';

function Missing() {
  usePageMeta('Model not found');
  return <h1>Model not found</h1>;
}

/** A page, and in its place when nothing is found, what says so. */
function Page({ name, missing }: { name: string; missing: boolean }) {
  usePageMeta(name);
  return missing ? <Missing /> : <h1>{name}</h1>;
}

describe('usePageMeta', () => {
  it('lets what stands in for a page name the tab, and gives it back after', () => {
    const { rerender } = render(<Page name="Toyota RAV4" missing={false} />);
    expect(document.title).toBe('Toyota RAV4 | CarInfo');
    rerender(<Page name="Toyota RAV4" missing />);
    expect(document.title).toBe('Model not found | CarInfo');
    // Back to a model that is there: the page kept it, so its name is unchanged.
    rerender(<Page name="Toyota RAV4" missing={false} />);
    expect(document.title).toBe('Toyota RAV4 | CarInfo');
  });

  it('keeps the stand-in’s name while the page’s own changes underneath', () => {
    const { rerender } = render(<Page name="Model" missing />);
    expect(document.title).toBe('Model not found | CarInfo');
    rerender(<Page name="Toyota RAV4" missing />);
    expect(document.title).toBe('Model not found | CarInfo');
    rerender(<Page name="Toyota RAV4" missing={false} />);
    expect(document.title).toBe('Toyota RAV4 | CarInfo');
  });

  it('leaves the tab to the next page once the last one goes', () => {
    const first = render(<Page name="Toyota RAV4" missing={false} />);
    first.unmount();
    expect(document.title).toBe('Toyota RAV4 | CarInfo');
    render(<Page name="Honda Civic" missing={false} />);
    expect(document.title).toBe('Honda Civic | CarInfo');
  });
});
