import { useEffect, useState } from 'react';

export type GaugeTone = 'good' | 'bad' | 'even' | 'neutral';

const TONE_STROKE: Record<GaugeTone, string> = {
  good: 'text-accent',
  bad: 'text-amber-300',
  even: 'text-zinc-300',
  neutral: 'text-zinc-300',
};

/** The arc's radius and length, in the drawing's units. */
const R = 40;
const ARC = Math.PI * R;

/**
 * A dial, as on a dashboard: the car's figure against its class's middle,
 * which sits straight up. Half the middle is the left stop, one and a half
 * the right. The arc fills from the left to the needle, in the verdict's
 * colour; the needle sweeps into place once, on arrival.
 */
export default function Gauge({
  car,
  typical,
  tone,
  label,
  className = '',
}: {
  car: number;
  typical: number;
  tone: GaugeTone;
  /** What it shows, for a screen reader: "7.8 L/100 km against a typical 9.3". */
  label: string;
  className?: string;
}) {
  const ratio = typical > 0 ? car / typical : 1;
  const share = Math.min(1, Math.max(0, ratio - 0.5));
  // Drawn at rest first, then moved, so the sweep is a transition.
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setArmed(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const shown = armed ? share : 0;
  const angle = -90 + shown * 180;

  return (
    <svg viewBox="0 0 100 56" role="img" aria-label={label} className={className}>
      {/* The scale: a track, five ticks, the class's middle marked longest. */}
      <path
        d={`M ${50 - R} 50 A ${R} ${R} 0 0 1 ${50 + R} 50`}
        fill="none"
        stroke="currentColor"
        strokeWidth="5"
        className="text-zinc-800"
      />
      {[0, 0.25, 0.5, 0.75, 1].map((at) => {
        const a = Math.PI * (1 - at);
        const inner = at === 0.5 ? R - 13 : R - 9;
        return (
          <line
            key={at}
            x1={50 + Math.cos(a) * (R - 5)}
            y1={50 - Math.sin(a) * (R - 5)}
            x2={50 + Math.cos(a) * inner}
            y2={50 - Math.sin(a) * inner}
            stroke="currentColor"
            strokeWidth={at === 0.5 ? 1.6 : 1}
            className={at === 0.5 ? 'text-zinc-400' : 'text-zinc-700'}
          />
        );
      })}
      {/* The car's share of the scale, in the verdict's colour. */}
      <path
        d={`M ${50 - R} 50 A ${R} ${R} 0 0 1 ${50 + R} 50`}
        fill="none"
        stroke="currentColor"
        strokeWidth="5"
        strokeDasharray={`${shown * ARC} ${ARC}`}
        className={`${TONE_STROKE[tone]} transition-[stroke-dasharray] duration-[1100ms] ease-out motion-reduce:transition-none`}
      />
      {/* The needle and its hub. */}
      <g
        style={{ transform: `rotate(${angle}deg)`, transformOrigin: '50px 50px' }}
        className="transition-transform duration-[1100ms] ease-[cubic-bezier(0.22,1.2,0.36,1)] motion-reduce:transition-none"
      >
        <line
          x1="50"
          y1="50"
          x2="50"
          y2={50 - R + 4}
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="square"
          className="text-white"
        />
      </g>
      <circle cx="50" cy="50" r="3.5" className="fill-white" />
    </svg>
  );
}

/**
 * A row of segments, as on a dashboard's bar meter: one per place, the
 * car's lit. Places run from the most (left) to the fewest.
 */
export function SegmentMeter({
  position,
  of,
  tone,
  label,
  className = '',
}: {
  /** 1 is the left end. */
  position: number;
  of: number;
  tone: GaugeTone;
  label: string;
  className?: string;
}) {
  const fill = {
    good: 'bg-accent',
    bad: 'bg-amber-300',
    even: 'bg-zinc-300',
    neutral: 'bg-zinc-300',
  }[tone];
  return (
    <span role="img" aria-label={label} className={`flex gap-[3px] ${className}`}>
      {Array.from({ length: of }, (_, i) => (
        <span
          key={i}
          className={`h-2 flex-1 min-w-[3px] ${i === position - 1 ? fill : 'bg-zinc-800'}`}
        />
      ))}
    </span>
  );
}
