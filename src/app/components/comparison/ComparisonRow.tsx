import { useRef } from 'react';
import { ChevronRight } from 'lucide-react';
import type { LayoutMode, Listing } from '../../seatMap/model/types';
import { formatPrice } from '../../seatMap/behavior/utils';

/** A horizontal drag past this is a scroll, so the click that follows isn't a tap. */
const DRAG_TOLERANCE_PX = 10;

interface ComparisonRowProps {
  listings: Listing[];
  layoutMode: LayoutMode;
  onOpen: () => void;
}

/**
 * Comparison model B's tray: a row of compared listings under the filter chips,
 * in the slot the zone filter used to occupy. Hidden until the first listing is
 * added. Tapping it opens the comparison modal/sheet — the only way in.
 */
export function ComparisonRow({ listings, layoutMode, onOpen }: ComparisonRowProps) {
  const isMobile = layoutMode === 'mobile';
  const dragOriginRef = useRef<number | null>(null);

  if (listings.length === 0) return null;

  // The chip area scrolls horizontally on mobile, and a drag-to-scroll ends in a
  // synthetic click. Only treat it as a tap if the pointer barely moved.
  const handlePointerDown = (e: React.PointerEvent) => {
    dragOriginRef.current = e.clientX;
  };

  const handleChipAreaClick = (e: React.MouseEvent) => {
    const origin = dragOriginRef.current;
    dragOriginRef.current = null;
    if (origin !== null && Math.abs(e.clientX - origin) > DRAG_TOLERANCE_PX) return;
    onOpen();
  };

  return (
    <div className="compare-row flex shrink-0 items-stretch gap-2">
      <div
        role="button"
        tabIndex={-1}
        aria-hidden
        onPointerDown={handlePointerDown}
        onClick={handleChipAreaClick}
        className={`flex min-w-0 flex-1 cursor-pointer items-center gap-2 ${
          isMobile ? 'no-scrollbar compare-row__scroller overflow-x-auto pr-2' : ''
        }`}
      >
        {listings.map((listing) => (
          <span
            key={listing.listingId}
            className="flex h-11 shrink-0 flex-col justify-center rounded border border-line bg-white px-3"
          >
            <span className="whitespace-nowrap text-small font-medium leading-tight text-ink">
              {listing.rowNumber === null
                ? `Sec ${listing.sectionLabel}`
                : `Sec ${listing.sectionLabel}, Row ${listing.rowNumber}`}
            </span>
            <span className="text-caption font-normal leading-tight text-ink-secondary">
              {formatPrice(listing.price)} ea.
            </span>
          </span>
        ))}
      </div>

      <button
        type="button"
        onClick={onOpen}
        aria-label={`Compare ${listings.length} ${listings.length === 1 ? 'listing' : 'listings'}`}
        className="flex h-11 shrink-0 cursor-pointer items-center gap-1 rounded bg-[#D63384] px-3 text-small font-medium text-white transition-colors hover:bg-[#C22575] active:bg-[#A91D63]"
      >
        Compare ({listings.length})
        <ChevronRight className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
