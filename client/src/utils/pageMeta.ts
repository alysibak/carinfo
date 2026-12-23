import { useEffect, useState } from 'react';
import { msg, t } from '../i18n';

const DEFAULT_TITLE = msg('CarInfo | Compare cars with facts you can check');
const DEFAULT_DESCRIPTION = msg(
  'Fuel use from EPA tests, crash-test stars from NHTSA, recalls in Canada and owners’ complaints for every car since 1995, in litres and kilometres. Anything we estimate is marked.',
);

/** The path the document was served for; server-rendered tags describe it. */
const INITIAL_PATH = typeof window !== 'undefined' ? window.location.pathname : '';

/**
 * Remove page-specific tags the server rendered (canonical, og:url, JSON-LD,
 * robots noindex) once the SPA has navigated elsewhere. They describe the page
 * the document was served for; left in place they would claim car A's
 * canonical and structured data while showing car B.
 */
function dropServerTagsAfterNavigation(): void {
  if (window.location.pathname === INITIAL_PATH) return;
  document.querySelectorAll('[data-ssr]').forEach((el) => el.remove());
}

/**
 * Keep a page out of search results while it is showing. The static host
 * answers unknown paths with the app shell and a 200, so this tag is how a
 * crawler that renders the page learns it is a "not found".
 */
export function useNoIndex(): void {
  useEffect(() => {
    const tag = document.createElement('meta');
    tag.name = 'robots';
    tag.content = 'noindex';
    document.head.appendChild(tag);
    return () => tag.remove();
  }, []);
}

/** Each page's name, and its stand-ins', by the order they first rendered in. */
const names = new Map<number, { title?: string; description?: string }>();
let rendered = 0;

/** The tab and the description, from the innermost name on screen. */
function showInnermostName(): void {
  const { title, description } = names.get(Math.max(...names.keys())) ?? {};
  const fullTitle = title ? `${title} | CarInfo` : t(DEFAULT_TITLE);
  const desc = description ?? t(DEFAULT_DESCRIPTION);
  document.title = fullTitle;
  const setMeta = (selector: string, attr: string, value: string) => {
    const el = document.querySelector(selector);
    if (el) el.setAttribute(attr, value);
  };
  setMeta('meta[name="description"]', 'content', desc);
  setMeta('meta[property="og:title"]', 'content', fullTitle);
  setMeta('meta[property="og:description"]', 'content', desc);
  setMeta('meta[name="twitter:title"]', 'content', fullTitle);
  setMeta('meta[name="twitter:description"]', 'content', desc);
}

/**
 * Names the tab and describes the page while this is on screen. A page and
 * what stands in for it ("Model not found" in place of a model) both name
 * it: the innermost wins, and once it goes, the page's own name as it is
 * then comes back. Written by whichever ran last, Back from a model that was
 * not found to one that was kept "Model not found" in the tab: the page had
 * kept its model, so its own name had not changed, and was not written again.
 */
export function usePageMeta(title?: string, description?: string) {
  // Numbered as it first renders, where a page comes before what it shows.
  const [order] = useState(() => rendered++);
  useEffect(() => {
    dropServerTagsAfterNavigation();
    names.set(order, { title, description });
    showInnermostName();
  }, [order, title, description]);
  useEffect(
    () => () => {
      names.delete(order);
      // The last page gone: the next one names the tab as it opens.
      if (names.size > 0) showInnermostName();
    },
    [order],
  );
}
