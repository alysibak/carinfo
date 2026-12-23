import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useCarStore } from '../stores/carStore';
import FilterSidebar from '../components/FilterSidebar';
import FilterSheet from '../components/FilterSheet';
import CarCard, { CARD_GRID } from '../components/CarCard';
import SearchModelYears from '../components/SearchModelYears';
import NotACar from '../components/NotACar';
import SearchBar from '../components/SearchBar';
import SelectMenu from '../components/SelectMenu';
import PageShell, { PageBody } from '../components/PageShell';
import {
  defaultCollapseByModel,
  describeActiveFilters,
  getDefaultPageSize,
  hasActiveSearch,
  paramsToSearchQuery,
  removeActiveFilterChip,
  searchQueryToParams,
  withoutYearTokens,
} from '../utils/searchParams';
import {
  countActiveFilterFields,
  isElectricOnlyBrowse,
  sortForFilters,
} from '../utils/filterState';
import { QUICK_FILTERS } from '../utils/quickFilters';
import BestSellers from '../components/BestSellers';
import RecentlyViewed from '../components/RecentlyViewed';
import { LIFESTYLE_PRESETS, POPULAR_SEARCHES } from '../config/browseTaxonomy';
import type { CarFilter } from '../types/car.types';
import { usePageMeta } from '../utils/pageMeta';
import { describeSearchInterpretation } from '../utils/searchInterpretation';
import { matchReasons } from '../utils/matchReasons';
import { useResultsView } from '../hooks/useResultsView';
import { msg, t, tp } from '../i18n';
import { fmtNumber } from '../i18n/format';
import { getSearchSuggestions, type SearchSuggestion } from '../services/api';
import { useLastSearchStore } from '../stores/lastSearchStore';

/** Where to look when the name is not known yet, before the lists below. */
const FIND_WAYS = [
  {
    to: '/find',
    label: msg('Answer 3 questions'),
    note: msg('What it carries, what it runs on, how new'),
  },
  { to: '/makes', label: msg('Every make, A to Z'), note: msg('Then its models, on sale first') },
  {
    to: '/#start',
    label: msg('Start from what you need'),
    note: msg('Daily driver, family hauler, first car'),
  },
];

/** The order a sort is in, said as what comes first: "Thriftiest first". */
function sortOrderWords(field: string, order: 'asc' | 'desc', ev: boolean): string {
  const high = order === 'desc';
  switch (field) {
    case 'fuelEconomy':
      // Sorted on EPA's MPG (MPGe for an EV): highest first is the thriftiest.
      return ev
        ? high
          ? t('Most efficient first')
          : t('Least efficient first')
        : high
          ? t('Thriftiest first')
          : t('Thirstiest first');
    case 'range':
      return high ? t('Longest range first') : t('Shortest range first');
    case 'safety':
      return high ? t('Best rated first') : t('Lowest rated first');
    case 'luggage':
      return high ? t('Most space first') : t('Least space first');
    case 'weight':
      return high ? t('Heaviest first') : t('Lightest first');
    case 'horsepower':
      return high ? t('Most powerful first') : t('Least powerful first');
    case 'year':
      return high ? t('Newest first') : t('Oldest first');
    case 'make':
    case 'model':
      return high ? t('Z to A') : t('A to Z');
    case 'price':
      return high ? t('Dearest first') : t('Cheapest first');
    case 'runningCost':
      return high ? t('Costliest to run first') : t('Cheapest to run first');
    default:
      return high ? t('High to low') : t('Low to high');
  }
}

/** For a search that found nothing: the closest names on file, a tap each. */
function DidYouMean({ query }: { query: string }) {
  const [options, setOptions] = useState<SearchSuggestion[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    getSearchSuggestions(query, 4, { signal: controller.signal })
      .then((found) => setOptions(found))
      .catch(() => setOptions([]));
    return () => controller.abort();
  }, [query]);
  const shown = options
    .filter((option) => option.query.trim().toLowerCase() !== query.toLowerCase())
    .slice(0, 3);
  if (!shown.length) return null;
  return (
    <div className="mb-5">
      <p className="text-sm text-zinc-300 mb-2">{t('Did you mean:')}</p>
      <ul className="flex flex-wrap gap-2">
        {shown.map((option) => (
          <li key={option.id}>
            <Link to={`/search?q=${encodeURIComponent(option.query)}`} className="chip">
              {option.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

const VIN_PATTERN = /^[A-HJ-NPR-Z0-9]{17}$/i;

/** A pause in typing this long searches what is typed so far. */
const TYPING_PAUSE_MS = 200;
/** Words written to the address this recently are still being typed. */
const STILL_TYPING_MS = 3000;

/** What a result row is: a model, a model year, or one version of a year. */
/** "rav4 transmission problems": the ranking of that part's complaints, the model's years alone where one was named. */
function problemRankingHref(slug: string, modelPath?: string): string {
  const model = modelPath?.replace(/^\/models\//, '');
  return `/problems/${slug}${model ? `?model=${model}` : ''}`;
}

function resultNoun(total: number, onePerModel?: boolean): string {
  if (onePerModel) return tp(total, 'model', 'models');
  if (onePerModel === false) return tp(total, 'model year', 'model years');
  return tp(total, 'version', 'versions');
}

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  // The words first, so tabs and history tell one search from another.
  const askedFor = searchParams.get('q')?.trim();
  usePageMeta(
    askedFor ? `${askedFor} – ${t('Search')}` : t('Search'),
    t(
      'Search and filter 1,000+ models by type, make, year, EPA fuel use, NHTSA crash rating and power.',
    ),
  );
  const navigate = useNavigate();
  const { pathname, state } = useLocation();
  const {
    searchResults: resultsOnHand,
    searchedFor,
    searchQuery,
    setSearchQuery,
    performSearch,
    isSearching,
    searchError,
  } = useCarStore();

  // Seeded from the URL so a shared search renders its filter row on the first
  // paint instead of one effect later, which shifted the results down.
  const [searchText, setSearchText] = useState(() => searchParams.get('q') ?? '');
  const [hasSearched, setHasSearched] = useState(() => hasActiveSearch(searchParams));
  // The results on hand where they answer this address: back from a car, the
  // list is there at once. Another search's, from an earlier visit, never
  // show under this one's words: the shapes of results stand in until its own.
  const [anotherSearch] = useState(() =>
    searchedFor === JSON.stringify(paramsToSearchQuery(searchParams).query) ? null : resultsOnHand,
  );
  const searchResults = resultsOnHand === anotherSearch ? null : resultsOnHand;
  // Nothing asked yet: the ways in, without the filter column.
  const startScreen = !hasSearched && !isSearching;
  // "Filter them by type…" on the home page lands here with the filters open
  // (on a phone; a wide screen shows them beside the results anyway).
  const [filtersOpen, setFiltersOpen] = useState(
    () =>
      searchParams.get('filters') === 'open' &&
      typeof window !== 'undefined' &&
      !window.matchMedia?.('(min-width: 1024px)').matches,
  );
  const [view, setView] = useResultsView();
  // The search box sticks under the header; the filters beside the results
  // stick under both, and scroll within what is left of the screen. They
  // stuck under the header alone, their top hidden behind the search box,
  // and ran past the bottom of the screen where nothing could reach them.
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const [searchBoxHeight, setSearchBoxHeight] = useState(0);
  useEffect(() => {
    const box = searchBoxRef.current;
    if (!box || typeof ResizeObserver === 'undefined') return;
    const measure = () =>
      setSearchBoxHeight(
        getComputedStyle(box).position === 'sticky' ? box.getBoundingClientRect().height : 0,
      );
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);
  const pageSize = getDefaultPageSize();

  const runSearchFromParams = useCallback(
    (params: URLSearchParams) => {
      const { query } = paramsToSearchQuery(params);
      setSearchText(query.query ?? '');
      setSearchQuery(query);
      setHasSearched(hasActiveSearch(params));
      // Back from a car: the results on screen answer this address already.
      // Hidden ones (an earlier visit's) are asked for again.
      const store = useCarStore.getState();
      const answered =
        store.searchResults !== anotherSearch && store.searchedFor === JSON.stringify(query);
      if (answered && !store.isSearching && !store.searchError) return;
      performSearch();
    },
    [performSearch, setSearchQuery, anotherSearch],
  );

  useEffect(() => {
    if (searchParams.get('filters') !== 'open') return;
    const next = new URLSearchParams(searchParams);
    next.delete('filters');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  // Keep results in sync with the URL (back/forward, shared links).
  useEffect(() => {
    if (hasActiveSearch(searchParams)) {
      runSearchFromParams(searchParams);
    } else {
      setHasSearched(false);
      setSearchText('');
    }
  }, [searchParams, runSearchFromParams]);

  const currentPage = useMemo(() => {
    const p = Number(searchParams.get('page'));
    return Number.isFinite(p) && p > 0 ? p : 1;
  }, [searchParams]);

  const totalPages = searchResults ? Math.max(1, Math.ceil(searchResults.total / pageSize)) : 1;
  // Nothing of this search's to show yet (or a search that found nothing,
  // asked again): the shapes of results stand in.
  const awaitingResults =
    !searchError && (!searchResults || (isSearching && searchResults.results.length === 0));

  // New words are a new search, with its own place in the history: Back
  // returns to the search before. Typing writes the address at each pause,
  // though, so words written moments ago are still being typed: those are
  // refined in place, not stacked up letter by letter.
  // The same words again (Go pressed to put the keyboard away) are no change.
  const wordsWrittenAt = useRef(0);
  const newWordsEntry = useCallback((words: string | undefined) => {
    const onScreen = new URLSearchParams(window.location.search);
    if ((onScreen.get('q') ?? '').trim() === (words ?? '').trim()) return false;
    const stillTyping = Date.now() - wordsWrittenAt.current < STILL_TYPING_MS;
    wordsWrittenAt.current = Date.now();
    return !stillTyping && hasActiveSearch(onScreen);
  }, []);

  const pushSearch = useCallback(
    (nextQuery: typeof searchQuery, page = 1, newWords = false) => {
      const params = searchQueryToParams(
        { ...nextQuery, limit: pageSize, offset: (page - 1) * pageSize },
        page,
      );
      const newEntry = page > 1 || (newWords && newWordsEntry(nextQuery.query));
      setSearchParams(params, { replace: !newEntry });
    },
    [pageSize, setSearchParams, newWordsEntry],
  );

  // Live search: update results as the user types (debounced), including typo-tolerant API matching.
  // Live search: only reacts to typed text — must not overwrite filter/sort URL updates.
  useEffect(() => {
    const trimmed = searchText.trim();
    if (VIN_PATTERN.test(trimmed)) return;

    const timer = window.setTimeout(() => {
      // The user may already be leaving: React Router commits navigations in a
      // transition, so this page stays mounted (and this timer alive) while
      // the next page's chunk loads, though the URL has already changed.
      // Writing search params now would replace that URL and bounce them back
      // here — clicking a result just after typing used to do exactly that.
      if (window.location.pathname !== pathname) return;
      const params = new URLSearchParams(window.location.search);
      const current = useCarStore.getState().searchQuery;
      const existingQ = params.get('q') ?? '';

      if (trimmed.length === 0) {
        if (existingQ) {
          const next = new URLSearchParams(params);
          next.delete('q');
          next.delete('page');
          if (next.get('sort') === 'relevance') next.delete('sort');
          setSearchParams(next, { replace: !newWordsEntry(undefined) });
        }
        return;
      }
      if (trimmed.length < 2) return;

      // Query unchanged → leave sort/filters alone (user may have just changed sort).
      if (existingQ === trimmed) return;

      const explicitOnePer = params.get('onePerModel');
      const collapseByModel =
        explicitOnePer === '0'
          ? false
          : explicitOnePer === '1'
            ? true
            : defaultCollapseByModel(trimmed, current.filters);

      pushSearch(
        {
          ...current,
          query: trimmed,
          collapseByModel,
          sort: { field: 'relevance', order: 'desc' },
          offset: 0,
        },
        1,
        true,
      );
    }, TYPING_PAUSE_MS);

    return () => window.clearTimeout(timer);
  }, [searchText, pathname, pushSearch, setSearchParams, newWordsEntry]);

  const handleTextSearch = (text: string) => {
    const trimmed = text.trim();
    if (VIN_PATTERN.test(trimmed)) {
      navigate(`/vin?vin=${encodeURIComponent(trimmed.toUpperCase())}`);
      return;
    }
    setSearchText(text);
    const params = new URLSearchParams(window.location.search);
    const explicitOnePer = params.get('onePerModel');
    const collapseByModel =
      explicitOnePer === '0'
        ? false
        : explicitOnePer === '1'
          ? true
          : defaultCollapseByModel(trimmed || undefined, searchQuery.filters);
    pushSearch(
      {
        ...searchQuery,
        query: text || undefined,
        collapseByModel,
        sort: text
          ? { field: 'relevance', order: 'desc' }
          : (searchQuery.sort ?? { field: 'relevance', order: 'desc' }),
        offset: 0,
      },
      1,
      true,
    );
  };

  const handleSortChange = (field: string) => {
    // A new field starts where people start: cheapest first for money,
    // lightest first for weight, highest first for the rest.
    const cheapestFirst = field === 'price' || field === 'runningCost' || field === 'weight';
    const newOrder =
      field === searchQuery.sort?.field
        ? searchQuery.sort?.order === 'desc'
          ? 'asc'
          : 'desc'
        : cheapestFirst
          ? 'asc'
          : 'desc';
    pushSearch({
      ...searchQuery,
      sort: { field, order: newOrder },
    });
  };

  const goToPage = (page: number) => {
    const clamped = Math.min(Math.max(1, page), totalPages);
    pushSearch(searchQuery, clamped);
    // The CSS reduced-motion rule cannot reach a scroll requested from script.
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  };

  // Only an empty result can carry this: the searched years are all off file.
  const yearCoverage = searchResults?.total === 0 ? searchResults.yearCoverage : undefined;
  const textWithoutYears = withoutYearTokens(searchText);

  const searchEveryYear = () => {
    const filters = { ...searchQuery.filters };
    delete filters.year;
    setSearchText(textWithoutYears);
    pushSearch({ ...searchQuery, query: textWithoutYears, filters, offset: 0 });
  };

  const removeChip = (chipKey: string) => {
    const nextFilters = removeActiveFilterChip(searchQuery.filters ?? {}, chipKey);
    pushSearch({
      ...searchQuery,
      filters: nextFilters,
      offset: 0,
    });
  };

  const applyQuickFilter = (toggle: (filters: CarFilter) => CarFilter) => {
    const nextFilters = toggle(searchQuery.filters ?? {});
    pushSearch({
      ...searchQuery,
      filters: nextFilters,
      sort: sortForFilters(nextFilters, searchQuery.query, searchQuery.sort),
      offset: 0,
    });
  };

  // Whether the rows are models or model years: the server decides for typed
  // words ("auto"), and says which. Unknown until it has, and neither is marked
  // then: "By year" was, and turned to "By model" as the first results came.
  const onePerModel =
    searchResults?.onePerModel ??
    (typeof searchQuery.collapseByModel === 'boolean' ? searchQuery.collapseByModel : undefined);
  // "telsa" searched as "tesla": said, with the way back to the words as typed.
  const corrected = searchError ? undefined : searchResults?.interpretation?.corrected;
  // Nothing to sort or lay out when nothing came back.
  const sortable = !(searchResults?.total === 0 && !isSearching);

  // What the sheet's button offers to show: "309 models".
  const resultLabel =
    hasSearched && searchResults && !searchError
      ? `${fmtNumber(searchResults.total)} ${resultNoun(searchResults.total, searchResults.onePerModel)}`
      : null;

  const showOnePerModel = (one: boolean) => {
    if (one === onePerModel) return;
    pushSearch({
      ...searchQuery,
      collapseByModel: one,
      offset: 0,
    });
  };

  const activeFilterChips = describeActiveFilters(searchQuery.filters);
  const activeFilterCount = countActiveFilterFields(searchQuery.filters);
  // "civic": every year of one model, a row each. Its generations and years
  // go above the rows (the server sends them where the search found every
  // year of it), on the first page, unless recalls were asked for.
  const modelYears =
    !searchError &&
    searchResults?.onePerModel === false &&
    !searchResults.interpretation?.records &&
    currentPage === 1
      ? searchResults.modelYears
      : undefined;
  // An empty result names what narrowed it: "with Diesel and SUV".
  const filtersOn = activeFilterChips.length > 0;
  const rememberSearch = useLastSearchStore((state) => state.remember);
  // A search that found cars, kept so the home page can offer it back.
  useEffect(() => {
    if (!searchResults || searchResults.total === 0) return;
    const label = [searchText.trim(), ...activeFilterChips.map((chip) => chip.label)]
      .filter(Boolean)
      .join(' · ');
    if (label) rememberSearch(window.location.search, label);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per result set
  }, [searchResults]);
  const filterNames =
    activeFilterChips.length === 1
      ? activeFilterChips[0].label
      : activeFilterChips.length === 2
        ? t('{a} and {b}', {
            a: activeFilterChips[0].label,
            b: activeFilterChips[1].label,
          })
        : t('these {count} filters', { count: activeFilterChips.length });
  const quickFilters = QUICK_FILTERS.filter((q) => !q.isOn(searchQuery.filters ?? {}));
  // Wide screens have the filters beside the results; this row then only
  // carries what is switched on.
  const rowHasDesktopContent = activeFilterChips.length > 0 || hasSearched;
  const sortField = searchQuery.sort?.field ?? 'relevance';
  // Cards name a car's estimated value only where the search is about price.
  const priceAsked =
    sortField === 'price' ||
    searchQuery.filters?.price?.min != null ||
    searchQuery.filters?.price?.max != null ||
    searchResults?.interpretation?.price != null ||
    searchResults?.interpretation?.sortedBy === 'price';
  const sortOrder = searchQuery.sort?.order ?? 'desc';
  const isEvBrowse = isElectricOnlyBrowse(searchQuery.filters);

  const onFiltersApplied = (text?: string) => {
    if (text !== undefined) setSearchText(text);
    const q = useCarStore.getState().searchQuery;
    const words = text !== undefined ? text : searchText;
    const params = searchQueryToParams({ ...q, query: words || undefined }, 1);
    setSearchParams(params);
    setHasSearched(true);
  };

  return (
    <PageShell className="pb-12">
      <FilterSheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        onFiltersApplied={onFiltersApplied}
        resultLabel={resultLabel}
        updating={isSearching}
      />
      <div
        ref={searchBoxRef}
        className="under-header sticky top-(--header-height) [@media(max-height:500px)]:static z-20 bg-black border-b border-zinc-900"
      >
        {/* A gap, not space-y: the chip row is hidden on desktop when it has
            nothing to show, and space-y's margin would stay under the box. */}
        <div className="page-wrap py-3 sm:py-4 flex flex-col gap-2.5 relative">
          <SearchBar
            value={searchText}
            onChange={setSearchText}
            onSubmit={handleTextSearch}
            loading={isSearching}
            size="default"
            showButton={false}
            placeholder={t('Make, model, year or VIN')}
            siteSearch
            // Arrived by "/" from another page: straight into the box.
            autoFocus={!!(state as { focusSearch?: boolean } | null)?.focusSearch}
          />
          {/* For screen readers: sighted readers see the results dim. Shown, it
              sat on top of the filter chips under the search box. Always
              present so the status change is announced. */}
          <p role="status" className="sr-only">
            {isSearching && searchText.trim().length >= 2 ? t('Updating results…') : ''}
          </p>

          {/* Filters stay one tap away however far down the results go: the
              button opens every filter, the chips switch the common ones. */}
          <div
            className={`flex items-center gap-2 overflow-x-auto scrollbar-none -mx-4 px-4 sm:-mx-5 sm:px-5 md:-mx-10 md:px-10 lg:mx-0 lg:px-0 lg:flex-wrap lg:overflow-visible ${
              rowHasDesktopContent ? '' : 'lg:hidden'
            }`}
          >
            <button
              type="button"
              onClick={() => setFiltersOpen(true)}
              aria-haspopup="dialog"
              className={`lg:hidden chip shrink-0 gap-2 font-medium ${
                activeFilterCount > 0 ? 'chip-on' : 'text-white border-zinc-500'
              }`}
            >
              <svg
                viewBox="0 0 20 20"
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                aria-hidden
              >
                <path d="M3 5h14M6 10h8M8.5 15h3" strokeLinecap="round" />
              </svg>
              {t('Filters')}
              {activeFilterCount > 0 && (
                <span className="tabular-nums">
                  <span className="sr-only">{t(', ')}</span>
                  {activeFilterCount}
                  <span className="sr-only">{t(' on')}</span>
                </span>
              )}
            </button>
            {activeFilterChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => removeChip(chip.key)}
                className="chip chip-on shrink-0 gap-1.5 whitespace-nowrap"
                aria-label={t('Remove filter {label}', { label: chip.label })}
              >
                {chip.label}
                <span aria-hidden>×</span>
              </button>
            ))}
            {quickFilters.map((quick) => (
              <button
                key={quick.id}
                type="button"
                onClick={() => applyQuickFilter(quick.toggle)}
                className="lg:hidden chip shrink-0 whitespace-nowrap"
              >
                {t(quick.label)}
              </button>
            ))}
            {hasSearched && (
              // One row per model, or one per model year.
              <div role="group" aria-label={t('Show results')} className="flex shrink-0">
                <button
                  type="button"
                  onClick={() => showOnePerModel(true)}
                  aria-pressed={onePerModel === true}
                  className={`chip whitespace-nowrap ${onePerModel === true ? 'chip-on' : ''}`}
                >
                  {t('By model')}
                </button>
                <button
                  type="button"
                  onClick={() => showOnePerModel(false)}
                  aria-pressed={onePerModel === false}
                  className={`chip -ml-px whitespace-nowrap ${onePerModel === false ? 'chip-on' : ''}`}
                >
                  {t('By year')}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <PageBody>
        {/* The filter column waits for results: on the start screen it was a
            third thing to read beside two lists of ways in. */}
        <div
          className={`grid grid-cols-1 gap-6 lg:gap-8 ${
            startScreen ? '' : 'lg:grid-cols-[15rem_minmax(0,1fr)]'
          }`}
        >
          <aside className={startScreen ? 'hidden' : 'hidden lg:block'}>
            <div
              className="lg:sticky lg:overflow-y-auto overscroll-contain [scrollbar-width:thin]"
              style={{
                top: `calc(var(--header-height) + ${searchBoxHeight}px + 1rem)`,
                maxHeight: `calc(100svh - var(--header-height) - ${searchBoxHeight}px - 2rem)`,
              }}
            >
              <FilterSidebar onFiltersApplied={onFiltersApplied} />
            </div>
          </aside>

          <div className="min-w-0">
            {startScreen ? (
              <>
                {/* The ways to find a car, at the top: these were under More on a phone. */}
                <h1 className="section-title mb-4">{t('Find a car')}</h1>
                <ul className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-10">
                  {FIND_WAYS.map((way) => (
                    <li key={way.to}>
                      <Link to={way.to} className="choice-tile h-full">
                        <span className="min-w-0">
                          <span className="block text-[15px] font-semibold text-white">
                            {t(way.label)}
                          </span>
                          <span className="block text-[13px] text-zinc-400 mt-0.5">
                            {t(way.note)}
                          </span>
                        </span>
                        <span aria-hidden className="text-zinc-500 shrink-0">
                          →
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <RecentlyViewed className="mb-10" />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-10 pt-1 mb-12">
                  <div>
                    <h2 className="text-xl font-bold tracking-tight mb-1">
                      {t('I know the name')}
                    </h2>
                    <p className="text-sm text-zinc-500 mb-5">
                      {t('Type above, or jump to a common search.')}
                    </p>
                    <div className="flex flex-col">
                      {POPULAR_SEARCHES.map((item) => (
                        <button
                          key={t(item.label)}
                          type="button"
                          onClick={() => handleTextSearch(item.query)}
                          className="list-row text-left text-sm text-zinc-300 hover:text-white"
                        >
                          {t(item.label)}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h2 className="text-xl font-bold tracking-tight mb-1">
                      {t('I know the situation')}
                    </h2>
                    <p className="text-sm text-zinc-500 mb-5">
                      {t('Opens a filtered set you can refine.')}
                    </p>
                    <div className="flex flex-col">
                      {LIFESTYLE_PRESETS.slice(0, 6).map((item) => (
                        <button
                          key={t(item.label)}
                          type="button"
                          onClick={() => {
                            pushSearch({
                              query: item.query,
                              filters: item.filters as CarFilter,
                              sort: item.sort ?? { field: 'relevance', order: 'desc' },
                              limit: pageSize,
                              offset: 0,
                            });
                            setSearchText(item.query ?? '');
                          }}
                          className="list-row text-left"
                        >
                          <span>
                            <span className="block text-sm text-zinc-200">{t(item.label)}</span>
                            <span className="block text-xs text-zinc-500 mt-0.5">
                              {t(item.description)}
                            </span>
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <BestSellers />
              </>
            ) : (
              <>
                {/* The start page's heading goes with it; results need their own. */}
                <h1 className="sr-only">
                  {searchQuery.query
                    ? t('Search results for “{query}”', { query: searchQuery.query })
                    : t('Search results')}
                </h1>
                {/* An error says so below, with nothing above it to sort or count. */}
                {!searchError && (
                  // The count, the sort, then what the words were read as. The
                  // sort stays where it is when those lines come: it sat under
                  // them, and moved down as they arrived.
                  <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-3 sm:gap-y-0 mb-5 pb-3 border-b border-zinc-900">
                    {/* The last search's count and links, faded when the next
                        is slow to come: they said "33 model years of the Civic"
                        over a search for a RAV4. */}
                    <div className={`min-w-0 ${isSearching ? 'updating' : ''}`}>
                      {searchResults ? (
                        // A heading between the page's and the cards' (h3), so the
                        // outline does not skip a level.
                        <h2 className="text-sm font-normal text-zinc-400">
                          <span className="text-white font-semibold tabular-nums">
                            {fmtNumber(searchResults.total)}
                          </span>{' '}
                          {resultNoun(searchResults.total, searchResults.onePerModel)}
                          {searchResults.total > pageSize && (
                            <span>
                              {' '}
                              · {t('{page} of {pages}', { page: currentPage, pages: totalPages })}
                            </span>
                          )}
                        </h2>
                      ) : (
                        // The count's place, held while the first results come.
                        <div
                          aria-hidden
                          className="h-5 w-36 bg-zinc-900 animate-pulse motion-reduce:animate-none"
                        />
                      )}
                    </div>

                    {sortable && (
                      <div className="flex items-center gap-2 sm:gap-3 min-w-0 w-full sm:w-auto">
                        <span className="text-xs text-zinc-500 shrink-0">{t('Sort')}</span>
                        <SelectMenu
                          aria-label={t('Sort results')}
                          className="w-full min-w-0 sm:w-40"
                          value={sortField}
                          onChange={handleSortChange}
                          options={[
                            // Words typed: the best match to them; filters alone:
                            // the best-known models first.
                            {
                              value: 'relevance',
                              label: searchText.trim() ? t('Best match') : t('Best known first'),
                            },
                            // What EPA and NHTSA recorded first; the estimates last, and named so.
                            {
                              value: 'fuelEconomy',
                              label: isEvBrowse ? t('Energy use (EPA)') : t('Fuel use (EPA)'),
                            },
                            ...(isEvBrowse || sortField === 'range'
                              ? [{ value: 'range', label: t('EPA range') }]
                              : []),
                            { value: 'safety', label: t('NHTSA rating') },
                            { value: 'luggage', label: t('Trunk space (EPA)') },
                            { value: 'weight', label: t('Weight') },
                            { value: 'horsepower', label: t('Horsepower') },
                            { value: 'year', label: t('Year') },
                            { value: 'make', label: t('Make') },
                            { value: 'model', label: t('Model') },
                            { value: 'price', label: t('Est. value (CAD)') },
                            { value: 'runningCost', label: t('Est. running cost') },
                          ]}
                        />
                        {/* Best match has no direction to turn. */}
                        {sortField !== 'relevance' && (
                          <button
                            type="button"
                            onClick={() => handleSortChange(sortField)}
                            className="min-h-[42px] min-w-[42px] px-2 text-sm whitespace-nowrap text-zinc-400 hover:text-white transition-colors shrink-0"
                            title={t('Sort {direction}', {
                              direction: sortOrder === 'asc' ? t('descending') : t('ascending'),
                            })}
                          >
                            {/* On a phone the arrow alone, so the menu beside it
                                has room to say what it sorts by. */}
                            <span className="sr-only sm:not-sr-only">
                              {sortOrderWords(
                                sortField,
                                sortOrder === 'asc' ? 'asc' : 'desc',
                                isEvBrowse,
                              )}{' '}
                            </span>
                            <span aria-hidden>{sortOrder === 'asc' ? '↑' : '↓'}</span>
                          </button>
                        )}
                        <div
                          className="flex shrink-0"
                          role="group"
                          aria-label={t('Show results as')}
                        >
                          {(['list', 'grid'] as const).map((option) => (
                            <button
                              key={option}
                              type="button"
                              onClick={() => setView(option)}
                              aria-pressed={view === option}
                              className={`chip min-h-[42px]! ${option === 'grid' ? '-ml-px' : ''} ${
                                view === option ? 'chip-on relative' : ''
                              }`}
                            >
                              {option === 'list' ? t('List') : t('Grid')}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div
                      className={`empty:hidden min-w-0 sm:col-span-2 ${
                        sortable ? 'sm:-mt-2' : ''
                      } ${isSearching ? 'updating' : ''}`}
                    >
                      {corrected && (
                        <p className="text-xs text-zinc-400 mt-1">
                          {t('Showing results for')}{' '}
                          <span className="text-white font-medium">{corrected.to}</span>.{' '}
                          <button
                            type="button"
                            // In quotes, the words are searched as typed.
                            onClick={() => handleTextSearch(`"${corrected.from}"`)}
                            className="text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700 hover:decoration-zinc-500"
                          >
                            {t('Search instead for {query}', { query: corrected.from })}
                          </button>
                        </p>
                      )}
                      {searchResults &&
                        !searchError &&
                        searchResults.total > 0 &&
                        describeSearchInterpretation(searchResults.interpretation).map((line) => (
                          <p key={line} className="text-xs text-zinc-400 mt-1">
                            {line}
                          </p>
                        ))}
                      {searchResults?.interpretation?.compareWith && !searchError && (
                        <p className="text-xs mt-1">
                          <Link
                            to={`/compare?cars=${searchResults.interpretation.compareWith
                              .map((c) => c.id)
                              .join(',')}`}
                            className="text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700 hover:decoration-zinc-500"
                          >
                            {t('Compare the {cars} side by side', {
                              cars: searchResults.interpretation.compareWith
                                .map((c) => c.label)
                                .join(t(' and the ')),
                            })}
                          </Link>
                        </p>
                      )}
                      {searchResults?.interpretation?.yearsToAvoid && !searchError && (
                        <p className="text-xs mt-1">
                          <Link
                            to={searchResults.interpretation.yearsToAvoid.path}
                            className="tap-target inline-block py-1 text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700 hover:decoration-zinc-500"
                          >
                            {searchResults.interpretation.yearsToAvoid.label
                              ? t('{name} years to avoid', {
                                  name: searchResults.interpretation.yearsToAvoid.label,
                                })
                              : t('Every model’s years to avoid')}
                          </Link>
                        </p>
                      )}
                      {searchResults?.interpretation?.records?.carId && !searchError && (
                        <p className="text-xs mt-1">
                          <Link
                            to={`/car/${encodeURIComponent(searchResults.interpretation.records.carId)}#recalls`}
                            className="text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700 hover:decoration-zinc-500"
                          >
                            {t('Recalls and owner complaints for the {label}', {
                              label: searchResults.interpretation.records.label ?? '',
                            })}
                          </Link>
                        </p>
                      )}
                      {searchResults?.interpretation?.problem && !searchError && (
                        <p className="text-xs mt-1">
                          <Link
                            to={problemRankingHref(
                              searchResults.interpretation.problem.slug,
                              searchResults.interpretation.modelPage?.path,
                            )}
                            className="tap-target inline-block py-1 text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700 hover:decoration-zinc-500"
                          >
                            {searchResults.interpretation.modelPage
                              ? t(
                                  'Which {model} years owners complained of most about the {area}',
                                  {
                                    model: searchResults.interpretation.modelPage.label,
                                    area: t(
                                      searchResults.interpretation.problem.label,
                                    ).toLowerCase(),
                                  },
                                )
                              : t('The model years owners complained of most about the {area}', {
                                  area: t(searchResults.interpretation.problem.label).toLowerCase(),
                                })}
                          </Link>
                        </p>
                      )}
                      {searchResults?.interpretation?.modelPage && !searchError && (
                        <p className="text-xs mt-1">
                          <Link
                            to={searchResults.interpretation.modelPage.path}
                            className="tap-target inline-block py-1 text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700 hover:decoration-zinc-500"
                          >
                            {searchResults.interpretation.records
                              ? t('Recalls and complaints for every year of the {label}', {
                                  label: searchResults.interpretation.modelPage.label,
                                })
                              : t('Every year of the {label} at a glance', {
                                  label: searchResults.interpretation.modelPage.label,
                                })}
                          </Link>
                        </p>
                      )}
                      {searchResults?.interpretation?.similarTo && !searchError && (
                        <p className="text-xs mt-1">
                          <Link
                            to={`/car/${searchResults.interpretation.similarTo.id}`}
                            className="text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700 hover:decoration-zinc-500"
                          >
                            {t('See the {label}', {
                              label: searchResults.interpretation.similarTo.label,
                            })}
                          </Link>
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {awaitingResults ? (
                  // The shape of the results on their way, softly pulsing: six
                  // empty lines read as a blank page on a slow connection.
                  <div
                    key="shapes"
                    aria-hidden
                    className="pointer-events-none animate-pulse motion-reduce:animate-none"
                  >
                    {view === 'list' ? (
                      <div className="border-t border-zinc-900 -mx-3 sm:mx-0">
                        {[0, 1, 2, 3, 4, 5].map((i) => (
                          <div key={i} className="flex gap-3 px-3 py-3 border-b border-zinc-900">
                            <div className="hidden sm:block w-20 h-12 shrink-0 mt-0.5 bg-zinc-900" />
                            <div className="min-w-0 flex-1 py-0.5">
                              <div className="h-4 w-40 max-w-[70%] bg-zinc-900" />
                              <div className="h-3 w-28 max-w-[50%] mt-2 bg-zinc-900" />
                              <div className="h-3 w-60 max-w-[90%] mt-3 bg-zinc-900" />
                              <div className="h-3 w-24 mt-3 bg-zinc-900" />
                            </div>
                            <div className="w-16 h-[52px] shrink-0 self-center border border-zinc-900" />
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className={CARD_GRID}>
                        {[0, 1, 2, 3, 4, 5].map((i) => (
                          <div key={i} className="surface-card h-52 flex flex-col">
                            <div className="flex items-center gap-3 p-3 pb-2.5">
                              <div className="w-16 h-10 shrink-0 bg-zinc-900" />
                              <div className="min-w-0 flex-1">
                                <div className="h-4 w-2/3 bg-zinc-900" />
                                <div className="h-3 w-1/3 mt-2 bg-zinc-900" />
                              </div>
                            </div>
                            <div className="grid grid-cols-3 border-y border-zinc-900 divide-x divide-zinc-900">
                              {[0, 1, 2].map((j) => (
                                <div key={j} className="px-3 py-2.5">
                                  <div className="h-3 w-12 bg-zinc-900" />
                                  <div className="h-5 w-10 mt-2 bg-zinc-900" />
                                </div>
                              ))}
                            </div>
                            <div className="mt-auto flex items-center justify-between p-3">
                              <div className="h-3 w-16 bg-zinc-900" />
                              <div className="h-9 w-24 border border-zinc-900" />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : searchError ? (
                  <div className="empty-panel" role="alert">
                    <p className="text-base text-zinc-300 mb-2">
                      {t('Could not search just now.')}
                    </p>
                    <p className="text-sm text-zinc-400 mb-5">
                      {t('Check your connection, then try again.')}
                    </p>
                    <button type="button" onClick={performSearch} className="btn-primary">
                      Try again
                    </button>
                  </div>
                ) : searchResults && searchResults.results.length > 0 ? (
                  // On screen until the next search's replace them: swapped for
                  // grey shapes, the page jumped at every pause in typing.
                  <div key="results" className={isSearching ? 'updating' : undefined}>
                    {/* A motorcycle, RV or the like the search names outright, before the cars. */}
                    {searchText.trim() && <NotACar query={searchText} empty={false} />}
                    {modelYears && (
                      <SearchModelYears model={modelYears} found={searchResults.models} />
                    )}
                    {view === 'list' ? (
                      <div className="border-t border-zinc-900 -mx-3 sm:mx-0">
                        {searchResults.results.map((car) => (
                          <CarCard
                            key={car.id}
                            car={car}
                            showValue={priceAsked}
                            versions={searchResults.versions?.[car.id]}
                            modelPath={
                              searchResults.modelPaths?.[car.id] ??
                              searchResults.interpretation?.modelPage?.path
                            }
                            layout="list"
                            reasons={matchReasons(
                              car,
                              searchQuery.filters,
                              searchResults.interpretation,
                            )}
                          />
                        ))}
                      </div>
                    ) : (
                      <div className={CARD_GRID}>
                        {searchResults.results.map((car) => (
                          <CarCard
                            key={car.id}
                            aligned
                            car={car}
                            showValue={priceAsked}
                            versions={searchResults.versions?.[car.id]}
                            modelPath={
                              searchResults.modelPaths?.[car.id] ??
                              searchResults.interpretation?.modelPage?.path
                            }
                            reasons={matchReasons(
                              car,
                              searchQuery.filters,
                              searchResults.interpretation,
                            )}
                          />
                        ))}
                      </div>
                    )}

                    {totalPages > 1 && (
                      <div className="flex items-center justify-center gap-3 sm:gap-4 mt-8">
                        <button
                          type="button"
                          disabled={currentPage <= 1}
                          onClick={() => goToPage(currentPage - 1)}
                          className="chip min-h-[44px]! px-5 disabled:opacity-40 disabled:hover:border-zinc-700"
                        >
                          {t('← Previous')}
                        </button>
                        <span className="text-sm text-zinc-400 tabular-nums">
                          {currentPage} / {totalPages}
                        </span>
                        <button
                          type="button"
                          disabled={currentPage >= totalPages || !searchResults.hasMore}
                          onClick={() => goToPage(currentPage + 1)}
                          className="chip min-h-[44px]! px-5 disabled:opacity-40 disabled:hover:border-zinc-700"
                        >
                          {t('Next →')}
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="empty-panel">
                    <p className="text-base text-zinc-300 mb-2">
                      {searchText.trim() && filtersOn
                        ? t('Nothing matched “{query}” with {filters}.', {
                            query: searchText.trim(),
                            filters: filterNames,
                          })
                        : searchText.trim()
                          ? t('No cars matched “{query}”.', { query: searchText.trim() })
                          : t('No cars matched these filters.')}
                    </p>
                    <p className="text-sm text-zinc-400 mb-5">
                      {yearCoverage
                        ? t(
                            'Model years {min}–{max} are on file, and the year you asked for is outside that range.',
                            { min: yearCoverage.min, max: yearCoverage.max },
                          )
                        : filtersOn
                          ? searchText.trim()
                            ? activeFilterChips.length === 1
                              ? t('Try it without the filter.')
                              : t('Try it without the filters.')
                            : t('Try widening the year range or removing a filter.')
                          : t(
                              'Try a different spelling, or the make and model, like “Toyota RAV4”.',
                            )}
                    </p>
                    {!filtersOn && !yearCoverage && searchText.trim() && (
                      <DidYouMean query={searchText.trim()} />
                    )}
                    {!filtersOn && !yearCoverage && searchText.trim() && (
                      <NotACar query={searchText} empty />
                    )}
                    {filtersOn && !yearCoverage && searchText.trim() && (
                      <button
                        type="button"
                        onClick={() => pushSearch({ ...searchQuery, filters: {}, offset: 0 })}
                        className="btn-primary mr-6"
                      >
                        {activeFilterChips.length === 1
                          ? t('Remove “{label}”', { label: activeFilterChips[0].label })
                          : t('Remove the filters')}
                      </button>
                    )}
                    {yearCoverage && (textWithoutYears || searchQuery.filters?.year) && (
                      <button
                        type="button"
                        onClick={searchEveryYear}
                        className="min-h-[44px] mr-6 text-xs text-zinc-200 hover:text-white underline underline-offset-4"
                      >
                        {textWithoutYears
                          ? t('Search “{query}” in every year', { query: textWithoutYears })
                          : t('Remove the year filter')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setSearchText('');
                        setSearchParams(new URLSearchParams());
                        setHasSearched(false);
                        setSearchQuery({
                          query: '',
                          filters: {},
                          sort: { field: 'relevance', order: 'desc' },
                          limit: pageSize,
                          offset: 0,
                        });
                      }}
                      className="min-h-[44px] text-xs text-zinc-400 hover:text-white underline underline-offset-4"
                    >
                      {t('Clear and start over')}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </PageBody>
    </PageShell>
  );
}
