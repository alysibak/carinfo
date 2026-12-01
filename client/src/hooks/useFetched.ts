import { useEffect, useState } from 'react';
import { isHttpError } from '../services/http';

export type FetchStatus = 'loading' | 'ready' | 'missing' | 'error';

/**
 * What a page loads for its address: the data, and whether it is still on
 * its way, was not found (a 404) or could not be loaded. A new key loads
 * afresh; an answer for an old key is dropped.
 */
export function useFetched<T>(key: string, load: () => Promise<T>) {
  const [state, setState] = useState<{ key: string; data: T | null; status: FetchStatus }>({
    key,
    data: null,
    status: 'loading',
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ key, data: null, status: 'loading' });
    load()
      .then((data) => {
        if (active) setState({ key, data, status: 'ready' });
      })
      .catch((err) => {
        if (!active) return;
        setState({
          key,
          data: null,
          status: isHttpError(err) && err.status === 404 ? 'missing' : 'error',
        });
      });
    return () => {
      active = false;
    };
    // `load` is a new function each render; the key says what it loads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);

  const current = state.key === key ? state : { key, data: null, status: 'loading' as const };
  return { ...current, retry: () => setAttempt((n) => n + 1) };
}
