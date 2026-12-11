import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { HeaderText, ListingGroup, PanelModel, SortBy, ZoneListing } from '../types';
import { ZoneListingCard } from './ZoneListingCard';
import { SortSelect, type SelectOption } from '../../components/chrome/Select';

/** Same two orders as the base prototype's listings panel. */
const SORT_OPTIONS: ReadonlyArray<SelectOption<SortBy>> = [
  { value: 'price', label: 'Lowest Price' },
  { value: 'dealScore', label: 'Deal Score' },
];

/**
 * Production flags the cheapest listing in each section. Zone-only listings have
 * no section, so they are compared within their zone instead and labelled to say
 * so. Computed across the whole model rather than per tier, so promoting a
 * section's listings into Tier 1 can't mislabel the rows left in Tier 2.
 */
function buildLowestPriceLabels(model: PanelModel): Map<string, string> {
  const everyListing = [
    ...(model.all ?? []),
    ...(model.exact?.listings ?? []),
    ...(model.alsoInZone?.listings ?? []),
  ];

  const cheapest = new Map<string, ZoneListing>();
  const counts = new Map<string, number>();
  for (const listing of everyListing) {
    // Zone-only inventory is only comparable against its zone.
    const key = listing.sectionLabel
      ? `section:${listing.sectionLabel}`
      : `zone:${listing.zoneId ?? 'none'}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
    const current = cheapest.get(key);
    if (!current || listing.price < current.price) cheapest.set(key, listing);
  }

  const labels = new Map<string, string>();
  for (const [key, listing] of cheapest) {
    // "Lowest" says nothing when there is nothing to be lowest than.
    if ((counts.get(key) ?? 0) < 2) continue;
    labels.set(
      listing.listingId,
      key.startsWith('section:') ? 'Lowest Price in Section' : 'Lowest Price in Zone',
    );
  }
  return labels;
}

interface ZoneListingsPanelProps {
  className?: string;
  model: PanelModel;
  selectedListingId: string | null;
  onSelectListing: (listing: ZoneListing) => void;
  onHoverListing: (listing: ZoneListing | null) => void;
  sortBy: SortBy;
  onSortByChange: (sortBy: SortBy) => void;
  /** Mobile keeps the same pinned row, tightened to its column's rhythm. */
  isMobile?: boolean;
}

/**
 * Base-prototype header pattern: bold count, unbolded secondary remainder.
 *
 * Sizing is left to the caller on purpose: `flex-1` means "take the rest of the
 * row" beside the sort control, but inside the column scroll area it means
 * "shrink to nothing", which collapses the header to zero height.
 */
function Header({
  text,
  className,
  innerRef,
}: {
  text: HeaderText;
  className?: string;
  innerRef?: React.Ref<HTMLHeadingElement>;
}) {
  return (
    <h2
      ref={innerRef}
      className={`min-w-0 truncate text-small font-bold text-ink ${className ?? ''}`}
    >
      {text.count}
      {text.detail && <span className="font-normal text-ink-secondary"> {text.detail}</span>}
    </h2>
  );
}

function Group({
  group,
  selectedListingId,
  lowestPriceLabels,
  onSelectListing,
  onHoverListing,
  headerRef,
}: {
  group: ListingGroup;
  selectedListingId: string | null;
  lowestPriceLabels: Map<string, string>;
  onSelectListing: (listing: ZoneListing) => void;
  onHoverListing: (listing: ZoneListing | null) => void;
  headerRef?: React.Ref<HTMLHeadingElement>;
}) {
  return (
    <section className="flex flex-col">
      {/* Tier 1 is already described by the results header above the list. */}
      {group.tier === 2 && <Header text={group.header} className="pb-2" innerRef={headerRef} />}
      <div className="flex flex-col gap-2">
        {group.listings.map((listing) => (
          <ZoneListingCard
            key={listing.listingId}
            listing={listing}
            isSelected={listing.listingId === selectedListingId}
            lowestPriceLabel={lowestPriceLabels.get(listing.listingId) ?? null}
            onSelect={onSelectListing}
            onHover={onHoverListing}
          />
        ))}
      </div>
    </section>
  );
}

/**
 * One list, two tiers. Selecting a section promotes that section's listings but
 * never hides the rest of its zone — the second group always follows, including
 * when the first one is empty.
 */
export function ZoneListingsPanel({
  className,
  model,
  selectedListingId,
  onSelectListing,
  onHoverListing,
  sortBy,
  onSortByChange,
  isMobile = false,
}: ZoneListingsPanelProps) {
  const isEmpty = model.totalVisible === 0;
  const lowestPriceLabels = useMemo(() => buildLowestPriceLabels(model), [model]);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const zoneHeaderRef = useRef<HTMLHeadingElement | null>(null);
  const [zoneHeaderPinned, setZoneHeaderPinned] = useState(false);

  /*
   * The pinned header is Tier 1's header, so it keeps describing the selected
   * section long after Tier 2's listings are the only ones on screen. Once the
   * zone group's own header scrolls up to the top of the list, the pinned row
   * takes over its text — the standard sticky-section-header swap, which is why
   * it happens at the crossing rather than part-way through the group: the
   * inline header is leaving the viewport in the same frame, so the two are
   * never both legible saying different things.
   */
  const syncPinnedHeader = useCallback(() => {
    const scroller = scrollRef.current;
    const header = zoneHeaderRef.current;
    if (!scroller || !header) {
      setZoneHeaderPinned(false);
      return;
    }
    /*
     * Strictly above, not level with: with Tier 1 empty the zone group's header
     * is the first thing in the list, so a `<=` would swap on arrival and lose
     * the "0 listings in Section 119" answer to what the buyer actually clicked.
     */
    const offset = header.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
    setZoneHeaderPinned(offset < -0.5);
  }, []);

  // Filters and selection rebuild the list under a scroll position we keep.
  useEffect(() => {
    syncPinnedHeader();
  }, [syncPinnedHeader, model]);

  const showsZoneHeader = zoneHeaderPinned && model.alsoInZone !== null;
  const pinnedHeader = showsZoneHeader && model.alsoInZone
    ? model.alsoInZone.header
    : model.resultsHeader;

  return (
    <div className={`flex min-h-0 flex-col bg-white ${className ?? ''}`}>
      {/*
       * The count and its sort control get their own row above the list on both
       * widths. Mobile used to let the count scroll away with the listings and
       * ride sort on the filter bar as an icon-only chip, but a count that
       * scrolls off cannot hand over to the zone group's header — the swap is
       * the whole point of pinning it — and a buyer on a phone is the one most
       * likely to have scrolled past the section they picked.
       */}
      <div
        className={`flex h-6 shrink-0 items-center gap-2 bg-white ${isMobile ? 'mb-3' : 'mb-4'}`}
      >
        <Header text={pinnedHeader} className="flex-1" />
        <SortSelect
          value={sortBy}
          options={SORT_OPTIONS}
          onChange={onSortByChange}
          ariaLabel="Sort listings"
        />
      </div>

      <div
        ref={scrollRef}
        onScroll={syncPinnedHeader}
        className="scroll-gutter flex flex-1 flex-col gap-5 overflow-y-auto pb-3"
      >
        {isEmpty && (
          <p className="py-8 text-center text-small text-ink-muted">
            No listings match these filters.
          </p>
        )}

        {model.all && (
          <div className="flex flex-col gap-2">
            {model.all.map((listing) => (
              <ZoneListingCard
                key={listing.listingId}
                listing={listing}
                isSelected={listing.listingId === selectedListingId}
                lowestPriceLabel={lowestPriceLabels.get(listing.listingId) ?? null}
                onSelect={onSelectListing}
                onHover={onHoverListing}
              />
            ))}
          </div>
        )}

        {model.exact && (
          <Group
            group={model.exact}
            selectedListingId={selectedListingId}
            lowestPriceLabels={lowestPriceLabels}
            onHoverListing={onHoverListing}
            onSelectListing={onSelectListing}
          />
        )}

        {model.alsoInZone && (
          <Group
            group={model.alsoInZone}
            selectedListingId={selectedListingId}
            lowestPriceLabels={lowestPriceLabels}
            onHoverListing={onHoverListing}
            onSelectListing={onSelectListing}
            headerRef={zoneHeaderRef}
          />
        )}
      </div>
    </div>
  );
}
