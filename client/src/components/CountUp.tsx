import { useLayoutEffect, useRef, useState } from 'react';

/** "$1,881" → ["$", 1881, 0, ""]; "7.8" → ["", 7.8, 1, ""]. Null where it is not a plain figure. */
function parse(value: string): [string, number, number, string] | null {
  const m = /^([^\d]*)(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?([^\d]*)$/.exec(value);
  if (!m) return null;
  const whole = Number(m[2].replace(/,/g, ''));
  const decimals = m[3] ? m[3].length - 1 : 0;
  return [m[1], whole + (m[3] ? Number(m[3]) : 0), decimals, m[4]];
}

/**
 * A figure that counts up from nothing the first time it comes into view,
 * then stays, like a gauge waking: "$1,881", "7.8", 913. Screen readers and
 * anyone who asked for less motion get the figure as it is; a figure it
 * can't read ("1.5L I4") is shown as is.
 */
export default function CountUp({
  value,
  duration = 1000,
}: {
  value: string | number;
  duration?: number;
}) {
  const text = typeof value === 'number' ? value.toLocaleString('en-CA') : value;
  const parsed = parse(text);
  // Small whole counts (5 seats, 6 recalls) are read at a glance: no count for them.
  const parts = parsed && (parsed[1] >= 20 || parsed[2] > 0) ? parsed : null;
  const ref = useRef<HTMLSpanElement>(null);
  const [progress, setProgress] = useState(1);

  // Before the first paint, so the figure never shows whole and then drops to nothing.
  useLayoutEffect(() => {
    const el = ref.current;
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true;
    if (!el || !parts || still || typeof IntersectionObserver === 'undefined') {
      setProgress(1);
      return;
    }
    let frame = 0;
    setProgress(0);
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        const start = performance.now();
        const step = (now: number) => {
          const t = Math.min(1, (now - start) / duration);
          // Fast at first, settling into the figure.
          setProgress(1 - (1 - t) ** 3);
          if (t < 1) frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
      },
      { threshold: 0.4 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
    // Once per figure.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, duration]);

  // One element throughout, watched from the start: counted, it holds plain
  // text; while counting, a screen reader hears the figure itself rather than
  // every step on the way.
  if (!parts || progress >= 1) return <span ref={ref}>{text}</span>;
  const [prefix, target, decimals, suffix] = parts;
  const now = (target * progress).toLocaleString('en-CA', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: text.includes(','),
  });
  return (
    <span ref={ref}>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {prefix}
        {now}
        {suffix}
      </span>
    </span>
  );
}
