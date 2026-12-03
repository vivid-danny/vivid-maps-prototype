import { Eye, EyeOff, Users } from 'lucide-react';
import type { Listing } from '../model/types';
import { formatPrice } from '../behavior/utils';
import { listingSeatLabel } from '../behavior/seatNumbers';
import { DealScorePill } from '../../components/listingRow/DealScorePill';
import { RAIL_CARD_HEIGHT } from './sheetTop';

export interface RailCardProps {
  listing: Listing;
  /** Zone color for the card's left edge, matching the map and the list. */
  accentColor: string | null;
  isSelected: boolean;
  onClick: () => void;
}

/**
 * The compact card in model D's horizontal carousel.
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

const BADGE =
  'flex items-center gap-1 rounded-[3px] bg-white/95 px-1.5 py-0.5 text-[10px] font-medium leading-[14px] text-ink shadow-[0_1px_2px_rgba(4,9,44,0.12)] backdrop-blur-sm';

export function RailCard({ listing, accentColor, isSelected, onClick }: RailCardProps) {
  const seatLabel = listingSeatLabel(listing);
  const meta = [
    listing.rowNumber === null ? null : `Row ${listing.rowNumber}`,
    seatLabel,
  ].filter((part): part is string => part !== null);

  return (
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
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 pt-2.5">
          <p className="truncate text-small font-bold text-ink">Section {listing.sectionLabel}</p>
          {meta.length > 0 && (
            <p className="truncate text-caption font-normal text-ink-secondary">
              {meta.join(' · ')}
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-0.5 pt-2.5">
          <DealScorePill score={listing.dealScore} />
          <p className="text-caption font-normal text-ink-secondary">Fees Incl.</p>
          <p className="whitespace-nowrap text-body font-bold text-ink">
            {formatPrice(listing.price)}
            <span className="text-caption font-normal text-ink-secondary"> ea</span>
          </p>
        </div>
      </div>
    </button>
  );
}
