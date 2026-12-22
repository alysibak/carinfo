import { Link } from 'react-router-dom';
import { PageHeader } from '../components/PageHeader';
import {
  BODY_TYPES,
  FUEL_TYPES,
  CLASS_LINKS,
  LIFESTYLE_PRESETS,
  TOP_MAKES,
  YEAR_BUCKETS,
  presetToSearchQuery,
  bodyTypeFilter,
  fuelTypeFilter,
} from '../config/browseTaxonomy';
import ShortlistCards from '../components/ShortlistCards';
import BodyTypeIllustration from '../components/BodyTypeIllustration';
import { searchQueryToParams } from '../utils/searchParams';
import { makePath } from '@carinfo/shared/make-path';
import type { CarFilter } from '../types/car.types';
import { msg, t } from '../i18n';
import { usePageMeta } from '../utils/pageMeta';
import { PROBLEM_AREAS } from '@carinfo/shared/problem-areas';

/** Searches kept to a record: each says whose record it is. */
const RECORD_LINKS: Array<{ label: string; note: string; filters: CarFilter }> = [
  {
    label: msg('Five crash-test stars'),
    note: msg('NHTSA’s overall rating'),
    filters: { safety: { min: 5 } },
  },
  {
    label: msg('Collision warning standard'),
    note: msg('As NHTSA lists it, not an option'),
    filters: { safetyTech: { features: ['fcw'], standard: true } },
  },
  {
    label: msg('No recalls in Canada'),
    note: msg('Model years 2019 to 2023, as Transport Canada lists them'),
    filters: { noRecalls: true, year: { min: 2019, max: 2023 } },
  },
  {
    label: msg('Not on the most-stolen list'),
    note: msg('Équité Association’s 10 most stolen in Canada, 2024'),
    filters: { theftListed: false },
  },
];

function homeLink(query: ReturnType<typeof presetToSearchQuery>) {
  return `/search?${searchQueryToParams(query, 1).toString()}`;
}

function filterLink(filters: Parameters<typeof presetToSearchQuery>[0]['filters']) {
  return homeLink(presetToSearchQuery({ id: '', label: '', description: '', filters }));
}

export default function Browse() {
  usePageMeta(
    t('Browse cars'),
    t('Start from what you need the car for, its shape, its record, a year or a make.'),
  );
  return (
    <div className="bg-black text-white pb-12 sm:pb-16">
      <div className="page-wrap pt-8 sm:pt-10 pb-4">
        <PageHeader
          title={t('Browse')}
          subtitle={t(
            'Start from what you need the car for, its shape, its record, a year or a make.',
          )}
        />
      </div>

      <section className="page-wrap pb-8">
        <Link to="/find" className="choice-tile group border-accent/60">
          <span className="min-w-0">
            <span className="block text-[15px] font-semibold text-white">
              {t('Not sure where to start? Answer 3 questions')}
            </span>
            <span className="block text-[13px] text-zinc-400 mt-0.5">
              {t('What it carries, what it runs on, how new: see how many models fit as you go.')}
            </span>
          </span>
          <span className="text-accent shrink-0" aria-hidden>
            →
          </span>
        </Link>
      </section>

      <section className="page-wrap pb-10 sm:pb-12">
        <h2 className="section-title mb-4">{t('A situation')}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {LIFESTYLE_PRESETS.map((preset) => (
            <Link
              key={preset.id}
              to={homeLink(presetToSearchQuery(preset))}
              className="choice-tile group"
            >
              <span className="min-w-0">
                <span className="block text-[15px] font-semibold text-white">
                  {t(preset.label)}
                </span>
                <span className="block text-[13px] text-zinc-400 mt-0.5">
                  {t(preset.description)}
                </span>
              </span>
              <span className="text-zinc-500 group-hover:text-white shrink-0" aria-hidden>
                →
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="border-t border-zinc-900">
        <div className="page-wrap section-y">
          <h2 className="section-title mb-2">{t('A body style')}</h2>
          <p className="text-sm text-zinc-400 mb-6 md:mb-8">
            {t('Sedan, SUV, pickup and the rest, from every make.')}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-px bg-zinc-800">
            {BODY_TYPES.map((type) => (
              <Link
                key={type.id}
                to={filterLink(bodyTypeFilter(type.id))}
                className="spotlight bg-black p-4 sm:p-5 transition-colors group flex flex-col min-w-0 overflow-hidden last:odd:col-span-2 sm:last:odd:col-span-1"
              >
                {/* The car rolls forward a little under the pointer. */}
                <BodyTypeIllustration
                  bodyType={type.id}
                  className="h-12 sm:h-14 w-full mb-3 transition-transform duration-500 ease-out group-hover:translate-x-2 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
                />
                <p className="font-semibold text-white capitalize">{t(type.label)}</p>
                <p className="text-xs text-zinc-500 mt-0.5 leading-snug">{t(type.description)}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-zinc-900">
        <div className="page-wrap section-y">
          <h2 className="section-title mb-2">{t('A class')}</h2>
          <p className="text-sm text-zinc-400 mb-6">
            {t('Cars of one size and purpose, the ones shoppers compare: a Camry with an Accord.')}
          </p>
          <div className="flex flex-wrap gap-2">
            {CLASS_LINKS.map((item) => (
              <Link
                key={item.query}
                to={`/search?${new URLSearchParams({ q: item.query }).toString()}`}
                className="chip"
              >
                {t(item.label)}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* What owners complain of: each problem opens the model years with the most. */}
      <section className="border-t border-zinc-900">
        <div className="page-wrap section-y">
          <h2 className="section-title mb-2">{t('A problem to avoid')}</h2>
          <p className="text-sm text-zinc-400 mb-6">
            {t('The model years owners complained of most about each part, from NHTSA’s records.')}
          </p>
          <div className="flex flex-wrap gap-2">
            {PROBLEM_AREAS.map((area) => (
              <Link key={area.slug} to={`/problems/${area.slug}`} className="chip">
                {t(area.label)}
              </Link>
            ))}
          </div>
          {/* The records as they come: each recall and investigation with its models. */}
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-3xl">
            <Link to="/recalls" className="choice-tile">
              <span className="min-w-0">
                <span className="block text-[15px] text-white">
                  {t('Latest recalls in Canada')}
                </span>
                <span className="block text-[13px] text-zinc-400 mt-0.5">
                  {t('Each new recall and the models it covers, month by month')}
                </span>
              </span>
            </Link>
            <Link to="/investigations" className="choice-tile">
              <span className="min-w-0">
                <span className="block text-[15px] text-white">{t('Open investigations')}</span>
                <span className="block text-[13px] text-zinc-400 mt-0.5">
                  {t('The possible defects NHTSA is looking into now')}
                </span>
              </span>
            </Link>
          </div>
        </div>
      </section>

      <section className="border-t border-zinc-900">
        <div className="page-wrap section-y grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-10">
          <div id="record" className="scroll-mt-20">
            <h2 className="section-title mb-2">{t('A clean record')}</h2>
            <p className="text-sm text-zinc-400 mb-6">
              {t('From NHTSA, Transport Canada and Équité Association, not from us.')}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {RECORD_LINKS.map((item) => (
                <Link key={t(item.label)} to={filterLink(item.filters)} className="choice-tile">
                  <span className="min-w-0">
                    <span className="block text-[15px] text-white">{t(item.label)}</span>
                    <span className="block text-[13px] text-zinc-400 mt-0.5">{t(item.note)}</span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
          <div>
            <h2 className="section-title mb-2">{t('A model year')}</h2>
            <p className="text-sm text-zinc-400 mb-6">
              {t('The newest, the last ten years, or older.')}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {YEAR_BUCKETS.map((bucket) => (
                <Link key={bucket.id} to={filterLink(bucket.filters)} className="choice-tile">
                  <span className="text-[15px] text-white tabular-nums">{bucket.label}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-zinc-900">
        <div className="page-wrap section-y">
          <h2 className="section-title mb-2">{t('A manufacturer')}</h2>
          <p className="text-sm text-zinc-400 mb-6">
            {t('If you already know the make you want.')}
          </p>
          <div className="flex flex-wrap gap-2">
            {TOP_MAKES.map((make) => (
              <Link key={make} to={makePath(make)} className="chip">
                {make}
              </Link>
            ))}
            <Link
              to="/makes"
              className="chip inline-flex text-white underline underline-offset-4 decoration-zinc-600"
            >
              {t('Every make, A to Z →')}
            </Link>
          </div>

          <div className="mt-10">
            <h3 className="text-base font-semibold text-white mb-3">{t('Fuel')}</h3>
            <div className="flex flex-wrap gap-2">
              {FUEL_TYPES.map((fuel) => (
                <Link key={fuel.id} to={filterLink(fuelTypeFilter(fuel.id))} className="chip">
                  {t(fuel.label)}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-zinc-900">
        <div className="page-wrap section-y">
          <Link
            to="/vehicles"
            className="flex items-center justify-between gap-4 p-4 border border-zinc-800 bg-zinc-950/70 hover:border-zinc-600 transition-colors max-w-2xl"
          >
            <span className="min-w-0">
              <span className="block text-[15px] font-semibold text-white">
                {t('Not a car? Check its recalls')}
              </span>
              <span className="block mt-0.5 text-[13px] text-zinc-400 leading-snug">
                {t('Motorcycles, RVs, trailers, ATVs, snowmobiles, car seats and tires')}
              </span>
            </span>
            <span aria-hidden className="text-zinc-500 shrink-0">
              →
            </span>
          </Link>
        </div>
      </section>

      <section id="shortlists" className="border-t border-zinc-900 scroll-mt-20">
        <div className="page-wrap section-y">
          <h2 className="section-title mb-2">{t('Shortlists')}</h2>
          <p className="text-sm text-zinc-400 mb-6">
            {t('Ranked picks for common needs, one per model, with the rule each is ranked by.')}
          </p>
          <ShortlistCards columns={2} />
        </div>
      </section>
    </div>
  );
}
