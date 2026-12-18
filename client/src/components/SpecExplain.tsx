import { useId } from 'react';
import { createPortal } from 'react-dom';
import type { SpecGlossaryKey } from '../utils/specGlossary';
import { getSpecEntry } from '../utils/specGlossary';
import { useAnchoredPanel } from '../hooks/useAnchoredPanel';
import { t } from '../i18n';

/** Click-to-open spec definition — fixed position, no layout shift. */
export function SpecExplain({ glossaryKey }: { glossaryKey: SpecGlossaryKey }) {
  const { open, toggle, anchorRef, panelRef, style } = useAnchoredPanel<
    HTMLButtonElement,
    HTMLDivElement
  >('above');
  const panelId = useId();
  const { what, why } = getSpecEntry(glossaryKey);

  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        className={`relative inline-flex items-center justify-center w-4 h-4 border text-[11px] leading-none font-semibold shrink-0 transition-colors before:absolute before:-inset-2 pointer-coarse:before:-inset-3 before:content-[''] ${
          open
            ? 'border-zinc-400 text-white bg-zinc-800'
            : 'border-zinc-700 text-zinc-400 hover:text-white hover:border-zinc-500'
        }`}
        aria-label={t('Explain this spec')}
      >
        ?
      </button>
      {open &&
        createPortal(
          <div
            ref={panelRef}
            id={panelId}
            role="dialog"
            className="fixed z-200 w-72 max-w-[calc(100vw-2rem)] px-3 py-2.5 bg-zinc-950 border border-zinc-700 shadow-xl text-xs leading-relaxed"
            style={style}
          >
            <p className="text-zinc-300">{what}</p>
            {why && <p className="text-zinc-400 mt-1.5">{why}</p>}
          </div>,
          document.body,
        )}
    </>
  );
}

/** Label with optional click-to-explain button. */
export function SpecLabel({
  label,
  glossaryKey,
}: {
  label: string;
  glossaryKey?: SpecGlossaryKey;
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {label}
      {glossaryKey && <SpecExplain glossaryKey={glossaryKey} />}
    </span>
  );
}
