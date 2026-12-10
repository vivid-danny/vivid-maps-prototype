import { Bookmark, Eye, EyeOff, Users, X } from 'lucide-react';
import type { Listing } from '../model/types';
import { formatPrice } from '../behavior/utils';
import { listingSeatLabel } from '../behavior/seatNumbers';
import { DealScorePill } from '../../components/listingRow/DealScorePill';
import { MAX_COMPARISON } from '../behavior/comparison';
import { RAIL_CARD_HEIGHT } from './sheetTop';

export interface RailCardProps {
  listing: Listing;
  /** Zone color for the card's left edge, matching the map and the list. */
  accentColor: string | null;
  isSelected: boolean;
  onClick: () => void;
  /** Leave card mode and go back to the vertical list. */
  onClose: () => void;
  /** Saved for comparison — the bookmark fills. */
  isCompared: boolean;
  /** `MAX_COMPARISON` already saved, and this listing is not one of them. */
  isComparisonFull: boolean;
  onToggleCompare: () => void;
}

/**
 * The compact card in model C's horizontal carousel.
 *
 * Deliberately **not** `ListingCard`. The list row is an 80px band with the seat
 * view in a 100px lane on the left, built to stack; a card floating alone over
 * the map has the whole width to work with and only one listing to describe, so
 * it follows the reference's compact-card pattern instead: the seat view runs
 * full width across the top, perk badges sit over its lower edge, and the facts
 * split into a two-column row beneath.
 */

/** Photo, then the info row. Keep in step with RAIL_CARD_HEIGHT. */
const PHOTO_HEIGHT = 120;

/** The two round controls riding the photo's top-right corner. */
const PHOTO_CONTROL =
  'flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/95 shadow-[0_1px_3px_rgba(4,9,44,0.18)] backdrop-blur-sm transition-colors hover:bg-white';

const BADGE =
  'flex items-center gap-1 rounded-[3px] bg-white/95 px-1.5 py-0.5 text-[10px] font-medium leading-[14px] text-ink shadow-[0_1px_2px_rgba(4,9,44,0.12)] backdrop-blur-sm';

export function RailCard({
  listing,
  accentColor,
  isSelected,
  onClick,
  onClose,
  isCompared,
  isComparisonFull,
  onToggleCompare,
}: RailCardProps) {
  const isAtCapacity = isComparisonFull && !isCompared;
  const seatLabel = listingSeatLabel(listing);
  const meta = [
    listing.rowNumber === null ? null : `Row ${listing.rowNumber}`,
    seatLabel,
  ].filter((part): part is string => part !== null);

  return (
    <div className="relative h-full">
    <button
      type="button"
      onClick={onClick}
      aria-label={`Section ${listing.sectionLabel}${
        listing.rowNumber === null ? '' : `, Row ${listing.rowNumber}`
      } — ${formatPrice(listing.price)} each. Tap for details.`}
      className={`flex w-full cursor-pointer flex-col overflow-hidden rounded-lg bg-white text-left shadow-[0_2px_8px_rgba(4,9,44,0.16),0_0_0_1px_rgba(4,9,44,0.06)] transition-shadow ${
        isSelected ? 'ring-2 ring-[#CE3197]' : ''
      }`}
      style={{ height: RAIL_CARD_HEIGHT }}
    >
      <div className="relative w-full shrink-0" style={{ height: PHOTO_HEIGHT }}>
        <img
          src={listing.seatViewUrl}
          alt={`View from Section ${listing.sectionLabel}`}
          className="h-full w-full object-cover"
        />
        {/* Badges ride the photo's lower edge, as in the reference — they
            describe the view, so they belong on it. */}
        <div className="absolute inset-x-2 bottom-2 flex flex-wrap items-center gap-1">
          <span className={BADGE}>
            {listing.isObstructed ? (
              <>
                <EyeOff className="h-2.5 w-2.5 shrink-0" />
                Obstructed View
              </>
            ) : (
              <>
                <Eye className="h-2.5 w-2.5 shrink-0" />
                Unobstructed View
              </>
            )}
          </span>
          {listing.quantityAvailable > 1 && (
            <span className={BADGE}>
              <Users className="h-2.5 w-2.5 shrink-0" />
              Seated Together
            </span>
          )}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 items-start gap-2 pr-3">
        {/* The zone bar closes the info block's left edge, the way the accent
            closes the list row's. */}
        <span
          aria-hidden
          className="h-full w-1.5 shrink-0"
          style={{ backgroundColor: accentColor ?? 'rgba(4,9,44,0)' }}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 py-2.5">
          <p className="truncate text-small font-bold text-ink">Section {listing.sectionLabel}</p>
          {meta.length > 0 && (
            <p className="truncate text-caption font-normal text-ink-secondary">
              {meta.join(' · ')}
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-0.5 py-2.5">
          <DealScorePill score={listing.dealScore} />
          <p className="text-caption font-normal text-ink-secondary">Fees Incl.</p>
          <p className="whitespace-nowrap text-body font-bold text-ink">
            {formatPrice(listing.price)}
            <span className="text-caption font-normal text-ink-secondary"> ea</span>
          </p>
        </div>
      </div>
    </button>

      {/* Save and dismiss ride the photo's corner. Siblings of the card button
          rather than children: nesting buttons is invalid HTML and the inner one
          does not reliably fire.

          The bookmark *is* model C's save control at this detent — the card has
          no bottom bar to carry a Compare button, and the expanded card's own
          Compare is a tap away behind the card. Filled when saved, matching the
          compared pin's pink on the map. */}
      <div className="absolute right-2 top-2 flex items-center gap-1.5">
        <button
          type="button"
          onClick={onToggleCompare}
          disabled={isAtCapacity}
          aria-pressed={isCompared}
          aria-label={
            isCompared
              ? `Remove Section ${listing.sectionLabel} from compare`
              : `Save Section ${listing.sectionLabel} to compare`
          }
          title={
            isAtCapacity
              ? `You can compare up to ${MAX_COMPARISON} listings`
              : isCompared
                ? 'Saved to compare'
                : 'Save to compare'
          }
          className={`${PHOTO_CONTROL} ${
            isAtCapacity ? 'cursor-not-allowed text-ink-muted opacity-70' : ''
          } ${isCompared ? 'text-[#CE3197]' : 'text-ink'}`}
        >
          <Bookmark className="h-4 w-4" fill={isCompared ? 'currentColor' : 'none'} />
        </button>
        {/* The carousel has no drag handle, so the way back to the list lives on
            the card — as it does in the reference's compact card. */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Back to all tickets"
          title="Back to all tickets"
          className={`${PHOTO_CONTROL} text-ink`}
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
