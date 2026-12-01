import { Link, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import SearchBar from '../components/SearchBar';
import SiteHeader from '../components/SiteHeader';
import SiteFooter from '../components/SiteFooter';
import BestSellers from '../components/BestSellers';
import RecentlyViewed from '../components/RecentlyViewed';
import { usePageMeta } from '../utils/pageMeta';
import CompareTray from '../components/CompareTray';
import MobileTabBar from '../components/MobileTabBar';
import { useCarStore } from '../stores/carStore';
import { t } from '../i18n';
import VehicleTypeGrid from '../components/VehicleTypeGrid';
import { useLastSearchStore } from '../stores/lastSearchStore';

const VIN_PATTERN = /^[A-HJ-NPR-Z0-9]{17}$/i;

export default function Landing() {
  const lastSearch = useLastSearchStore((state) => state.search);
  const lastSearchLabel = useLastSearchStore((state) => state.label);
  usePageMeta(
    t('Look up any car, motorcycle or RV'),
    t(
      'Cars since 1995, and motorcycles, RVs, trailers, ATVs and snowmobiles: what each is, what it costs to run, crash ratings, what owners report and recalls in Canada, each figure with its source.',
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
        <section className="aurora bg-black border-b border-zinc-900">
          {/* A fine grid under the light, fading out toward the edges. */}
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-[linear-gradient(rgb(255_255_255/0.045)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255/0.045)_1px,transparent_1px)] bg-size-[56px_56px] [mask-image:radial-gradient(ellipse_75%_65%_at_40%_35%,#000_25%,transparent_80%)]"
          />
          <div className="page-wrap pt-10 pb-10 md:pt-16 md:pb-12 lg:pt-20 lg:pb-14">
            <div className="max-w-3xl min-w-0">
              <p className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.22em] text-zinc-400 mb-6 animate-hero-rise">
                <span aria-hidden className="h-px w-10 bg-accent" />
                {t('Public records, in plain words')}
              </p>
              {/* The promise, not the brand: the header already says CarInfo. */}
              <h1 className="display-text text-[2.6rem] sm:text-6xl lg:text-[5rem] pb-2 mb-5 animate-hero-rise [animation-delay:30ms]">
                {t('Look up any vehicle')}
              </h1>
              <p className="text-base md:text-lg text-zinc-300 leading-relaxed mb-7 md:mb-9 max-w-2xl animate-hero-rise [animation-delay:60ms]">
                {t(
                  'Cars since 1995, and motorcycles, RVs, trailers, ATVs, snowmobiles and more: what each is, what it costs to run, what owners report and its recalls in Canada. Every figure says where it came from.',
                )}
              </p>

              <div className="animate-hero-rise [animation-delay:80ms] max-w-2xl">
                <SearchBar
                  value={heroQuery}
                  onChange={setHeroQuery}
                  onSubmit={handleHeroSearch}
                  size="hero"
                  placeholder={t('Make, model, or VIN')}
                  siteSearch
                />
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Link to="/vin" className="btn-secondary min-h-[44px]">
                    {t('Check a VIN')}
                  </Link>
                  <Link to="/find" className="btn-secondary min-h-[44px]">
                    {t('Help me choose a car')}
                  </Link>
                  {lastSearch && lastSearchLabel && (
                    <Link
                      to={`/home${lastSearch}`}
                      className="text-sm text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-600 min-h-[44px] inline-flex items-center px-1"
                    >
                      {t('Your last search: {label}', { label: lastSearchLabel })}
                    </Link>
                  )}
                </div>
              </div>
            </div>

            {/* Every kind of vehicle, a tap away: what the site covers, at a glance. */}
            <nav
              aria-label={t('Look up a kind of vehicle')}
              className="mt-10 md:mt-14 animate-hero-rise [animation-delay:100ms]"
            >
              <h2 className="eyebrow mb-3">{t('Or pick a kind of vehicle')}</h2>
              <VehicleTypeGrid />
            </nav>
          </div>
        </section>

        <div className="page-wrap">
          <RecentlyViewed className="pt-8 sm:pt-10" />
        </div>

        {/* Rules between sections run edge to edge, as on every other page. */}
        <div className="border-t border-zinc-900 reveal">
          <div className="page-wrap section-y">
            <BestSellers />
          </div>
        </div>
      </main>

      <SiteFooter />

      <CompareTray />
      <MobileTabBar />
    </div>
  );
}
