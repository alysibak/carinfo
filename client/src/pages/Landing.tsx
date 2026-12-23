import { Link, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import SearchBar from '../components/SearchBar';
import SiteHeader from '../components/SiteHeader';
import SiteFooter from '../components/SiteFooter';
import BestSellers from '../components/BestSellers';
import LatestRecalls from '../components/LatestRecalls';
import { loadBestSellers } from '../services/bestSellers';
import FeaturedCluster from '../components/FeaturedCluster';
import type { BestSellers as BestSellerList } from '../types/car.types';
import RecentlyViewed from '../components/RecentlyViewed';
import { usePageMeta } from '../utils/pageMeta';
import CompareTray from '../components/CompareTray';
import MobileTabBar from '../components/MobileTabBar';
import { useCarStore } from '../stores/carStore';
import { msg, t } from '../i18n';
import { useLastSearchStore } from '../stores/lastSearchStore';
import { isInstalledApp } from '../utils/installPrompt';
import {
  LIFESTYLE_PRESETS,
  RECORD_PRESETS,
  presetToSearchQuery,
  type BrowsePreset,
} from '../config/browseTaxonomy';
import { searchQueryToParams } from '../utils/searchParams';
import { onPhone, thisDevice } from '../utils/installPlatform';

const VIN_PATTERN = /^[A-HJ-NPR-Z0-9]{17}$/i;

/** The shapes and power most look for, each a search of every make. */
const CAR_SHORTCUTS = [
  { to: '/search?sort=relevance&body=suv', label: msg('SUVs') },
  { to: '/search?sort=relevance&body=sedan', label: msg('Sedans') },
  { to: '/search?sort=relevance&body=truck', label: msg('Pickups') },
  { to: '/search?sort=relevance&body=hatchback', label: msg('Hatchbacks') },
  { to: '/search?sort=relevance&body=minivan', label: msg('Minivans') },
  { to: '/search?sort=relevance&fuel=electric', label: msg('Electric') },
  { to: '/search?sort=relevance&fuel=hybrid', label: msg('Hybrids') },
];

/** A preset's search, as a link. */
const presetLink = (preset: BrowsePreset) =>
  `/search?${searchQueryToParams(presetToSearchQuery(preset), 1).toString()}`;

/** Where to start when the name is not known yet: other pages' records. */
const RECORD_PAGES = [
  { to: '/problems', label: msg('Search by problem') },
  { to: '/years-to-avoid', label: msg('Years to avoid') },
  { to: '/best-used', label: msg('Best used by budget') },
];

/** The ways in beside the search box. */
const WAYS_IN = [
  {
    to: '/vin',
    title: msg('Check a car'),
    note: msg(
      'By its VIN or a screenshot of its ad: the exact car, and any recall that says not to drive it.',
    ),
  },
  {
    to: '/find',
    title: msg('Help me choose a car'),
    note: msg('Three questions: what it carries, what it runs on, how new.'),
  },
  {
    to: '/vehicles',
    title: msg('Recall check'),
    note: msg('Heavy-duty pickups and vans, child car seats and tires'),
  },
];

export default function Landing() {
  const lastSearch = useLastSearchStore((state) => state.search);
  const lastSearchLabel = useLastSearchStore((state) => state.label);
  // The best sellers, for the car read out beside the headline on a wide screen.
  const [bestSellers, setBestSellers] = useState<BestSellerList | null>(null);
  useEffect(() => {
    let active = true;
    loadBestSellers()
      .then((list) => {
        if (active) setBestSellers(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  usePageMeta(
    t('Compare cars with facts you can check'),
    t(
      'Look up 35,000+ versions of cars since 1995: fuel use and range from official EPA tests, NHTSA crash ratings when on file, and rated power, in Canadian units, each marked with its source.',
    ),
  );
  const [heroQuery, setHeroQuery] = useState('');
  const navigate = useNavigate();
  // On a phone, in the browser: how to put CarInfo on its home screen.
  const [offerInstall] = useState(() => onPhone(thisDevice()) && !isInstalledApp());

  // Links to the old 3-question quiz land on its successor.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('quiz') === '1') {
      navigate('/find', { replace: true });
    }
  }, [navigate]);
  const compareCount = useCarStore((s) => s.comparedCars.length);
  const trayPad =
    compareCount > 0
      ? 'pb-[max(var(--tabbar-height),calc(4.25rem+env(safe-area-inset-bottom)))] tabbar-shown:pb-(--tabbar-height)'
      : 'pb-(--tabbar-height)';

  const handleHeroSearch = (q: string) => {
    const trimmed = q.trim();
    if (VIN_PATTERN.test(trimmed)) {
      navigate(`/vin?vin=${encodeURIComponent(trimmed.toUpperCase())}`);
      return;
    }
    const params = new URLSearchParams();
    if (trimmed) {
      params.set('q', trimmed);
      params.set('sort', 'relevance');
    }
    navigate(`/search?${params.toString()}`);
  };

  return (
    <div className={`min-h-screen bg-black text-white ${trayPad}`}>
      {/* The landing page renders outside Layout, so it carries its own skip
          link and main landmark — without them keyboard users had to tab
          through the whole header, and screen readers found no main region. */}
      <a href="#main-content" className="skip-link">
        {t('Skip to content')}
      </a>

      <SiteHeader transparentUntilScroll />

      <main
        id="main-content"
        tabIndex={-1}
        className="focus:outline-hidden scroll-mt-(--header-height)"
      >
        <section className="aurora bg-black border-b border-zinc-900">
          {/* A fine grid under the light, fading out toward the edges. */}
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-[linear-gradient(rgb(255_255_255/0.045)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255/0.045)_1px,transparent_1px)] bg-size-[56px_56px] [mask-image:radial-gradient(ellipse_75%_65%_at_40%_35%,#000_25%,transparent_80%)]"
          />
          <div className="page-wrap pt-10 pb-10 md:pt-16 md:pb-12 lg:pt-20 lg:pb-14">
            {/* The words and the search on the left; on a wide screen, beside
                them, one best seller read out as a car page reads every car. */}
            <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_25rem] lg:gap-12 xl:gap-16 lg:items-start">
              <div className="min-w-0">
                <div className="max-w-3xl min-w-0">
                  <p className="flex items-center gap-3 text-sm font-medium text-zinc-300 mb-5">
                    <span aria-hidden className="h-px w-10 bg-accent" />
                    {t('Public records, in plain words')}
                  </p>
                  {/* The promise, not the brand: the header already says CarInfo. */}
                  <h1 className="display-text text-balance text-[2.6rem] sm:text-6xl lg:text-[3.4rem] xl:text-[4.6rem] pb-2 mb-5">
                    {t('Compare cars with facts you can check')}
                  </h1>
                  <p className="text-base md:text-lg text-zinc-300 leading-relaxed mb-7 md:mb-9 max-w-2xl">
                    {t(
                      'Any car or truck since 1995: running costs where you live, crash tests, complaints and recalls in Canada. Every figure shows its source.',
                    )}
                  </p>

                  <div className="max-w-2xl">
                    <SearchBar
                      value={heroQuery}
                      onChange={setHeroQuery}
                      onSubmit={handleHeroSearch}
                      size="hero"
                      placeholder={t('Make, model, or VIN')}
                      siteSearch
                    />
                    {lastSearch && lastSearchLabel && (
                      <Link
                        to={`/search${lastSearch}`}
                        className="mt-2 text-sm text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-600 min-h-[44px] inline-flex items-center"
                      >
                        {t('Your last search: {label}', { label: lastSearchLabel })}
                      </Link>
                    )}
                  </div>
                </div>

                {/* Cars by shape and power, a tap from the box. */}
                <nav aria-label={t('Browse cars')} className="mt-8 md:mt-10">
                  <h2 className="eyebrow mb-3">{t('Or browse cars')}</h2>
                  <ul className="flex flex-wrap gap-2">
                    {CAR_SHORTCUTS.map((shortcut) => (
                      <li key={shortcut.to}>
                        <Link to={shortcut.to} className="chip min-h-[44px] px-4">
                          {t(shortcut.label)}
                        </Link>
                      </li>
                    ))}
                    <li>
                      <Link
                        to="/makes"
                        className="chip min-h-[44px] px-4 text-white underline underline-offset-4 decoration-zinc-600"
                      >
                        {t('Every make, A to Z →')}
                      </Link>
                    </li>
                  </ul>
                </nav>
              </div>
              {bestSellers && <FeaturedCluster list={bestSellers} className="hidden lg:block" />}
            </div>

            {/* The other ways in, side by side and alike: they were two buttons
                and a card, each its own shape. */}
            <ul className="mt-10 md:mt-12 grid grid-cols-1 md:grid-cols-3 gap-2">
              {WAYS_IN.map((way) => (
                <li key={way.to} className="min-w-0">
                  <Link to={way.to} className="choice-tile h-full">
                    <span className="min-w-0">
                      <span className="block text-[15px] font-semibold text-white">
                        {t(way.title)}
                      </span>
                      <span className="block mt-0.5 text-[13px] text-zinc-400 leading-snug">
                        {t(way.note)}
                      </span>
                    </span>
                    <span aria-hidden className="text-zinc-500 shrink-0">
                      →
                    </span>
                  </Link>
                </li>
              ))}
              {/* Phones only: the row above is three across from a tablet's width up. */}
              {offerInstall && (
                <li className="min-w-0 md:hidden">
                  <Link to="/install" className="choice-tile h-full">
                    <span className="flex items-center gap-3 min-w-0">
                      <img
                        src="/apple-touch-icon.png"
                        alt=""
                        width={36}
                        height={36}
                        className="w-9 h-9 rounded-[9px] shrink-0"
                      />
                      <span className="min-w-0">
                        <span className="block text-[15px] font-semibold text-white">
                          {t('Put CarInfo on your phone')}
                        </span>
                        <span className="block mt-0.5 text-[13px] text-zinc-400 leading-snug">
                          {t('On your home screen it opens like an app. No app store.')}
                        </span>
                      </span>
                    </span>
                    <span aria-hidden className="text-zinc-500 shrink-0">
                      →
                    </span>
                  </Link>
                </li>
              )}
            </ul>
          </div>
        </section>

        <div className="page-wrap">
          <RecentlyViewed className="pt-8 sm:pt-10" />
        </div>

        {/* Not sure of the name: what it is for, or a record to keep to, each a
            search. They were a page of their own and eight shortlists. */}
        <section id="start" className="scroll-mt-20">
          <div className="page-wrap section-y grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-12">
            <div>
              <h2 className="section-title mb-4">{t('Start from what it’s for')}</h2>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {LIFESTYLE_PRESETS.map((preset) => (
                  <li key={preset.id} className="min-w-0">
                    <Link to={presetLink(preset)} className="choice-tile h-full">
                      <span className="min-w-0">
                        <span className="block text-[15px] font-semibold text-white">
                          {t(preset.label)}
                        </span>
                        <span className="block mt-0.5 text-[13px] text-zinc-400 leading-snug">
                          {t(preset.description)}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="section-title mb-2">{t('A clean record')}</h2>
              <p className="text-sm text-zinc-400 mb-4">
                {t('From NHTSA, Transport Canada and Équité Association, not from us.')}
              </p>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {RECORD_PRESETS.map((preset) => (
                  <li key={preset.id} className="min-w-0">
                    <Link to={presetLink(preset)} className="choice-tile h-full">
                      <span className="min-w-0">
                        <span className="block text-[15px] font-semibold text-white">
                          {t(preset.label)}
                        </span>
                        <span className="block mt-0.5 text-[13px] text-zinc-400 leading-snug">
                          {t(preset.description)}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                {RECORD_PAGES.map((page) => (
                  <li key={page.to}>
                    <Link
                      to={page.to}
                      className="inline-flex items-center min-h-[44px] text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700 hover:decoration-zinc-400"
                    >
                      {t(page.label)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Rules between sections run edge to edge, as on every other page. */}
        <div className="border-t border-zinc-900">
          <div className="page-wrap section-y">
            <BestSellers />
          </div>
        </div>

        {/* What changed lately: the newest recalls, so the front page is never the same for long. */}
        <div className="border-t border-zinc-900">
          <div className="page-wrap section-y">
            <LatestRecalls />
          </div>
        </div>
      </main>

      <SiteFooter />

      <CompareTray />
      <MobileTabBar />
    </div>
  );
}
