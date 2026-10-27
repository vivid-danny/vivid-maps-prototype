import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { LayoutMode, Listing } from '../../seatMap/model/types';
import { MAX_COMPARISON } from '../../seatMap/behavior/comparison';
import { ComparisonCard } from './ComparisonCard';

type ComparePhase = 'closed' | 'entering' | 'open' | 'exiting';

interface ComparisonViewProps {
  isOpen: boolean;
  listings: Listing[];
  layoutMode: LayoutMode;
  onClose: () => void;
  onRemove: (listingId: string) => void;
  onView: (listing: Listing) => void;
}

/**
 * Comparison surface: a centered modal on desktop, a bottom sheet on mobile.
 * Rendered `fixed` at the app root so it escapes the map container's overflow
 * clipping without needing a portal.
 *
 * Mirrors the detail panel's 4-phase enter/exit machine (SeatMapRoot) so the
 * content stays mounted through the exit animation.
 */
export function ComparisonView({
  isOpen,
  listings,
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
    : `compare-modal--${phase} w-[560px] max-h-[80vh] rounded-lg`;

  return (
    <div className={`fixed inset-0 z-[80] flex ${isMobile ? 'items-end' : 'items-center justify-center'}`}>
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
          <div className="min-w-0">
            <h2 className="text-body font-bold text-ink">Compare tickets</h2>
            <p className="text-caption font-normal text-ink-muted">
              {visibleListings.length} of {MAX_COMPARISON} selected
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded border border-line bg-white text-ink transition-colors hover:bg-surface-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          className={`no-scrollbar flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4 ${
            isMobile ? 'pb-8' : ''
          }`}
        >
          {visibleListings.map((listing) => (
            <ComparisonCard
              key={listing.listingId}
              listing={listing}
              onRemove={onRemove}
              onView={onView}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
