import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { reportError } from '../utils/errorReporting';
import { isReloading, reloadFresh } from '../utils/staleBuildRecovery';
import { t } from '../i18n';

/** A page's code that did not load: a newer build is out, or the connection dropped. */
const CODE_FAILED =
  /dynamically imported module|Importing a module script failed|Unable to preload CSS/i;

interface Props {
  children: ReactNode;
  /**
   * Shown in place of the children when they fail, instead of the full-page
   * error. For a part of a page the rest can do without, such as the home
   * page's counts: one widget reading a field its response lacked took the
   * whole home page down.
   */
  fallback?: ReactNode;
}

interface State {
  error: Error | null;
}

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // A page whose code is being fetched anew from the latest build is no crash.
    if (isReloading()) return;
    console.error('[CarInfo] uncaught render error', error, info.componentStack);
    // The crash reports leave out the browser's own words for code that did
    // not load: a reload fixes most. One that reached this screen was not
    // fixed, so it goes in, named by the page's code file.
    const failed = CODE_FAILED.test(error.message)
      ? new Error(
          `A page's code did not load (${/\/assets\/([\w.-]+?)-[\w-]{8}\./.exec(error.message)?.[1] ?? 'unnamed'})`,
        )
      : error;
    reportError(failed, 'boundary', { componentStack: info.componentStack });
  }

  render() {
    if (!this.state.error) return this.props.children;
    if (this.props.fallback !== undefined) return this.props.fallback;

    // With no connection, a page whose code was never stored cannot load: say
    // so, and point at the page that works without one.
    const offline = !navigator.onLine;
    // The newest build on its way: a reload is under way (staleBuildRecovery.ts).
    const updating = !offline && isReloading();
    // A page's code that failed to load stays failed until the page reloads,
    // into the newest build: drawing the page again only failed again.
    const codeFailed = !offline && CODE_FAILED.test(this.state.error.message);
    return (
      <div className="min-h-[50vh] bg-black text-white flex items-center justify-center px-6">
        <div className="text-center max-w-md">
          <h1 className="page-title mb-3">
            {offline
              ? t('No connection')
              : updating
                ? t('Updating CarInfo')
                : codeFailed
                  ? t('This page didn’t load')
                  : t('Something went wrong')}
          </h1>
          <p className="text-sm text-zinc-400 leading-relaxed mb-8">
            {offline
              ? t(
                  'This page needs a connection to load. The VIN page and its camera work without one.',
                )
              : updating
                ? t('A newer version of CarInfo is out. Loading it now.')
                : codeFailed
                  ? t(
                      'CarInfo may have been updated since this page opened. Reload to get the newest version.',
                    )
                  : t(
                      'This page hit an unexpected error. Your garage and compare list on this device are unchanged. Try again, or go back to search.',
                    )}
          </p>
          {!updating && (
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                className="btn-primary"
                onClick={() =>
                  offline
                    ? window.location.reload()
                    : codeFailed
                      ? reloadFresh()
                      : this.setState({ error: null })
                }
              >
                {codeFailed ? t('Reload') : t('Try again')}
              </button>
              <Link to={offline ? '/vin' : '/search'} className="btn-secondary">
                {offline ? t('VIN page') : t('Search')}
              </Link>
            </div>
          )}
        </div>
      </div>
    );
  }
}
