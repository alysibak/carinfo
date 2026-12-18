import { useEffect, type RefObject } from 'react';

/**
 * Holds the page still behind an open menu, sheet or dialog.
 *
 * The lock goes on <html>. index.css clips <html> sideways (overflow-x: clip),
 * which keeps <body>'s overflow from reaching the window, so the
 * `body.style.overflow = 'hidden'` this replaced never stopped the page. It
 * also made <body> a scroll box of its own: the sticky header stuck to <body>
 * and scrolled off with the page under an open menu.
 *
 * Locks are counted, so a dropdown that shuts over a sheet leaves the sheet's
 * lock in place. A scrollbar's width stays as an empty gutter, so the page
 * does not jump sideways when the bar goes.
 */

let holders = 0;
let restore: (() => void) | null = null;

/** Locks the page's scrolling until the returned function is called (once). */
export function lockPageScroll(): () => void {
  if (holders === 0) {
    const root = document.documentElement;
    const body = document.body;
    // A classic scrollbar's room, measured before the bar goes.
    const bar = window.innerWidth - root.clientWidth;
    const before = {
      overflow: root.style.overflow,
      gutter: root.style.getPropertyValue('scrollbar-gutter'),
      padding: body.style.paddingRight,
    };
    if (bar > 0) {
      if (typeof CSS !== 'undefined' && CSS.supports?.('scrollbar-gutter', 'stable')) {
        root.style.setProperty('scrollbar-gutter', 'stable');
      } else {
        const padding = parseFloat(getComputedStyle(body).paddingRight) || 0;
        body.style.paddingRight = `${padding + bar}px`;
      }
    }
    root.style.overflow = 'hidden';
    root.setAttribute('data-scroll-locked', '');
    restore = () => {
      root.style.overflow = before.overflow;
      if (before.gutter) root.style.setProperty('scrollbar-gutter', before.gutter);
      else root.style.removeProperty('scrollbar-gutter');
      body.style.paddingRight = before.padding;
      root.removeAttribute('data-scroll-locked');
    };
  }
  holders += 1;

  let released = false;
  return () => {
    if (released) return;
    released = true;
    holders -= 1;
    if (holders > 0) return;
    restore?.();
    restore = null;
  };
}

/**
 * Locks the page while `active`. With `inside`, a wheel or a one-finger drag
 * anywhere but that element is stopped too: a dropdown covers only part of the
 * page, and the filter column or a row of chips beside it scroll on their own.
 * A pinch and a ctrl-wheel still zoom.
 */
export function useScrollLock(active: boolean, inside?: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!active) return;
    const release = lockPageScroll();
    if (!inside) return release;

    const stopOutside = (e: Event) => {
      if (e instanceof WheelEvent && e.ctrlKey) return;
      if (typeof TouchEvent !== 'undefined' && e instanceof TouchEvent && e.touches.length > 1)
        return;
      const region = inside.current;
      if (region && e.target instanceof Node && region.contains(e.target)) return;
      if (e.cancelable) e.preventDefault();
    };
    const options: AddEventListenerOptions = { capture: true, passive: false };
    document.addEventListener('wheel', stopOutside, options);
    document.addEventListener('touchmove', stopOutside, options);
    return () => {
      document.removeEventListener('wheel', stopOutside, options);
      document.removeEventListener('touchmove', stopOutside, options);
      release();
    };
  }, [active, inside]);
}
