import { Link, useNavigate } from 'react-router-dom';
import { useEffect, useMemo, useState } from 'react';
import SearchBar from '../components/SearchBar';
import SiteHeader from '../components/SiteHeader';
import SiteFooter from '../components/SiteFooter';
import BestSellers, { useBestSellers, usePhotoFallback } from '../components/BestSellers';
import RecentlyViewed from '../components/RecentlyViewed';
import BodyTypeIllustration from '../components/BodyTypeIllustration';
import { usePageMeta } from '../utils/pageMeta';
import CompareTray from '../components/CompareTray';
import MobileTabBar from '../components/MobileTabBar';
import { useCarStore } from '../stores/carStore';
import { msg, t } from '../i18n';
import { useLastSearchStore } from '../stores/lastSearchStore';
import { BODY_TYPES } from '../config/browseTaxonomy';
import { carPhotoSources } from '../utils/carImages';
import type { BestSellers as BestSellerList } from '../types/car.types';

type BestSellerModel = BestSellerList['models'][number];

const VIN_PATTERN = /^[A-HJ-NPR-Z0-9]{17}$/i;

/** The shapes and power most look for, each a search of every make. */
const CAR_SHORTCUTS = [
  { to: '/home?sort=relevance&body=suv', label: msg('SUVs') },
  { to: '/home?sort=relevance&body=sedan', label: msg('Sedans') },
  { to: '/home?sort=relevance&body=truck', label: msg('Pickups') },
  { to: '/home?sort=relevance&body=hatchback', label: msg('Hatchbacks') },
  { to: '/home?sort=relevance&body=minivan', label: msg('Minivans') },
  { to: '/home?sort=relevance&fuel=electric', label: msg('Electric') },
  { to: '/home?sort=relevance&fuel=hybrid', label: msg('Hybrids') },
];

/** The body styles shown as pictures, most bought first. */
const BODY_TILES = [
  'suv',
  'sedan',
  'truck',
  'hatchback',
  'minivan',
  'coupe',
  'wagon',
  'convertible',
];

/** The other ways in, beside the search box. */
const WAYS_IN = [
  {
    to: '/vin',
    title: msg('Check a VIN'),
    note: msg('Scan or type it to see the exact car, its recalls and whether the work was done.'),
  },
  {
    to: '/find',
    title: msg('Help me choose'),
    note: msg('Three questions: what it carries, what it runs on, how new.'),
  },
  {
    to: '/vehicles',
    title: msg('Not a car?'),
    note: msg('Recalls for motorcycles, RVs, trailers, ATVs, snowmobiles, car seats and tires.'),
  },
];

/** Where the figures come from, each said once here and on every figure. */
const SOURCES = [
  { name: 'Transport Canada', note: msg('Recalls issued in Canada') },
  {
    name: 'NHTSA',
    note: msg('Crash tests, owner complaints, defect investigations and service bulletins'),
  },
  { name: 'U.S. EPA', note: msg('Fuel use, electric range and emissions tests') },
  { name: 'Statistics Canada', note: msg('Pump prices by province, for running costs') },
  { name: 'Équité Association', note: msg('The most stolen vehicles in Canada') },
];

/** Today's day of the year: the hero's car changes once a day, not on every visit. */
function dayOfYear(date = new Date()): number {
  return Math.floor((date.getTime() - new Date(date.getFullYear(), 0, 0).getTime()) / 86_400_000);
}

/** The car in the photo, linking its page, and who took the photo (CC BY-SA). */
function HeroCaption({ model, className }: { model: BestSellerModel; className: string }) {
  return (
    <Link
      to={model.path}
      className={`block text-xs leading-snug text-zinc-400 hover:text-white ${className}`}
    >
      <span className="text-zinc-200">{t('Pictured: {model}', { model: model.label })}</span>
      {' · '}
      {t('Canada’s no. {rank} seller', { rank: model.rank })}
      {' · '}
      {t('Photo: {credit}', { credit: model.photo?.credit ?? '' })}
    </Link>
  );
}

const arrow = (
  <span aria-hidden className="inline-block transition-transform group-hover:translate-x-1">
    →
  </span>
);

export default function Landing() {
  const lastSearch = useLastSearchStore((state) => state.search);
  const lastSearchLabel = useLastSearchStore((state) => state.label);
  usePageMeta(
    t('Know the car before you buy it.'),
    t(
      'Look up 35,000+ versions of cars since 1995: fuel use and range from official EPA tests, NHTSA crash ratings when on file, and rated power, in Canadian units, each marked with its source.',
    ),
  );
  const [heroQuery, setHeroQuery] = useState('');
  const navigate = useNavigate();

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

  // The car behind the headline: one of the five best sellers with a photo.
  const { data: bestSellers } = useBestSellers();
  const featured = useMemo(() => {
    const withPhotos = (bestSellers?.models ?? [])
      .slice(0, 5)
      .filter((model) => carPhotoSources(model.photo).length > 0);
    return withPhotos.length ? withPhotos[dayOfYear() % withPhotos.length] : null;
  }, [bestSellers]);
  const featuredSources = useMemo(() => carPhotoSources(featured?.photo), [featured]);
  const [heroPhoto, onHeroError] = usePhotoFallback(featuredSources);
  const showPhoto = Boolean(featured && heroPhoto);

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
    navigate(`/home?${params.toString()}`);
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

      <main id="main-content" tabIndex={-1} className="focus:outline-hidden">
        {/* A real car behind the words, under the header: above them on a
            phone, beside them on a wide screen. */}
        <section className="relative isolate -mt-(--header-height) border-b border-zinc-900">
          {showPhoto && featured && (
            <div className="absolute inset-x-0 top-0 -z-10 h-[72vw] max-h-[36rem] sm:h-[58vw] lg:bottom-0 lg:h-auto lg:max-h-none">
              <img
                src={heroPhoto}
                alt=""
                fetchPriority="high"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={onHeroError}
                className="absolute inset-0 h-full w-full object-cover object-center lg:left-[28%] lg:w-[72%]"
              />
              <div
                aria-hidden
                className="absolute inset-0 bg-linear-to-t from-black via-black/35 to-black/60 lg:bg-linear-to-r lg:from-black lg:from-30% lg:via-black/60 lg:via-55% lg:to-black/0"
              />
              <div
                aria-hidden
                className="absolute inset-x-0 top-0 h-36 bg-linear-to-b from-black/80 to-transparent"
              />
              <div
                aria-hidden
                className="hidden lg:block absolute inset-x-0 bottom-0 h-40 bg-linear-to-t from-black to-transparent"
              />
              {/* Whose car it is and who took the photo (CC BY-SA). */}
              <HeroCaption
                model={featured}
                className="hidden lg:block absolute right-[max(2.5rem,calc((100vw-80rem)/2+2.5rem))] bottom-8 max-w-[40%] text-right"
              />
            </div>
          )}

          <div
            className={`page-wrap pb-12 md:pb-16 lg:pb-28 ${
              showPhoto
                ? 'pt-[calc(var(--header-height)+50vw)] sm:pt-[calc(var(--header-height)+40vw)] lg:pt-[calc(var(--header-height)+9rem)] lg:min-h-[min(52rem,94svh)]'
                : 'pt-[calc(var(--header-height)+3rem)] lg:pt-[calc(var(--header-height)+7rem)]'
            }`}
          >
            <div className="max-w-2xl min-w-0">
              <h1 className="display-text text-[2.6rem] sm:text-6xl lg:text-[4.75rem] pb-1 animate-hero-rise">
                {t('Know the car before you buy it.')}
              </h1>
              <p className="mt-5 text-base md:text-lg text-zinc-300 leading-relaxed max-w-xl animate-hero-rise [animation-delay:40ms]">
                {t(
                  'Running costs, crash ratings, owner complaints and recalls for every car sold in Canada since 1995, from public records.',
                )}
              </p>

              <div className="mt-8 max-w-xl animate-hero-rise [animation-delay:80ms]">
                <SearchBar
                  value={heroQuery}
                  onChange={setHeroQuery}
                  onSubmit={handleHeroSearch}
                  size="hero"
                  placeholder={t('Make, model, or VIN')}
                  siteSearch
                />
              </div>

              {/* Cars by shape and power, as words: one tap to a search of every make. */}
              <nav
                aria-label={t('Browse cars')}
                className="mt-6 animate-hero-rise [animation-delay:100ms]"
              >
                <ul className="flex flex-wrap gap-x-5 gap-y-1">
                  {CAR_SHORTCUTS.map((shortcut) => (
                    <li key={shortcut.to}>
                      <Link
                        to={shortcut.to}
                        className="inline-flex min-h-[40px] items-center text-[15px] text-zinc-300 hover:text-white underline-offset-[6px] decoration-zinc-500 hover:underline"
                      >
                        {t(shortcut.label)}
                      </Link>
                    </li>
                  ))}
                </ul>
                {lastSearch && lastSearchLabel && (
                  <Link
                    to={`/home${lastSearch}`}
                    className="mt-2 inline-flex min-h-[40px] items-center text-sm text-zinc-400 hover:text-white underline underline-offset-4 decoration-zinc-700"
                  >
                    {t('Your last search: {label}', { label: lastSearchLabel })}
                  </Link>
                )}
              </nav>
              {showPhoto && featured && <HeroCaption model={featured} className="lg:hidden mt-6" />}
            </div>
          </div>
        </section>

        {/* The other ways in, three across: big words, no boxes inside boxes. */}
        <nav aria-label={t('Other ways in')} className="border-b border-zinc-900">
          <ul className="page-wrap grid grid-cols-1 md:grid-cols-3 md:divide-x divide-y md:divide-y-0 divide-zinc-900">
            {WAYS_IN.map((way) => (
              <li key={way.to} className="min-w-0">
                <Link
                  to={way.to}
                  className="group flex h-full flex-col py-6 md:py-9 md:px-8 md:first:pl-0 md:last:pr-0 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white"
                >
                  <span className="flex items-baseline gap-3 text-xl md:text-2xl font-semibold tracking-[-0.02em] text-white">
                    {t(way.title)}
                    {arrow}
                  </span>
                  <span className="mt-2 text-[15px] text-zinc-400 leading-relaxed">
                    {t(way.note)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="page-wrap">
          <RecentlyViewed className="pt-10 sm:pt-12" />
        </div>

        <div className="page-wrap py-12 md:py-20">
          <BestSellers />
        </div>

        {/* Body styles as pictures, every make's at once. */}
        <section aria-labelledby="body-styles" className="border-t border-zinc-900">
          <div className="page-wrap py-12 md:py-20">
            <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 mb-6 md:mb-8">
              <h2 id="body-styles" className="section-title">
                {t('Browse by body style')}
              </h2>
              <Link
                to="/browse"
                className="group inline-flex min-h-[40px] items-center gap-2 text-[15px] text-white hover:underline underline-offset-4"
              >
                {t('Every way to browse')}
                {arrow}
              </Link>
            </div>
            <ul className="grid grid-cols-2 md:grid-cols-4 gap-px bg-zinc-900 border border-zinc-900">
              {BODY_TILES.map((id) => {
                const type = BODY_TYPES.find((b) => b.id === id);
                if (!type) return null;
                return (
                  <li key={id} className="min-w-0">
                    <Link
                      to={`/home?sort=relevance&body=${id}`}
                      className="group flex h-full flex-col bg-black px-4 pt-6 pb-4 sm:px-6 sm:pt-8 sm:pb-5 transition-colors hover:bg-zinc-950 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white"
                    >
                      <BodyTypeIllustration
                        bodyType={id}
                        className="h-14 sm:h-20 w-full transition-transform duration-500 ease-out group-hover:translate-x-1.5 motion-reduce:transition-none"
                      />
                      <span className="mt-5 flex items-baseline justify-between gap-2 text-[15px] sm:text-base font-semibold text-white">
                        {t(type.label)}
                        {arrow}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* Where the numbers come from: said once, plainly. */}
        <section aria-labelledby="sources" className="border-t border-zinc-900">
          <div className="page-wrap py-12 md:py-20 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-8 lg:gap-16">
            <div>
              <h2 id="sources" className="section-title">
                {t('Where the numbers come from')}
              </h2>
              <p className="mt-4 text-[15px] text-zinc-400 leading-relaxed max-w-sm">
                {t(
                  'Official records only. CarInfo sells no cars, and every figure says where it came from.',
                )}
              </p>
              <Link
                to="/methodology"
                className="group mt-5 inline-flex min-h-[40px] items-center gap-2 text-[15px] text-white hover:underline underline-offset-4"
              >
                {t('How the figures are made')}
                {arrow}
              </Link>
            </div>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-10 border-t border-zinc-900">
              {SOURCES.map((source) => (
                <div key={source.name} className="border-b border-zinc-900 py-5">
                  <dt className="text-base font-semibold text-white">{source.name}</dt>
                  <dd className="mt-1 text-[15px] text-zinc-400 leading-relaxed">
                    {t(source.note)}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </main>

      <SiteFooter />

      <CompareTray />
      <MobileTabBar />
    </div>
  );
}
