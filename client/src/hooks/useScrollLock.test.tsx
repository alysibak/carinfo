import { render } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { lockPageScroll, useScrollLock } from './useScrollLock';

const root = document.documentElement;

function setScrollbar(width: number) {
  Object.defineProperty(window, 'innerWidth', { value: 1024 + width, configurable: true });
  Object.defineProperty(root, 'clientWidth', { value: 1024, configurable: true });
}

function wheel(target: EventTarget, init: WheelEventInit = {}) {
  const event = new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event.defaultPrevented;
}

function drag(target: EventTarget, fingers = 1) {
  const event = new Event('touchmove', { bubbles: true, cancelable: true });
  Object.setPrototypeOf(event, TouchEvent.prototype);
  Object.defineProperty(event, 'touches', { value: { length: fingers } });
  target.dispatchEvent(event);
  return event.defaultPrevented;
}

function Panel({ open }: { open: boolean }) {
  const inside = useRef<HTMLUListElement>(null);
  useScrollLock(open, inside);
  return (
    <>
      <ul ref={inside} data-testid="inside">
        <li>Option</li>
      </ul>
      <p data-testid="outside">Page</p>
    </>
  );
}

afterEach(() => {
  setScrollbar(0);
  root.style.overflow = '';
  document.body.style.paddingRight = '';
});

describe('lockPageScroll', () => {
  it('locks <html>, where index.css lets the window take the overflow, never <body>', () => {
    const release = lockPageScroll();
    expect(root.style.overflow).toBe('hidden');
    expect(root.hasAttribute('data-scroll-locked')).toBe(true);
    expect(document.body.style.overflow).toBe('');
    release();
    expect(root.style.overflow).toBe('');
    expect(root.hasAttribute('data-scroll-locked')).toBe(false);
  });

  it('puts back an overflow that was set before', () => {
    root.style.overflow = 'auto';
    const release = lockPageScroll();
    release();
    expect(root.style.overflow).toBe('auto');
  });

  it('stays locked until the last holder lets go, and counts a double release once', () => {
    const sheet = lockPageScroll();
    const dropdown = lockPageScroll();
    dropdown();
    dropdown();
    expect(root.style.overflow).toBe('hidden');
    sheet();
    expect(root.style.overflow).toBe('');
  });

  it('keeps a scrollbar’s width, so the page does not jump sideways', () => {
    setScrollbar(15);
    const release = lockPageScroll();
    const gutter = root.style.getPropertyValue('scrollbar-gutter');
    const padding = document.body.style.paddingRight;
    // The gutter where the browser has it, the bar's width as padding where not.
    expect(gutter === 'stable' || padding === '15px').toBe(true);
    release();
    expect(root.style.getPropertyValue('scrollbar-gutter')).toBe('');
    expect(document.body.style.paddingRight).toBe('');
  });

  it('adds nothing where the scrollbar takes no room (a phone’s)', () => {
    const release = lockPageScroll();
    expect(root.style.getPropertyValue('scrollbar-gutter')).toBe('');
    expect(document.body.style.paddingRight).toBe('');
    release();
  });
});

describe('useScrollLock with a panel', () => {
  it('stops a wheel or a drag outside the panel, not inside it', () => {
    const { getByTestId } = render(<Panel open />);
    expect(wheel(getByTestId('outside'))).toBe(true);
    expect(drag(getByTestId('outside'))).toBe(true);
    expect(wheel(getByTestId('inside'))).toBe(false);
    expect(drag(getByTestId('inside'))).toBe(false);
  });

  it('leaves a pinch and a ctrl-wheel to zoom', () => {
    const { getByTestId } = render(<Panel open />);
    expect(drag(getByTestId('outside'), 2)).toBe(false);
    expect(wheel(getByTestId('outside'), { ctrlKey: true })).toBe(false);
  });

  it('does nothing while shut, and lets go when it shuts', () => {
    const { getByTestId, rerender, unmount } = render(<Panel open={false} />);
    expect(root.style.overflow).toBe('');
    expect(wheel(getByTestId('outside'))).toBe(false);

    rerender(<Panel open />);
    expect(root.style.overflow).toBe('hidden');
    rerender(<Panel open={false} />);
    expect(root.style.overflow).toBe('');
    expect(wheel(getByTestId('outside'))).toBe(false);
    unmount();
  });
});
