import { useCallback, useMemo, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import type { Listing, SelectionState, HoverState, SortBy } from '../seatMap/model/types';
import { ListingCard } from './ListingCard';
import { usePolePosition } from './usePolePosition';
import { SortSelect, type SelectOption } from './chrome/Select';

/** The two orders a buyer can ask for. */
const SORT_OPTIONS: ReadonlyArray<SelectOption<SortBy>> = [
  { value: 'price', label: 'Lowest Price' },
  { value: 'dealScore', label: 'Deal Score' },
];

interface ListingsPanelProps {
  className?: string;
  listings: Listing[];
  /** sectionId -> zone color, for each card's accent bar. */
  zoneColorBySectionId: Map<string, string>;
  selection: SelectionState;
  hoverState: HoverState;
  /** Sort order. Owned by SeatMapRoot so the mobile filter sheet can drive it too. */
  sortBy: SortBy;
  onSortByChange: (sortBy: SortBy) => void;
  /** Mobile hides the count + sort row — the sheet owns sort and the list needs the height. */
  showHeader?: boolean;
  onSelectListing: (listing: Listing) => void;
  onHoverListing: (listing: Listing | null) => void;
  disableHover?: boolean;
  onPolePosition?: (listing: Listing | null) => void;
  /**
   * Perks, zones and quantity composed can empty the list, which the quantity
   * picker alone never could. When they have, the buyer needs a way out that
   * doesn't require guessing which filter did it.
   */
  hasActiveFilters?: boolean;
  onClearFilters?: () => void;
}

export function ListingsPanel({
  className,
  listings,
  zoneColorBySectionId,
  selection,
  hoverState,
  sortBy,
  onSortByChange,
  showHeader = true,
  onSelectListing,
  onHoverListing,
  disableHover,
  onPolePosition,
  hasActiveFilters = false,
  onClearFilters,
}: ListingsPanelProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [containerMounted, setContainerMounted] = useState(false);

  const scrollContainerCallbackRef = useCallback((node: HTMLDivElement | null) => {
    (scrollContainerRef as React.MutableRefObject<HTMLDivElement | null>).current = node;
    if (node) setContainerMounted(true);
  }, []);

  // Filter listings based on selection
  const filteredListings = useMemo(() => {
    if (!selection.sectionId) {
      // No selection - show all listings
      return listings;
    }

    if (selection.rowId) {
      // Row selected - show only listings in that row
      return listings.filter(
        (l) => l.sectionId === selection.sectionId && l.rowId === selection.rowId
      );
    }

    // Section selected - show only listings in that section
    return listings.filter((l) => l.sectionId === selection.sectionId);
  }, [listings, selection.sectionId, selection.rowId]);

  const sortedListings = useMemo(() => {
    const sorted = [...filteredListings];
    if (sortBy === 'price') {
      sorted.sort((a, b) => a.price - b.price);
    } else {
      sorted.sort((a, b) => b.dealScore - a.dealScore);
    }
    return sorted;
  }, [filteredListings, sortBy]);

  /**
   * Production flags the cheapest listing in each section. Nothing in the model
   * carries that, so derive it from the unfiltered list — the flag describes the
   * section, not the current filter, so it must not change as the panel narrows.
   */
  const lowestInSection = useMemo(() => {
    const cheapest = new Map<string, Listing>();
    const counts = new Map<string, number>();
    for (const listing of listings) {
      counts.set(listing.sectionId, (counts.get(listing.sectionId) ?? 0) + 1);
      const current = cheapest.get(listing.sectionId);
      if (!current || listing.price < current.price) cheapest.set(listing.sectionId, listing);
    }
    // "Lowest" says nothing when there is nothing to be lowest than.
    return new Set(
      [...cheapest.entries()]
        .filter(([sectionId]) => (counts.get(sectionId) ?? 0) > 1)
        .map(([, listing]) => listing.listingId),
    );
  }, [listings]);

  const virtualizer = useVirtualizer({
    count: sortedListings.length,
    getScrollElement: () => scrollContainerRef.current,
    estimateSize: () => 80,
    gap: 8,
    paddingStart: 0,
    paddingEnd: 12,
    overscan: 5,
  });

  usePolePosition({
    scrollContainer: containerMounted ? scrollContainerRef.current : null,
    sortedListings,
    enabled: !!onPolePosition,
    onPoleChange: onPolePosition ?? (() => {}),
  });

  return (
    <div className={`flex flex-col min-h-0 bg-white ${className}`}>
      {/* Header — Figma listings header: 24px row, Small/Bold count + borderless sort */}
      {showHeader && (
      <div className="flex h-6 shrink-0 items-center gap-2 bg-white mb-4">
        <h2 className="min-w-0 flex-1 truncate text-small font-bold text-ink">
          {sortedListings.length} {sortedListings.length === 1 ? 'Listing' : 'Listings'}
          {selection.sectionId && (
            <span className="font-normal text-ink-secondary">
              {' '}in {selection.rowId ? `Row ${selection.rowId.replace(/^[A-Z]+/, '')}` : `Section ${listings.find(l => l.sectionId === selection.sectionId)?.sectionLabel || selection.sectionId}`}
            </span>
          )}
        </h2>
        <SortSelect
          value={sortBy}
          options={SORT_OPTIONS}
          onChange={onSortByChange}
          ariaLabel="Sort listings"
        />
      </div>
      )}

      {/* Scrollable virtualized list */}
      <div
        ref={scrollContainerCallbackRef}
        className="scroll-gutter flex-1 overflow-y-auto"
      >
        {sortedListings.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <p className="text-sm text-gray-400">
              {hasActiveFilters && onClearFilters
                ? 'No tickets match these filters.'
                : selection.sectionId
                  ? 'No tickets in this section'
                  : 'No tickets available'}
            </p>
            {hasActiveFilters && onClearFilters && (
              <button
                type="button"
                onClick={onClearFilters}
                className="cursor-pointer rounded-[4px] border border-line bg-white px-3 py-1.5 text-small font-medium text-ink transition-colors hover:bg-surface-50"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div
            style={{
              height: virtualizer.getTotalSize(),
              width: '100%',
              position: 'relative',
            }}
          >
            {virtualizer.getVirtualItems().map((virtualRow) => {
              const listing = sortedListings[virtualRow.index]!;
              return (
                <div
                  key={listing.listingId}
                  ref={virtualizer.measureElement}
                  data-index={virtualRow.index}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    transform: `translateY(${virtualRow.start}px)`,
                  }}
                >
                  <ListingCard
                    listing={listing}
                    isSelected={listing.listingId === selection.listingId}
                    isHovered={listing.listingId === hoverState.listingId}
                    accentColor={zoneColorBySectionId.get(listing.sectionId) ?? null}
                    isLowestInSection={lowestInSection.has(listing.listingId)}
                    onClick={onSelectListing}
                    onHover={onHoverListing}
                    disableHover={disableHover}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
