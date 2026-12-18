import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import SiteHeader from './SiteHeader';
import { useMenuStore } from '../stores/menuStore';

function renderHeader() {
  return render(
    <MemoryRouter>
      <SiteHeader />
    </MemoryRouter>,
  );
}

function openMenu() {
  fireEvent.click(screen.getByRole('button', { name: /open menu/i }));
}

describe('SiteHeader mobile menu', () => {
  // The menu's state lives in a store, so it outlives a render.
  beforeEach(() => useMenuStore.setState({ open: false }));

  it('renders the panel outside <header>, which is a fixed-position containing block', () => {
    const { container } = renderHeader();
    openMenu();

    // The header carries backdrop-filter, so any fixed-position descendant is
    // sized against the header rather than the viewport and collapses to its
    // height. The panel must therefore be portaled out of it.
    const panel = document.querySelector('nav.page-wrap')?.parentElement;
    expect(panel).toBeTruthy();
    expect(container.querySelector('header')?.contains(panel!)).toBe(false);
    expect(panel!.parentElement).toBe(document.body);
  });

  it('covers the page opaquely rather than letting content show through', () => {
    renderHeader();
    openMenu();

    const panel = document.querySelector('nav.page-wrap')!.parentElement!;
    expect(panel.className).toContain('bg-black');
    expect(panel.className).not.toMatch(/bg-black\/\d/);
  });

  it('scrolls its own overflow so the links stay reachable on short viewports', () => {
    renderHeader();
    openMenu();

    const panel = document.querySelector('nav.page-wrap')!.parentElement!;
    expect(panel.className).toContain('overflow-y-auto');
  });

  it('holds the page still while open, and lets it go when Escape closes it', () => {
    const root = document.documentElement;
    renderHeader();
    openMenu();
    expect(document.querySelector('nav.page-wrap')).toBeTruthy();
    // On <html>, never <body>: an overflow on <body> made it the sticky
    // header's scroller, and the header scrolled away under the open menu.
    expect(root.style.overflow).toBe('hidden');
    expect(document.body.style.overflow).toBe('');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(document.querySelector('nav.page-wrap')).toBeNull();
    expect(root.style.overflow).toBe('');
  });
});

describe('SiteHeader on a phone', () => {
  const tucked = () => document.documentElement.hasAttribute('data-header-tucked');
  const scrollTo = async (y: number) => {
    Object.defineProperty(window, 'scrollY', { value: y, configurable: true });
    window.dispatchEvent(new Event('scroll'));
    await new Promise((done) => requestAnimationFrame(() => done(null)));
  };

  beforeEach(() => {
    useMenuStore.setState({ open: false });
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
    window.matchMedia = ((query: string) => ({
      matches: true,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
  });
  afterEach(() => {
    delete (window as { matchMedia?: unknown }).matchMedia;
  });

  it('tucks away while the page is read downward and comes back on the way up', async () => {
    renderHeader();
    await scrollTo(400);
    expect(tucked()).toBe(true);
    await scrollTo(380);
    expect(tucked()).toBe(false);
    await scrollTo(900);
    expect(tucked()).toBe(true);
    // Near the top it always shows.
    await scrollTo(100);
    expect(tucked()).toBe(false);
  });

  it('stays while a field is being typed in, and shows for the keyboard in it', async () => {
    renderHeader();
    const field = document.createElement('input');
    document.body.appendChild(field);
    field.focus();
    await scrollTo(600);
    expect(tucked()).toBe(false);
    field.remove();

    await scrollTo(1200);
    expect(tucked()).toBe(true);
    fireEvent.focusIn(screen.getByRole('link', { name: /carinfo/i }));
    expect(tucked()).toBe(false);
  });
});
