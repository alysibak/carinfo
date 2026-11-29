import { useEffect, useState } from 'react';

/**
 * Whether a media query matches, kept up to date as the window changes size
 * or a phone turns. False where the browser cannot say (tests, old browsers).
 */
export function useMediaQuery(query: string): boolean {
  const read = () =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(query).matches;
  const [matches, setMatches] = useState(read);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const list = window.matchMedia(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener('change', update);
    return () => list.removeEventListener('change', update);
  }, [query]);

  return matches;
}
