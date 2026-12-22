import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import SearchBar from '../components/SearchBar';
import { msg, t } from '../i18n';
import { useNoIndex, usePageMeta } from '../utils/pageMeta';

const VIN_PATTERN = /^[A-HJ-NPR-Z0-9]{17}$/i;

/** Where most people were headed, in their words. */
const WAYS_ON = [
  { to: '/#start', label: msg('Start from what you need') },
  { to: '/compare', label: msg('Compare cars') },
  { to: '/vin', label: msg('Look up a VIN') },
] as const;

export default function NotFound({
  title,
  message,
  query: guess = '',
}: {
  /** In place of "Page not found": "Car not found" on a car's page. */
  title?: string;
  message?: string;
  /** A search to start from: the make, model and year the address names. */
  query?: string;
} = {}) {
  usePageMeta(title ?? t('Page not found'), t('This CarInfo page does not exist.'));
  useNoIndex();
  const navigate = useNavigate();
  const [query, setQuery] = useState(guess);

  const search = (q: string) => {
    const trimmed = q.trim();
    if (VIN_PATTERN.test(trimmed)) {
      navigate(`/vin?vin=${encodeURIComponent(trimmed.toUpperCase())}`);
      return;
    }
    navigate(trimmed ? `/search?q=${encodeURIComponent(trimmed)}&sort=relevance` : '/search');
  };

  return (
    <div className="min-h-[60vh] bg-black text-white flex items-center justify-center px-4 py-16">
      <div className="max-w-lg w-full">
        <h1 className="page-title mb-3">{title ?? t('Page not found')}</h1>
        <p className="text-sm text-zinc-400 leading-relaxed mb-8">
          {message ??
            t('The address may be mistyped, or the page has moved. Search for the car instead.')}
        </p>
        <SearchBar
          value={query}
          onChange={setQuery}
          onSubmit={search}
          placeholder={t('Make, model, or VIN')}
        />
        <ul className="mt-8 flex flex-col sm:flex-row sm:flex-wrap gap-x-6 text-sm">
          {WAYS_ON.map((item) => (
            <li key={item.to}>
              <Link
                to={item.to}
                className="text-zinc-200 underline underline-offset-4 decoration-zinc-600 min-h-[44px] inline-flex items-center"
              >
                {t(item.label)}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
