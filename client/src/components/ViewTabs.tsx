import { useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';

export interface ViewTab {
  to: string;
  label: string;
  on: boolean;
}

/**
 * A page's views, each at its own address, as tabs: links, so a view can be
 * shared or opened from a search, the open one underlined in the accent.
 * Past a narrow screen's edge (or with larger text) they scroll sideways, the
 * open one brought into sight: the page clips what runs past it, and cut
 * "Under investigation" in half. The line under them is drawn inside the row,
 * so the scrolling does not clip the open one's underline.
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
  const navRef = useRef<HTMLElement>(null);
  const open = tabs.find((tab) => tab.on)?.to;
  useLayoutEffect(() => {
    const nav = navRef.current;
    const on = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !on) return;
    const right = on.offsetLeft + on.offsetWidth;
    if (right > nav.scrollLeft + nav.clientWidth) nav.scrollLeft = right - nav.clientWidth;
  }, [open]);
  return (
    <nav
      ref={navRef}
      aria-label={label}
      className={`relative flex overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden shadow-[inset_0_-1px_0_var(--color-zinc-800)] ${className}`}
    >
      {tabs.map((tab) => (
        <Link
          key={tab.to}
          to={tab.to}
          aria-current={tab.on ? 'page' : undefined}
          // The focus ring inside the tab: the row's scrolling clips what is outside.
          className={`shrink-0 inline-flex items-center min-h-[44px] px-3 sm:px-4 border-b-2 text-sm font-semibold whitespace-nowrap transition-colors focus:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/60 ${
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
