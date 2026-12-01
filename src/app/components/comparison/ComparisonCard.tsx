import { Trash2 } from 'lucide-react';
import type { Listing } from '../../seatMap/model/types';
import { ListingCard } from '../ListingCard';

interface ComparisonCardProps {
  listing: Listing;
  /** Zone color for the accent bar, so the row matches the one in the listings panel. */
  accentColor: string | null;
  onRemove: (listingId: string) => void;
  onView: (listing: Listing) => void;
}

/** ListingCard wants a hover callback; the tray has nothing to sync hover with. */
const NOOP = () => {};

/**
 * A compared listing is the same row the buyer picked it from — the listings panel's
 * ListingCard, full width, so nothing has to be re-learned. The only addition is remove,
 * floated over the seat view: that photo is identical on every row, so it is the one
 * place in the card that can be covered without losing information.
 */
export function ComparisonCard({ listing, accentColor, onRemove, onView }: ComparisonCardProps) {
  const locationLabel = listing.rowNumber === null
    ? `Section ${listing.sectionLabel}`
    : `Section ${listing.sectionLabel}, Row ${listing.rowNumber}`;

  return (
    <div className="relative">
      <ListingCard
        listing={listing}
        isSelected={false}
        isHovered={false}
        accentColor={accentColor}
        onClick={onView}
        onHover={NOOP}
        disableHover
      />

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation(); // the row underneath opens the detail page
          onRemove(listing.listingId);
        }}
        aria-label={`Remove ${locationLabel} from comparison`}
        title="Remove from comparison"
        className="absolute left-2 top-1.5 z-10 flex h-7 w-7 cursor-pointer items-center justify-center rounded-[4px] bg-white/90 text-ink shadow-[0_1px_3px_rgba(0,0,0,0.05),0_1px_2px_-1px_rgba(0,0,0,0.08),0_0_0_1px_rgba(0,0,0,0.06)] backdrop-blur-sm transition-colors hover:bg-white"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
