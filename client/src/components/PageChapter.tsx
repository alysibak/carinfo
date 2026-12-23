import type { ReactNode } from 'react';

/**
 * A chapter of the car page: its sections under one name, which the chips
 * under the verdict and the pinned bar jump to. Fifteen sections, some a
 * line long, read as five parts. Shown only where a section in it has
 * something to say.
 */
export default function PageChapter({
  id,
  label,
  showLabel = true,
  children,
}: {
  id: string;
  label: string;
  /** Off where the chapter's first heading says the same. */
  showLabel?: boolean;
  children: ReactNode;
}) {
  return (
    // Hidden only where nothing in it rendered; a browser without :has()
    // shows the chapter rather than hide what is in it.
    <div id={id} className="[&:not(:has(section))]:hidden scroll-mt-28">
      {/* A divider you can see while scrolling: the chapter's name, large,
          over a rule, so five parts read as five parts. A paragraph, not a
          heading: each section under it keeps its own. On paper it goes to
          the page with what it names, as the headings do. */}
      {showLabel && (
        <div className="mt-6 sm:mt-10 border-t border-zinc-700 bg-zinc-950/60 print:break-after-avoid">
          <div className="page-wrap-wide pt-6 pb-1 sm:pt-8">
            <p className="flex items-center gap-3 text-2xl sm:text-[2rem] font-bold tracking-[-0.03em] text-white leading-tight">
              <span aria-hidden className="h-6 sm:h-7 w-1 bg-accent shrink-0" />
              {label}
            </p>
          </div>
        </div>
      )}
      {children}
    </div>
  );
}
