import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react';

/** Space between the control and its panel. */
const GAP = 8;
/** The least room kept between a panel and the screen's edge. */
const EDGE = 16;

export type PanelSide = 'above' | 'below';

interface Anchor {
  top: number;
  bottom: number;
  left: number;
  width: number;
}

/**
 * Where a small panel goes by the control that opened it: on the side asked
 * for if it fits there, on the other if it fits there instead, and on the
 * roomier one otherwise; centred on the control, but never past an edge of
 * the screen. The "?" panels were centred on their button whatever the
 * edge, and on a phone opened a third off the screen.
 */
export function placePanel(
  anchor: Anchor,
  panel: { width: number; height: number },
  screen: { width: number; height: number },
  side: PanelSide,
): { top: number; left: number } {
  const above = anchor.top - GAP - panel.height;
  const below = anchor.bottom + GAP;
  const fits = (s: PanelSide) =>
    s === 'above' ? above >= GAP : below + panel.height <= screen.height - GAP;
  const other: PanelSide = side === 'above' ? 'below' : 'above';
  const roomier: PanelSide = anchor.top >= screen.height - anchor.bottom ? 'above' : 'below';
  const chosen = fits(side) ? side : fits(other) ? other : roomier;

  const highest = GAP;
  const lowest = Math.max(GAP, screen.height - GAP - panel.height);
  const top = Math.min(Math.max(chosen === 'above' ? above : below, highest), lowest);

  const centred = anchor.left + anchor.width / 2 - panel.width / 2;
  const left = Math.min(Math.max(centred, EDGE), Math.max(EDGE, screen.width - EDGE - panel.width));
  return { top: Math.round(top), left: Math.round(left) };
}

/**
 * A panel pinned to the control that opens it, drawn above the page (fixed,
 * so a card's clipping cannot cut it). Escape, a press outside both, or a
 * scroll or resize that moves the control shuts it: a fixed panel stayed where
 * it was while the page, its control with it, scrolled away. A press inside it
 * does not, so its text can be read and selected.
 */
export function useAnchoredPanel<A extends HTMLElement, P extends HTMLElement>(
  side: PanelSide = 'above',
) {
  const anchorRef = useRef<A>(null);
  const panelRef = useRef<P>(null);
  /** Where the control was when the panel was placed. */
  const placedAt = useRef<{ top: number; left: number } | null>(null);
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState<{ top: number; left: number } | null>(null);

  const close = useCallback(() => {
    setOpen(false);
    setPlace(null);
  }, []);
  const toggle = useCallback(() => {
    if (open) close();
    else setOpen(true);
  }, [open, close]);

  // Measured once drawn, before the screen shows it: hidden until placed.
  useLayoutEffect(() => {
    if (!open) return;
    const anchor = anchorRef.current?.getBoundingClientRect();
    const panel = panelRef.current;
    if (!anchor || !panel) return;
    placedAt.current = { top: anchor.top, left: anchor.left };
    setPlace(
      placePanel(
        anchor,
        { width: panel.offsetWidth, height: panel.offsetHeight },
        {
          width: document.documentElement.clientWidth || window.innerWidth,
          height: window.innerHeight,
        },
        side,
      ),
    );
  }, [open, side]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    const onPointer = (e: Event) => {
      const target = e.target as Node;
      if (anchorRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      close();
    };
    // Only a scroll that carries the control away shuts it: the car page's
    // chapter bar glides sideways a moment after the page stops, and shut a
    // panel tapped open in that moment.
    const onMove = () => {
      const was = placedAt.current;
      const now = anchorRef.current?.getBoundingClientRect();
      if (!was || !now) return;
      if (Math.abs(now.top - was.top) > 1 || Math.abs(now.left - was.left) > 1) close();
    };
    const scrolling: AddEventListenerOptions = { capture: true, passive: true };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    window.addEventListener('scroll', onMove, scrolling);
    window.addEventListener('resize', onMove);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('scroll', onMove, scrolling);
      window.removeEventListener('resize', onMove);
    };
  }, [open, close]);

  const style: CSSProperties = place
    ? { top: place.top, left: place.left }
    : { top: 0, left: 0, visibility: 'hidden' };

  return { open, toggle, close, anchorRef, panelRef, style };
}
