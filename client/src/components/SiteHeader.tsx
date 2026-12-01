import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink } from 'react-router-dom';
import BrandMark from './BrandMark';
import { useCarStore } from '../stores/carStore';
import { useGarageStore } from '../stores/garageStore';
import AuthHeaderSlot from './AuthHeaderSlot';
import { useSlashToSearch } from '../hooks/useSlashToSearch';
import { useMenuStore } from '../stores/menuStore';
import LanguageSwitch from './LanguageSwitch';
import VehicleTypeGrid from './VehicleTypeGrid';
import { msg, t } from '../i18n';

interface NavLinkItem {
  to: string;
  label: string;
  badge?: number;
}

// The labels name the pages they open ("Guides" opened "Start from a
// situation"). The value chart, which plots estimated values, is a secondary
// link: the site leads with what EPA and NHTSA recorded.
// Every kind of vehicle has its own way in, cars no more than motorcycles and
// RVs; then the tools.
const NAV_LINKS: NavLinkItem[] = [
  { to: '/home', label: msg('Search') },
  { to: '/browse#cars', label: msg('Cars') },
  { to: '/motorcycles', label: msg('Motorcycles') },
  { to: '/motorhomes', label: msg('RVs') },
  { to: '/vehicles', label: msg('More vehicles') },
  { to: '/compare', label: msg('Compare') },
  { to: '/vin', label: msg('VIN check') },
  { to: '/garage', label: msg('Garage') },
];

function Badge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="ml-1.5 text-xs font-semibold tabular-nums text-accent-ink bg-accent px-1.5 leading-5 rounded-none">
      {count}
    </span>
  );
}

interface SiteHeaderProps {
  trailing?: React.ReactNode;
  transparentUntilScroll?: boolean;
}

/** The element under the header that a page's pinned bar is drawn into. */
export const HEADER_SLOT_ID = 'site-header-slot';

export default function SiteHeader({ trailing, transparentUntilScroll = false }: SiteHeaderProps) {
  const headerRef = useRef<HTMLElement>(null);
  const menuOpen = useMenuStore((s) => s.open);
  const setMenuOpen = useMenuStore((s) => s.setOpen);
  useSlashToSearch();
  const [scrolled, setScrolled] = useState(false);
  const comparedCount = useCarStore((s) => s.comparedCars.length);
  const garageCount = useGarageStore((s) => s.cars.length);

  const badgeFor = (to: string) => {
    if (to === '/garage') return garageCount;
    if (to === '/compare') return comparedCount;
    return 0;
  };

  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const apply = () => {
      const h = Math.round(el.getBoundingClientRect().height);
      if (h > 0) document.documentElement.style.setProperty('--header-height', `${h}px`);
    };
    apply();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', apply);
      return () => window.removeEventListener('resize', apply);
    }
    const observer = new ResizeObserver(apply);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // On a phone the header slides away while the page is read downward, and
  // back the moment it moves up or nears the top: the tab bar carries the
  // way round, and the logo took a fifteenth of the screen. What hangs under
  // it moves with it (.under-header in index.css). Never while a field is
  // being typed in, the menu is open, or the keyboard is in the header.
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const phone = window.matchMedia('(max-width: 1023.98px) and (min-height: 501px)');
    const root = document.documentElement;
    const tuck = (on: boolean) => root.toggleAttribute('data-header-tucked', on);
    const typing = () => {
      const el = document.activeElement as HTMLElement | null;
      return !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable);
    };
    let last = window.scrollY;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      if (
        !phone.matches ||
        y < 160 ||
        useMenuStore.getState().open ||
        headerRef.current?.contains(document.activeElement)
      ) {
        tuck(false);
        last = y;
        return;
      }
      const moved = y - last;
      if (Math.abs(moved) < 8) return;
      if (!typing()) tuck(moved > 0);
      last = y;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const reveal = () => tuck(false);
    const header = headerRef.current;
    window.addEventListener('scroll', onScroll, { passive: true });
    phone.addEventListener('change', update);
    header?.addEventListener('focusin', reveal);
    return () => {
      window.removeEventListener('scroll', onScroll);
      phone.removeEventListener('change', update);
      header?.removeEventListener('focusin', reveal);
      cancelAnimationFrame(frame);
      tuck(false);
    };
  }, []);

  useEffect(() => {
    if (menuOpen) document.documentElement.removeAttribute('data-header-tucked');
  }, [menuOpen]);

  useEffect(() => {
    if (!transparentUntilScroll) return;
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [transparentUntilScroll]);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [menuOpen, setMenuOpen]);

  const showBorder = !transparentUntilScroll || scrolled;

  const header = (
    <header
      ref={headerRef}
      // On a short screen (a phone on its side) it scrolls away with the page.
      className={`site-header sticky top-0 [@media(max-height:500px)]:static z-50 ${
        showBorder
          ? 'border-b border-zinc-800/80 bg-black/85 backdrop-blur-md'
          : 'border-b border-transparent bg-transparent'
      }`}
    >
      <div className="page-wrap py-1.5 sm:py-3.5 flex items-center justify-between gap-2 sm:gap-3">
        <Link
          to="/"
          className="group/brand text-sm font-bold uppercase tracking-[0.18em] text-white hover:text-zinc-300 transition-colors shrink-0 min-h-[44px] inline-flex items-center gap-2.5"
          onClick={() => setMenuOpen(false)}
        >
          <BrandMark className="w-[22px] h-[22px] shrink-0" />
          CarInfo
        </Link>

        <nav className="hidden lg:flex items-center gap-0 min-w-0">
          {NAV_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `text-sm px-2.5 xl:px-3 min-h-[44px] inline-flex items-center transition-colors border-b-2 whitespace-nowrap ${
                  isActive
                    ? 'text-white border-accent'
                    : 'text-zinc-400 border-transparent hover:text-white'
                }`
              }
            >
              {t(item.label)}
              <Badge count={badgeFor(item.to)} />
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {trailing}
          <LanguageSwitch />
          {/* On a phone too: the account was reached through the tab bar's More. */}
          <AuthHeaderSlot />
          <button
            type="button"
            // Every place on the site, on any screen narrower than the header's links.
            className="lg:hidden inline-flex min-h-[44px] min-w-[44px] items-center justify-center -mr-1 text-zinc-300 hover:text-white transition-colors"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? t('Close menu') : t('Open menu')}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? (
              <svg
                className="w-6 h-6"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            ) : (
              <svg
                className="w-6 h-6"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M4 6h16M4 12h16M4 18h16"
                />
              </svg>
            )}
          </button>
        </div>
      </div>
      {/* Where a page hangs a bar under the header (the car page's pinned
          bar): inside it, so the two move as one, even in a scroll's bounce. */}
      <div id={HEADER_SLOT_ID} className="absolute inset-x-0 top-full" />
    </header>
  );

  // Rendered through a portal rather than inside <header>: the header's
  // backdrop-filter makes it the containing block for fixed-position
  // descendants, which collapsed this panel to the header's own height.
  const mobileMenu =
    menuOpen &&
    typeof document !== 'undefined' &&
    createPortal(
      <div
        className="lg:hidden fixed inset-x-0 z-40 overflow-y-auto overscroll-contain bg-black animate-fade-in"
        // Between the header and the tab bar, both still in reach.
        style={{ top: 'var(--header-height, 64px)', bottom: 'var(--tabbar-height, 0px)' }}
        onClick={(e) => {
          if (e.target === e.currentTarget) setMenuOpen(false);
        }}
      >
        <nav className="page-wrap py-3 flex flex-col divide-y divide-zinc-800 border-t border-zinc-800">
          <div className="py-4">
            <p className="eyebrow mb-3">{t('Look up a kind of vehicle')}</p>
            <VehicleTypeGrid onNavigate={() => setMenuOpen(false)} />
          </div>
          {NAV_LINKS.filter(
            (item) => !['/browse#cars', '/motorcycles', '/motorhomes'].includes(item.to),
          ).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMenuOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between min-h-[48px] py-3 text-base transition-colors ${
                  isActive ? 'text-white font-semibold' : 'text-zinc-300 hover:text-white'
                }`
              }
            >
              {t(item.label)}
              <Badge count={badgeFor(item.to)} />
            </NavLink>
          ))}
          {/* In line with the links above (its own padding pulled back), and
              gone, not an empty gap, where accounts are not set up. */}
          <div className="hidden has-[a,button]:block py-4">
            <div className="-ml-2">
              <AuthHeaderSlot onNavigate={() => setMenuOpen(false)} />
            </div>
          </div>
          <div className="py-4 flex flex-col gap-3 text-sm text-zinc-400">
            <NavLink to="/find" onClick={() => setMenuOpen(false)} className="hover:text-white">
              {t('Find a car in 3 questions')}
            </NavLink>
            <NavLink
              to="/value-matrix"
              onClick={() => setMenuOpen(false)}
              className="hover:text-white"
            >
              {t('Value chart')}
            </NavLink>
            <NavLink
              to="/methodology"
              onClick={() => setMenuOpen(false)}
              className="hover:text-white"
            >
              {t('Methodology')}
            </NavLink>
          </div>
        </nav>
      </div>,
      document.body,
    );

  return (
    <>
      {header}
      {mobileMenu}
    </>
  );
}
