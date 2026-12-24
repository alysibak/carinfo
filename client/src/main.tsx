import './stores/displayStore';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { installIntentPrefetch, prefetchForPath } from './utils/prefetch';
import { installStaleBuildRecovery } from './utils/staleBuildRecovery';
import { installSpotlight } from './utils/spotlight';
import { installPrintDisclosures } from './utils/printDisclosures';
import { installErrorReporting } from './utils/errorReporting';
import { listenForInstallPrompt } from './utils/installPrompt';
import LocaleRoot from './i18n/LocaleRoot';
import { applyLocale } from './i18n';
import { detectLocale, useLocaleStore } from './i18n/store';
// Fonts are self-hosted: loading them from Google sent every visitor's IP to a
// third party and put two extra origins in front of first paint. The weights
// match what the Google Fonts URL requested, so rendering is unchanged.
import '@fontsource/archivo/400.css';
import '@fontsource/archivo/500.css';
import '@fontsource/archivo/600.css';
import '@fontsource/archivo/700.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/ibm-plex-mono/600.css';
import '@fontsource/ibm-plex-mono/700.css';
import './index.css';

installErrorReporting();
installStaleBuildRecovery();
installSpotlight();
installPrintDisclosures();
// The browser offers to install the app once, early: kept for the Install page's button.
listenForInstallPrompt();
// The language first: a page in French asks for its recalls' notices in French.
const initial = detectLocale();
applyLocale(initial);
// The page's data starts on its way alongside the page's code, and a link's
// before it is followed.
prefetchForPath(window.location.pathname);
installIntentPrefetch();

if (import.meta.env.PROD) {
  window.addEventListener(
    'load',
    () => {
      import('./utils/analytics').then((m) => m.installAnalytics()).catch(() => {});
      // The VIN page and its camera, kept for use with no signal (service-worker.js).
      if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
    },
    { once: true },
  );
}

// The sign-in client loads in its own chunks, so the entry chunk stays free
// of it. See components/AuthProvider.tsx and components/AuthHeaderSlot.tsx.
const render = () =>
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <LocaleRoot>{(locale) => <App key={locale} />}</LocaleRoot>
    </React.StrictMode>,
  );

// French readers wait for the French dictionary rather than see English first.
// Should it not load, the page is in English, whole.
if (initial === 'fr') {
  useLocaleStore
    .getState()
    .setLocale('fr', { remember: false })
    .catch(() => applyLocale('en'))
    .finally(render);
} else {
  render();
}
