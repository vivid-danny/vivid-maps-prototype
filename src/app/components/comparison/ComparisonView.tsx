import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { LayoutMode, Listing } from '../../seatMap/model/types';
import { MAX_COMPARISON } from '../../seatMap/behavior/comparison';
import { ComparisonCard } from './ComparisonCard';
import { PriceFacts } from './PriceFacts';

type ComparePhase = 'closed' | 'entering' | 'open' | 'exiting';

interface ComparisonViewProps {
  isOpen: boolean;
  listings: Listing[];
  /** Every listing for the event — the price facts are market context, not tray-only. */
  allListings: Listing[];
  eventName: string;
  /** sectionId -> zone color, shared with the listings panel so the rows match. */
  zoneColorBySectionId: Map<string, string>;
  layoutMode: LayoutMode;
  onClose: () => void;
  onRemove: (listingId: string) => void;
  onView: (listing: Listing) => void;
}

/**
 * Comparison surface: a right-hand panel on desktop, a bottom sheet on mobile.
 * The panel leaves the map visible beside it — the point of comparing is to keep
 * looking at where the seats are.
 * Rendered `fixed` at the app root so it escapes the map container's overflow
 * clipping without needing a portal.
 *
 * Mirrors the detail panel's 4-phase enter/exit machine (SeatMapRoot) so the
 * content stays mounted through the exit animation.
 */
export function ComparisonView({
  isOpen,
  listings,
  allListings,
  eventName,
  zoneColorBySectionId,
  layoutMode,
  onClose,
  onRemove,
  onView,
}: ComparisonViewProps) {
  const isMobile = layoutMode === 'mobile';
  const [phase, setPhase] = useState<ComparePhase>('closed');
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

  const visibleListings = listings.length > 0 ? listings : lastListingsRef.current;
  const isExiting = phase === 'exiting';

  const handleAnimationEnd = (e: React.AnimationEvent) => {
    if (e.target !== e.currentTarget) return; // block bubbled events from inner content
    if (phase === 'entering') setPhase('open');
    if (phase === 'exiting') setPhase('closed');
  };

  const surfaceClass = isMobile
    ? `compare-sheet--${phase} w-full max-h-[85vh] rounded-t-lg`
    : `compare-panel--${phase} h-full w-[420px] max-w-[90vw]`;

  return (
    <div className={`fixed inset-0 z-[80] flex ${isMobile ? 'items-end' : 'justify-end'}`}>
      <button
        type="button"
        aria-label="Close comparison"
        onClick={onClose}
        className={`compare-backdrop--${isExiting ? 'exiting' : 'entering'} absolute inset-0 cursor-default bg-ink/40`}
      />

      <div
        className={`relative flex min-h-0 flex-col overflow-hidden bg-white ${surfaceClass}`}
        onAnimationEnd={handleAnimationEnd}
      >
        {isMobile && (
          <div className="flex shrink-0 justify-center pt-2">
            <span aria-hidden className="h-1 w-9 rounded-full bg-line" />
          </div>
        )}

        <div className="flex shrink-0 items-center justify-between border-b border-line-thin px-4 py-3">
          <h2 className="min-w-0 text-body font-bold text-ink">Compare tickets</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison"
            className="-mr-1 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded text-ink-secondary transition-colors hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          className={`scroll-gutter flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4 ${
            isMobile ? 'pb-14' : 'pb-10'
          }`}
        >
          {visibleListings.map((listing) => (
            <ComparisonCard
              key={listing.listingId}
              listing={listing}
              accentColor={zoneColorBySectionId.get(listing.sectionId) ?? null}
              onRemove={onRemove}
              onView={onView}
            />
          ))}

          {/* One dotted placeholder per free slot — how many more fit, shown rather
              than counted. It carries the listing row's 80px band and seat-view lane
              so an empty slot reads as a listing-shaped gap, not a rule.
              `shrink-0` keeps the band at full height once the tray scrolls.
              Decorative: there is nothing to act on here. */}
          {Array.from({ length: Math.max(0, MAX_COMPARISON - visibleListings.length) }).map(
            (_, index) => (
              <div
                key={`empty-${index}`}
                aria-hidden
                className="flex h-20 shrink-0 rounded-sm border border-dashed border-line"
              >
                <div className="h-full w-[100px] shrink-0 border-r border-dashed border-line" />
              </div>
            ),
          )}

          <PriceFacts listings={allListings} eventName={eventName} />
        </div>
      </div>
    </div>
  );
}
