import { Link } from 'react-router-dom';

export interface ViewTab {
  to: string;
  label: string;
  on: boolean;
}

/**
 * A page's views, each at its own address, as tabs: links, so a view can be
 * shared or opened from a search, the open one underlined in the accent.
 */
export default function ViewTabs({
  label,
  tabs,
  className = '',
}: {
  label: string;
  tabs: readonly ViewTab[];
  className?: string;
}) {
  return (
    <nav aria-label={label} className={`flex border-b border-zinc-800 ${className}`}>
      {tabs.map((tab) => (
        <Link
          key={tab.to}
          to={tab.to}
          aria-current={tab.on ? 'page' : undefined}
          className={`-mb-px inline-flex items-center min-h-[44px] px-3 sm:px-4 border-b-2 text-sm font-semibold whitespace-nowrap transition-colors ${
            tab.on
              ? 'border-accent text-white'
              : 'border-transparent text-zinc-400 hover:text-white'
          }`}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
