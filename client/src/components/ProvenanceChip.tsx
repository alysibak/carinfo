import { useId } from 'react';
import { createPortal } from 'react-dom';
import type { ProvenanceSource } from '../types/car.types';
import { useAnchoredPanel } from '../hooks/useAnchoredPanel';
import { msg, t } from '../i18n';

const LABELS: Record<ProvenanceSource, string> = {
  epa: 'EPA',
  nrcan: msg('NRCan'),
  nhtsa: 'NHTSA',
  estimated: msg('Est.'),
  curated: msg('Maker'),
};

/**
 * A label, not a button: small capitals with no box, which read as a tag a
 * mouse should press. An estimate is set apart in italics.
 */
const STYLES: Record<ProvenanceSource, string> = {
  epa: 'text-zinc-400',
  nrcan: 'text-zinc-400',
  nhtsa: 'text-zinc-400',
  estimated: 'text-zinc-400 italic',
  curated: 'text-zinc-400',
};

/** Where a figure marked with this source came from, in a sentence. */
function explanation(source: ProvenanceSource): string {
  switch (source) {
    case 'epa':
      return t('Measured by the U.S. EPA and published on FuelEconomy.gov.');
    case 'nrcan':
      return t(
        'From Natural Resources Canada’s fuel consumption ratings, for a car EPA never rated.',
      );
    case 'nhtsa':
      return t('From NHTSA, the U.S. road safety agency.');
    case 'estimated':
      return t('Our estimate from the records on file: not a quote or an appraisal.');
    case 'curated':
      return t('The maker’s published figure, read from its own pages.');
  }
}

interface ProvenanceChipProps {
  source?: ProvenanceSource;
  className?: string;
  /**
   * A tap shows where the figure is from: for a chip not inside a link or a
   * button, where a phone has no hover to show the title.
   */
  explain?: boolean;
}

export default function ProvenanceChip({
  source,
  className = '',
  explain = false,
}: ProvenanceChipProps) {
  // Fixed on the page and kept on screen: a card's blur would clip or
  // misplace a panel positioned inside it. Under the chip, or over it near
  // the bottom of the screen.
  const {
    open,
    toggle,
    anchorRef: button,
    panelRef: panel,
    style,
  } = useAnchoredPanel<HTMLButtonElement, HTMLSpanElement>('below');
  const panelId = useId();
  if (!source) return null;
  const chip = `inline-block text-[11px] font-semibold uppercase tracking-[0.08em] leading-none ${STYLES[source]}`;
  if (!explain) {
    return (
      <span className={`${chip} cursor-help ${className}`} title={explanation(source)}>
        {t(LABELS[source])}
      </span>
    );
  }
  return (
    <span className={`inline-flex ${className}`}>
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={toggle}
        className={`${chip} tap-target -m-2 p-2 underline decoration-dotted underline-offset-[3px] decoration-zinc-600 hover:text-white`}
      >
        {t(LABELS[source])}
      </button>
      {open &&
        createPortal(
          <span
            ref={panel}
            id={panelId}
            role="note"
            style={style}
            className="fixed z-200 block w-60 max-w-[calc(100vw-2rem)] border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs leading-relaxed text-zinc-200 shadow-xl"
          >
            {explanation(source)}
          </span>,
          document.body,
        )}
    </span>
  );
}
