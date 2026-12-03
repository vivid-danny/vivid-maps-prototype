import { useCallback, useEffect, useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import type { Listing } from '../model/types';
import { ListingCard } from '../../components/ListingCard';

export interface CardRailProps {
  listings: Listing[];
  /** sectionId -> zone color, for each card's accent bar. */
  zoneColorBySectionId: Map<string, string>;
  selectedListingId: string | null;
  /** The card that came to rest in the center. Moves the map's selection. */
  onCenterListing: (listing: Listing) => void;
  onExpand: (listingId: string) => void;
  hasActiveFilters: boolean;
  onClearFilters: () => void;
  /** Raise the drawer back to the vertical list. */
  onRaiseDrawer: () => void;
}

/** Card width as a fraction of the viewport, leaving the next card peeking. */
const CARD_VW = 0.88;
const GAP = 8;

/** `ListingCard` wants a hover callback; the rail is mobile-only, where hover is off. */
const NOOP = () => {};

/**
 * The collapsed state of model D's mobile drawer: a horizontal, snapping rail of
 * listing cards floating over a full-bleed map.
 *
 * Virtualized horizontally — the filtered set runs to hundreds of listings, and
 * the rail shows the same `listings` the vertical list would, in the same order.
 */
export function CardRail({
  listings,
  zoneColorBySectionId,
  selectedListingId,
  onCenterListing,
  onExpand,
  hasActiveFilters,
  onClearFilters,
  onRaiseDrawer,
}: CardRailProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const cardWidth = typeof window === 'undefined' ? 320 : Math.round(window.innerWidth * CARD_VW);

  const virtualizer = useVirtualizer({
    horizontal: true,
    count: listings.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => cardWidth,
    gap: GAP,
    overscan: 3,
  });

  // Which card is centered, reported once the scroll settles rather than per
  // frame: every report moves the map's selection, and panning the map on every
  // frame of a swipe would fight the gesture.
  const settleTimer = useRef<number | null>(null);
  const handleScroll = useCallback(() => {
    if (settleTimer.current !== null) window.clearTimeout(settleTimer.current);
    settleTimer.current = window.setTimeout(() => {
      const el = scrollRef.current;
      if (!el) return;
      const index = Math.round(el.scrollLeft / (cardWidth + GAP));
      const listing = listings[Math.max(0, Math.min(listings.length - 1, index))];
      if (listing) onCenterListing(listing);
    }, 120);
  }, [cardWidth, listings, onCenterListing]);

  useEffect(
    () => () => {
      if (settleTimer.current !== null) window.clearTimeout(settleTimer.current);
    },
    [],
  );

  // A pin tap selects a listing and drops the drawer here; the rail has to land
  // on that card rather than wherever it was left.
  useEffect(() => {
    if (!selectedListingId) return;
    const index = listings.findIndex((l) => l.listingId === selectedListingId);
    if (index < 0) return;
    virtualizer.scrollToIndex(index, { align: 'start' });
    // `virtualizer` is stable per scroll element; re-running on its identity
    // would re-scroll on every measure.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedListingId, listings]);

  if (listings.length === 0) {
    // Never a blank strip: the buyer collapsed the list to look at the map and
    // must be able to get back whatever emptied it.
    return (
      <div className="flex flex-col items-center gap-3 px-6 py-6 text-center">
        <p className="text-small text-ink-secondary">
          {hasActiveFilters ? 'No tickets match these filters.' : 'No tickets to show here.'}
        </p>
        <button
          type="button"
          onClick={hasActiveFilters ? onClearFilters : onRaiseDrawer}
          className="cursor-pointer rounded-[4px] border border-line bg-white px-3 py-1.5 text-small font-medium text-ink transition-colors hover:bg-surface-50"
        >
          {hasActiveFilters ? 'Clear filters' : 'Back to list'}
        </button>
      </div>
    );
  }

  return (
    <div
      ref={scrollRef}
      onScroll={handleScroll}
      className="w-full overflow-x-auto overflow-y-hidden pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      style={{ scrollSnapType: 'x mandatory' }}
    >
      <div
        className="relative"
        style={{ width: virtualizer.getTotalSize(), height: 80 }}
      >
        {virtualizer.getVirtualItems().map((item) => {
          const listing = listings[item.index]!;
          return (
            <div
              key={listing.listingId}
              className="absolute left-0 top-0"
              style={{
                width: cardWidth,
                transform: `translateX(${item.start}px)`,
                scrollSnapAlign: 'start',
              }}
            >
              <div className="rounded-sm bg-white shadow-[0_1px_3px_rgba(4,9,44,0.08),0_1px_2px_-1px_rgba(4,9,44,0.1)]">
                <ListingCard
                  listing={listing}
                  isSelected={listing.listingId === selectedListingId}
                  isHovered={false}
                  accentColor={zoneColorBySectionId.get(listing.sectionId) ?? null}
                  onClick={() => onExpand(listing.listingId)}
                  onHover={NOOP}
                  disableHover
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
