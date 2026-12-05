import { Suspense, lazy, useMemo, useState, type ReactNode } from 'react';
import { PageHeader } from '../components/PageHeader';
import ShareButton from '../components/ShareButton';
import { Chevron, foldSummaryClass } from '../components/ui';
import { useInstallState } from '../hooks/useInstallState';
import { isInstalledApp, promptInstall } from '../utils/installPrompt';
import { onPhone, thisDevice, type InstallPlatform } from '../utils/installPlatform';
import { usePageMeta } from '../utils/pageMeta';
import { rich } from '../i18n/rich';
import { msg, t } from '../i18n';

// Only a computer shows the code, so a phone never loads its encoder.
const QrCode = lazy(() => import('../components/QrCode'));

interface Guide {
  title: string;
  steps: string[];
  note?: string;
}

/**
 * Where each browser keeps it, in its own words. In a step, <0>…</0> is a
 * button's or a menu item's name as the phone shows it, <1>…</1> a menu's
 * symbol, and <2>…</2> the Share button, drawn with its icon.
 */
const GUIDES: Record<InstallPlatform, Guide> = {
  'iphone-safari': {
    title: msg('iPhone or iPad, in Safari'),
    steps: [
      msg('Tap <2>Share</2>: in the toolbar, or under <1>⋯</1> beside the address bar.'),
      msg('Scroll down and tap <0>Add to Home Screen</0>.'),
      msg('Leave <0>Open as Web App</0> on if it is shown, then tap <0>Add</0>.'),
    ],
  },
  'iphone-browser': {
    title: msg('iPhone or iPad, in Chrome, Edge or Firefox'),
    steps: [
      msg(
        'Tap <2>Share</2>: in Chrome, at the right of the address bar; in Edge or Firefox, in the menu.',
      ),
      msg('Tap <0>Add to Home Screen</0>, then <0>Add</0>.'),
    ],
    note: msg('Not offered? Open this page in Safari and follow its steps.'),
  },
  'in-app': {
    title: msg('Open this page in your browser first'),
    steps: [
      msg('Open the app’s menu, often <1>⋯</1> at a top corner.'),
      msg('Choose <0>Open in browser</0>, or <0>Open in Safari</0>.'),
      msg('This page then shows the steps for that browser.'),
    ],
    note: msg(
      'Apps such as Instagram and Facebook open links in a browser of their own, which can’t add CarInfo to your home screen.',
    ),
  },
  'android-chrome': {
    title: msg('Android, in Chrome'),
    steps: [
      msg('Tap <1>⋮</1> at the top right.'),
      msg('Tap <0>Add to Home screen</0> or <0>Install app</0>.'),
      msg('Tap <0>Install</0>.'),
    ],
    note: msg(
      'If Chrome offers to install CarInfo at the bottom of the screen, that does the same.',
    ),
  },
  'android-samsung': {
    title: msg('Android, in Samsung Internet'),
    steps: [
      msg('Tap <1>≡</1> at the bottom right.'),
      msg('Tap <0>Add page to</0>, then <0>Home screen</0>.'),
      msg('Tap <0>Add</0>.'),
    ],
    note: msg('If an install icon shows in the address bar, tapping it does the same.'),
  },
  'android-browser': {
    title: msg('Android, in another browser'),
    steps: [
      msg('Open the browser’s menu: <1>⋮</1> or <1>≡</1>.'),
      msg('Tap <0>Install</0> or <0>Add to Home screen</0>.'),
    ],
    note: msg('Neither there? Open this page in Chrome and follow its steps.'),
  },
  'computer-chromium': {
    title: msg('Computer, in Chrome or Edge'),
    steps: [
      msg('Click the install icon at the right of the address bar.'),
      msg('Click <0>Install</0>.'),
    ],
    note: msg(
      'No icon? In Chrome, open <1>⋮</1>, then <0>Cast, save, and share</0>, then <0>Install page as app</0>. In Edge, open <1>⋯</1>, then <0>Apps</0>, then <0>Install this site as an app</0>.',
    ),
  },
  'mac-safari': {
    title: msg('Mac, in Safari'),
    steps: [msg('Choose <0>File</0>, then <0>Add to Dock</0>.'), msg('Click <0>Add</0>.')],
    note: msg('CarInfo then opens from the Dock, in a window of its own.'),
  },
  'computer-other': {
    title: msg('Computer, in another browser'),
    steps: [
      msg('Open CarInfo in Chrome or Edge, or in Safari on a Mac, and follow its steps below.'),
    ],
    note: msg('Or bookmark it: everything works the same in the browser.'),
  },
};

/** The rest, phones first, under a fold. */
const ORDER: InstallPlatform[] = [
  'iphone-safari',
  'android-chrome',
  'android-samsung',
  'iphone-browser',
  'android-browser',
  'computer-chromium',
  'mac-safari',
];

/** What installing gives, all of it true of this site (client/service-worker.js). */
const GIVES: Array<[string, string]> = [
  [
    msg('One tap from your home screen'),
    msg('CarInfo opens full screen, like any app, without the browser’s bars around it.'),
  ],
  [
    msg('A VIN scanner that works with no signal'),
    msg(
      'Once you have opened the VIN page, its camera reads a VIN with no signal, as on a dealer’s lot, and looks it up when you are back online.',
    ),
  ],
  [
    msg('Saved cars, offline'),
    msg('The cars saved in your garage open with no signal, as they were last loaded.'),
  ],
  [
    msg('Shortcuts on the icon'),
    msg(
      'On Android, press and hold the icon to go straight to the VIN scanner, search, the latest recalls or your garage.',
    ),
  ],
  [
    msg('Nothing to download or update'),
    msg(
      'No app store and no account. It is the website itself, so it is always the latest version.',
    ),
  ],
];

/** A menu's symbol, named for a screen reader. */
const SYMBOL_NAMES: Record<string, string> = {
  '⋮': msg('More'),
  '⋯': msg('More'),
  '≡': msg('Menu'),
};

const asLabel = (children: ReactNode) => <b className="font-semibold text-white">{children}</b>;

const asSymbol = (children: ReactNode) => (
  <kbd className="relative inline-flex items-center justify-center min-w-[1.75em] h-[1.5em] px-1 mx-0.5 border border-zinc-600 bg-zinc-900 font-sans font-semibold text-white leading-none align-[-0.25em]">
    <span aria-hidden>{children}</span>
    <span className="sr-only">{t(SYMBOL_NAMES[String(children)] ?? '')}</span>
  </kbd>
);

const asShare = (children: ReactNode) => (
  <b className="font-semibold text-white whitespace-nowrap">
    <svg
      viewBox="0 0 24 24"
      className="inline-block w-[1.15em] h-[1.15em] mr-1 align-[-0.2em] text-accent"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      aria-hidden
    >
      <path d="M12 3v12M7.5 7.5 12 3l4.5 4.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 12v7.5h14V12" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
    {children}
  </b>
);

const say = (text: string) => rich(t(text), [asLabel, asSymbol, asShare]);

function Steps({ guide }: { guide: Guide }) {
  return (
    <>
      <ol className="mt-3 border-t border-zinc-800">
        {guide.steps.map((step, index) => (
          <li
            key={step}
            className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3 py-3.5 border-b border-zinc-800"
          >
            <span className="text-lg font-bold tabular-nums leading-7 text-accent">
              {index + 1}
            </span>
            <span className="text-[15px] leading-7 text-zinc-200">{say(step)}</span>
          </li>
        ))}
      </ol>
      {guide.note && (
        <p className="mt-3 text-sm text-zinc-400 leading-relaxed">{say(guide.note)}</p>
      )}
    </>
  );
}

/**
 * Putting CarInfo on a phone's home screen. The steps for the phone in hand
 * come first, read from its browser, with the browser's own Install button
 * where it offers one; on a computer, a code the phone's camera opens. The
 * other phones' steps are a tap away, for helping someone else.
 */
export default function InstallApp() {
  const platform = useMemo(thisDevice, []);
  const standalone = useMemo(isInstalledApp, []);
  const { prompt, installed } = useInstallState();
  const [outcome, setOutcome] = useState<'accepted' | 'dismissed' | null>(null);
  const phone = onPhone(platform);
  const guide = GUIDES[platform];
  const others = ORDER.filter((other) => other !== platform);
  const link = `${window.location.origin}/install`;

  usePageMeta(
    t('Put CarInfo on your phone'),
    t(
      'Add CarInfo to your home screen and it opens like an app, full screen, with no app store and no account. The steps for iPhone, Android and computers.',
    ),
  );

  const install = async () => {
    const result = await promptInstall();
    if (result !== 'unavailable') setOutcome(result);
  };

  const done = standalone || installed || outcome === 'accepted';
  const status = standalone
    ? t('You are using CarInfo from your home screen.')
    : installed || outcome === 'accepted'
      ? t('Installed. CarInfo is on your home screen, or with your apps.')
      : outcome === 'dismissed'
        ? t('Not installed. The steps below do the same, any time.')
        : '';

  // What it looks like on the home screen, with the browser's own Install where it offers one.
  const appCard = (
    <>
      <div className="flex items-center gap-4 p-4 border border-zinc-800 bg-zinc-950">
        <img
          src="/apple-touch-icon.png"
          alt=""
          width={56}
          height={56}
          className="w-14 h-14 rounded-[13px] shrink-0"
        />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold text-white">CarInfo</p>
          <p className="text-[13px] text-zinc-400">{t('Free · No app store · No account')}</p>
        </div>
        {done ? (
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent">
            <svg
              viewBox="0 0 16 16"
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              aria-hidden
            >
              <path d="m3 8.5 3 3 7-7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {t('Installed')}
          </span>
        ) : (
          prompt && (
            <button type="button" onClick={install} className="btn-primary shrink-0">
              {t('Install')}
            </button>
          )
        )}
      </div>
      {/* Empty until the browser's dialog answers: then it takes the room it needs. */}
      <p role="status" className="mt-2 empty:mt-0 text-sm text-zinc-300">
        {status}
      </p>
    </>
  );

  return (
    <div className="page-wrap pt-8 sm:pt-10 pb-16">
      <PageHeader
        title={t('Put CarInfo on your phone')}
        subtitle={t(
          'Add it to your home screen and it opens like an app: full screen, in one tap. No app store, no account, nothing to update.',
        )}
        actions={<ShareButton url={link} title={t('Put CarInfo on your phone')} />}
      />

      {/* One column on a phone: the steps, what you get, the other phones. On a
          wide screen, what you get stands beside the steps. */}
      <div className="grid grid-cols-1 items-start lg:grid-cols-[minmax(0,42rem)_minmax(0,1fr)] lg:gap-x-16 xl:gap-x-24">
        <div className="min-w-0">
          {(phone || standalone) && appCard}

          {!phone && !standalone && (
            <section aria-labelledby="on-your-phone">
              <h2 id="on-your-phone" className="block-title">
                {t('Open it on your phone')}
              </h2>
              <div className="mt-4 flex flex-col sm:flex-row sm:items-center gap-5">
                <Suspense fallback={<div className="w-40 h-40 shrink-0 bg-zinc-900" />}>
                  <QrCode
                    text={link}
                    label={t('A code that opens this page on your phone')}
                    className="w-40 h-40 shrink-0"
                  />
                </Suspense>
                <p className="text-[15px] text-zinc-300 leading-relaxed">
                  {t(
                    'Point your phone’s camera at the code. This page opens there, with the steps for that phone.',
                  )}
                </p>
              </div>
            </section>
          )}

          {!standalone && (
            <section aria-labelledby="install-steps" className={phone ? 'mt-6' : 'mt-10'}>
              <h2 id="install-steps" className="block-title">
                {phone ? t(guide.title) : t('Or install it on this computer')}
              </h2>
              {!phone && (
                <>
                  <p className="mt-1 text-sm text-zinc-400">{t(guide.title)}</p>
                  <div className="mt-4">{appCard}</div>
                </>
              )}
              <Steps guide={guide} />
            </section>
          )}
        </div>

        <section
          aria-labelledby="install-gives"
          className="min-w-0 mt-10 lg:mt-0 lg:col-start-2 lg:row-start-1 lg:row-span-2"
        >
          <h2 id="install-gives" className="block-title">
            {t('What you get')}
          </h2>
          <dl className="mt-3 border-t border-zinc-800">
            {GIVES.map(([what, detail]) => (
              <div key={what} className="py-3.5 border-b border-zinc-800">
                <dt className="text-[15px] font-semibold text-white">{t(what)}</dt>
                <dd className="mt-0.5 text-sm text-zinc-400 leading-relaxed">{t(detail)}</dd>
              </div>
            ))}
          </dl>
        </section>

        <div className="min-w-0 lg:col-start-1">
          <details className="group/others mt-10" open={standalone || undefined}>
            <summary
              className={`${foldSummaryClass} justify-start min-h-[44px] text-[15px] font-semibold text-white hover:text-accent`}
            >
              {standalone
                ? t('Steps for every phone and computer')
                : t('Steps for other phones and computers')}
              <Chevron className="w-3.5 h-3.5 text-zinc-500 group-open/others:rotate-180" />
            </summary>
            <div className="mt-2 space-y-8">
              {(standalone ? ORDER : others).map((other) => (
                <div key={other}>
                  <h3 className="text-base font-semibold text-white">{t(GUIDES[other].title)}</h3>
                  <Steps guide={GUIDES[other]} />
                </div>
              ))}
            </div>
          </details>

          <p className="mt-10 text-xs text-zinc-500 leading-relaxed">
            {t('To remove it, press and hold the icon and remove it, as you would any app.')}
          </p>
        </div>
      </div>
    </div>
  );
}
