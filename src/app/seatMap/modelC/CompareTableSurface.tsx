import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { LayoutMode, Listing } from '../model/types';
import { CompareTable } from './CompareTable';

export interface CompareTableSurfaceProps {
  isOpen: boolean;
  listings: Listing[];
  zoneColorBySectionId: Map<string, string>;
  layoutMode: LayoutMode;
  onClose: () => void;
  onClearAll: () => void;
  onRemove: (listingId: string) => void;
  onView: (listing: Listing) => void;
}

type ComparePhase = 'closed' | 'entering' | 'open' | 'exiting';

/**
 * The shell both of model C's comparison surfaces share: the 4-phase enter/exit
 * machine, Escape and backdrop dismissal, the header, and the empty state. Only
 * the surface's own geometry and animation class differ, which the two exported
 * wrappers supply.
 *
 * Mirrors `ComparisonView`'s machine deliberately — model A's panel, the detail
 * overlay and this all keep content mounted through the exit animation, so they
 * all need the same four phases.
 */
function CompareTableSurface({
  isOpen,
  listings,
  zoneColorBySectionId,
  layoutMode,
  onClose,
  onClearAll,
  onRemove,
  onView,
  phasePrefix,
  geometryClass,
  align,
  showHandle,
}: CompareTableSurfaceProps & {
  /** Animation class stem in styles/index.css — `compare-modal` or `compare-sheet`. */
  phasePrefix: string;
  geometryClass: string;
  align: string;
  showHandle: boolean;
}) {
  // Seeded from `isOpen` rather than always 'closed': a surface mounted already
  // open — or rendered on the server — must paint on its first frame, not after
  // an effect has run. `ComparisonView` starts at 'closed' and loses that frame.
  const [phase, setPhase] = useState<ComparePhase>(isOpen ? 'entering' : 'closed');

  // The surface outlives its own content so it can animate away: a filter change
  // that empties the comparison must not blank the table mid-exit.
  const lastListingsRef = useRef<Listing[]>(listings);
  if (listings.length > 0) {
    lastListingsRef.current = listings;
  }

  useEffect(() => {
    if (isOpen) {
      setPhase('entering');
    } else {
      setPhase((prev) => {
        if (prev === 'open') return 'exiting';
        if (prev === 'entering') return 'closed'; // interrupted mid-enter: instant close
        return prev;
      });
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (phase === 'closed') return null;

  const isExiting = phase === 'exiting';
  // While open with nothing picked, show the empty state rather than the last
  // set — the buyer cleared it on purpose. The held set is only for the exit.
  const visibleListings = listings.length > 0 ? listings : isExiting ? lastListingsRef.current : [];

  const handleAnimationEnd = (e: React.AnimationEvent) => {
    if (e.target !== e.currentTarget) return; // block bubbled events from inner content
    if (phase === 'entering') setPhase('open');
    if (phase === 'exiting') setPhase('closed');
  };

  return (
    <div className={`fixed inset-0 z-[80] flex ${align}`}>
      <button
        type="button"
        aria-label="Close comparison"
        onClick={onClose}
        className={`compare-backdrop--${isExiting ? 'exiting' : 'entering'} absolute inset-0 cursor-default bg-ink/40`}
      />

      <div
        className={`relative flex min-h-0 flex-col overflow-hidden bg-white ${phasePrefix}--${phase} ${geometryClass}`}
        onAnimationEnd={handleAnimationEnd}
        role="dialog"
        aria-modal="true"
        aria-label="Compare tickets"
      >
        {showHandle && (
          <div className="flex shrink-0 justify-center pt-2">
            <span aria-hidden className="h-1 w-9 rounded-full bg-line" />
          </div>
        )}

        <div className="flex shrink-0 items-center justify-between border-b border-line-thin px-4 py-3">
          <h2 className="min-w-0 text-body font-bold text-ink">Compare tickets</h2>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={onClearAll}
              disabled={visibleListings.length === 0}
              className="cursor-pointer rounded px-2 py-1 text-small font-medium text-ink-secondary transition-colors hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
            >
              Clear all
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close comparison"
              className="-mr-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded text-ink-secondary transition-colors hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {visibleListings.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-1 px-8 py-16 text-center">
            <p className="text-body font-medium text-ink">Nothing to compare yet.</p>
            <p className="text-small text-ink-secondary">
              Add tickets with Compare on any listing.
            </p>
          </div>
        ) : (
          <CompareTable
            listings={visibleListings}
            zoneColorBySectionId={zoneColorBySectionId}
            layoutMode={layoutMode}
            onRemove={onRemove}
            onView={onView}
          />
        )}
      </div>
    </div>
  );
}

export { CompareTableSurface };
