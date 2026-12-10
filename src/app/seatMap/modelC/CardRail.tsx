import { useCallback, useEffect, useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import type { Listing } from '../model/types';
import { RailCard } from './RailCard';
import { RAIL_BOTTOM_GAP, RAIL_CARD_HEIGHT, RAIL_TOP_GAP } from './sheetTop';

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
  /** Saved-for-comparison ids, for each card's bookmark. */
  comparedListingIds: ReadonlySet<string>;
  isComparisonFull: boolean;
  onToggleCompare: (listingId: string) => void;
}

/** Card width as a fraction of the viewport, leaving the next card peeking. */
const CARD_VW = 0.84;
const GAP = 12;
/** Inset of the first card from the viewport edge. */
const EDGE = 12;

/**
 * The collapsed state of model C's mobile drawer: a horizontal, snapping rail of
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
  comparedListingIds,
  isComparisonFull,
  onToggleCompare,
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
    // Already resting on that card — scrolling again would fire `handleScroll`,
    // which reports the centred card, which is what set this selection.
    const el = scrollRef.current;
    const offset = index * (cardWidth + GAP);
    if (el && Math.abs(el.scrollLeft - offset) < 2) return;
    virtualizer.scrollToIndex(index, { align: 'start' });
    // `virtualizer` is stable per scroll element; re-running on its identity
    // would re-scroll on every measure.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedListingId, listings, cardWidth]);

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

  // One card does not fill the rail, and left at the edge inset it reads as a
  // list that has been cut off rather than as the one ticket that matched. When
  // the whole set fits, centre it; past that the edge inset is what leaves the
  // next card peeking.
  const viewportWidth = typeof window === 'undefined' ? 390 : window.innerWidth;
  const totalSize = virtualizer.getTotalSize();
  const edgeInset = Math.max(EDGE, (viewportWidth - totalSize) / 2);

  return (
    <div
      ref={scrollRef}
      onScroll={handleScroll}
      className="w-full overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      // The vertical padding is what keeps the selected card's ring and every
      // card's shadow from being sliced off: a horizontal scroller must clip
      // vertically, so anything painted outside a card's box needs room inside.
      style={{
        scrollSnapType: 'x mandatory',
        paddingTop: RAIL_TOP_GAP,
        paddingBottom: RAIL_BOTTOM_GAP,
      }}
    >
      <div
        className="relative"
        style={{ width: totalSize + edgeInset * 2, height: RAIL_CARD_HEIGHT }}
      >
        {virtualizer.getVirtualItems().map((item) => {
          const listing = listings[item.index]!;
          return (
            <div
              key={listing.listingId}
              className="absolute left-0 top-0"
              style={{
                width: cardWidth,
                transform: `translateX(${item.start + edgeInset}px)`,
                scrollSnapAlign: 'center',
              }}
            >
              <RailCard
                listing={listing}
                accentColor={zoneColorBySectionId.get(listing.sectionId) ?? null}
                isSelected={listing.listingId === selectedListingId}
                onClick={() => onExpand(listing.listingId)}
                onClose={onRaiseDrawer}
                isCompared={comparedListingIds.has(listing.listingId)}
                isComparisonFull={isComparisonFull}
                onToggleCompare={() => onToggleCompare(listing.listingId)}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
