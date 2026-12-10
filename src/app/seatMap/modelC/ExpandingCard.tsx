import { useMemo, useState } from 'react';
import { Bookmark, Columns3, X } from 'lucide-react';
import type { EventInfo, Listing } from '../model/types';
import { MAX_COMPARISON } from '../behavior/comparison';
import { listingSeatLabel } from '../behavior/seatNumbers';
import { ChipSelect, type SelectOption } from '../../components/chrome/Select';
import { TicketDetailEventInfo } from '../../components/ticketDetail/TicketDetailEventInfo';
import { TicketDetailDelivery } from '../../components/ticketDetail/TicketDetailDelivery';
import { TicketDetailPerks } from '../../components/ticketDetail/TicketDetailPerks';
import { DetailRow, DetailSection } from '../../components/ticketDetail/DetailPrimitives';
import { DealScorePill } from '../../components/listingRow/DealScorePill';
import { formatPrice } from '../behavior/utils';

export interface ExpandingCardProps {
  listing: Listing;
  eventInfo: EventInfo;
  initialQuantity: number;
  isCompared: boolean;
  isComparisonFull: boolean;
  onToggleCompare: () => void;
  onCollapse: () => void;
  onSeeAllInSection?: () => void;
}

/**
 * A rail card opened in place: the same ticket-detail information the other
 * models show on a full-screen page, in a card that grew out of the rail rather
 * than a page that covered it.
 *
 * Two things are its own, and both follow from being a card with a bottom edge:
 *
 * - a dedicated header row (section, row, seats, with the quantity control on
 *   the right) instead of `TicketDetailHeader`'s photo with floating chips;
 * - a sticky bottom bar carrying Checkout alone, full width. Saving is the
 *   bookmark on the photo — the same control the rail card carries, so the
 *   gesture does not change when the card opens.
 *
 * Everything below the header is the production detail page's own components, so
 * the information and its layout match what a buyer sees elsewhere.
 */
export function ExpandingCard({
  listing,
  eventInfo,
  initialQuantity,
  isCompared,
  isComparisonFull,
  onToggleCompare,
  onCollapse,
  onSeeAllInSection,
}: ExpandingCardProps) {
  // The quantity filter can ask for more than this listing has.
  const [quantity, setQuantity] = useState(Math.min(initialQuantity, listing.quantityAvailable));

  const quantityOptions = useMemo<ReadonlyArray<SelectOption<number>>>(
    () =>
      Array.from({ length: listing.quantityAvailable }, (_, i) => i + 1).map((n) => ({
        value: n,
        label: `${n} ${n === 1 ? 'ticket' : 'tickets'}`,
      })),
    [listing.quantityAvailable],
  );

  const isAtCapacity = isComparisonFull && !isCompared;
  const seatLabel = listingSeatLabel(listing);

  // An unmapped listing has no row we recognize — "Row null" is the bug this
  // guards, and the section alone is the honest reading.
  const locationParts = [
    `Section ${listing.sectionLabel}`,
    listing.rowNumber === null ? null : `Row ${listing.rowNumber}`,
    // `listingSeatLabel` already reads "Seat 6" / "Seats 6-8" — prefixing it
    // again gives "Seats Seats 6-8".
    seatLabel,
  ].filter((part): part is string => part !== null);

  return (
    <div className="relative flex h-full min-h-0 flex-col overflow-hidden rounded-t-lg bg-white shadow-[0_-2px_12px_rgba(4,9,44,0.12)]">
      {/* Only the bottom bar is pinned — the seat view and the header row scroll
          with the rest of the page, so they live inside the scroll container. */}
      <div className="scroll-gutter min-h-0 flex-1 overflow-y-auto">
        <img
          src={listing.seatViewUrl}
          alt={`View from Section ${listing.sectionLabel}`}
          className="h-[180px] w-full shrink-0 object-cover"
        />
        {/* Header row: what these tickets are, and how many you want. */}
        <div className="flex shrink-0 items-start gap-3 border-b border-line-thin px-4 py-3">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="truncate text-body font-bold text-ink">{locationParts.join(' · ')}</p>
            <div className="flex items-center gap-1.5">
              <span className="text-small font-medium text-ink">
                {formatPrice(listing.price)}
                <span className="font-normal text-ink-secondary"> ea</span>
              </span>
              <DealScorePill score={listing.dealScore} />
            </div>
          </div>
          <ChipSelect
            value={quantity}
            options={quantityOptions}
            onChange={setQuantity}
            ariaLabel="Ticket quantity"
            className="relative flex h-9 shrink-0 cursor-pointer items-center justify-between gap-1 rounded-[4px] border border-line bg-white px-3 text-small text-ink focus-visible:ring-1 focus-visible:ring-[#CE3197]"
          />
        </div>
        {onSeeAllInSection && (
          <div className="px-4 pt-3">
            <button
              type="button"
              onClick={onSeeAllInSection}
              className="cursor-pointer text-small font-medium text-[#CE3197] underline-offset-2 hover:underline"
            >
              See all tickets in this section
            </button>
          </div>
        )}
        {/* `divider={false}` explicitly — the prop defaults to `true`, so leaving
            it off still drew the rule. With the See all link above it, that rule
            boxes the link in between two hairlines a few pixels apart. */}
        <TicketDetailEventInfo eventInfo={eventInfo} divider={false} />
        <TicketDetailDelivery delivery={listing.delivery} />
        <TicketDetailPerks listing={listing} perks={listing.perks} />
        {listing.quantityAvailable > 1 && (
          <DetailSection label="Seated Together" collapsible>
            <DetailRow
              icon={<Columns3 className="h-[22px] w-[22px]" strokeWidth={1.75} />}
              title="Seated Together"
              description={
                listing.rowNumber !== null && !listing.isSectionUnmapped
                  ? `Experience it live — together in Row ${listing.rowNumber}.`
                  : 'Experience it live — together.'
              }
            />
          </DetailSection>
        )}
        {listing.isSectionUnmapped && (
          <DetailSection label="Notes" collapsible>
            <p className="text-caption font-normal text-ink-secondary">
              {"We don't recognize the row(s) listed for this ticket, so we're displaying it in the last row of this section."}
            </p>
          </DetailSection>
        )}
      </div>

      {/* Save is the bookmark the rail card carries, filled in the compared
          pin's pink — the gesture does not change when the card opens. Absolute
          to the card, like the close button beside it, so it stays reachable
          once the photo has scrolled away. */}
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
        className={`absolute right-[52px] top-3 z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/95 shadow-[0_1px_3px_rgba(4,9,44,0.18)] backdrop-blur-sm transition-colors hover:bg-white ${
          isAtCapacity ? 'cursor-not-allowed text-ink-muted opacity-70' : ''
        } ${isCompared ? 'text-[#CE3197]' : 'text-ink'}`}
      >
        <Bookmark className="h-4 w-4" fill={isCompared ? 'currentColor' : 'none'} />
      </button>

      <button
        type="button"
        onClick={onCollapse}
        aria-label="Close ticket details"
        className="absolute right-3 top-3 z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/95 text-ink shadow-[0_1px_3px_rgba(4,9,44,0.18)] backdrop-blur-sm transition-colors hover:bg-white"
      >
        <X className="h-4 w-4" />
      </button>

      {/* Sticky bottom bar: Checkout alone, full width. Compare used to sit
          beside it as an outline variant, but the bookmark on the photo already
          carries saving — two controls for one action read as two decisions. */}
      <div className="flex shrink-0 items-center border-t border-line-thin bg-white px-4 py-3">
        <button
          type="button"
          className="h-12 w-full cursor-pointer rounded-[4px] bg-[#CE3197] text-body font-medium text-white transition-colors hover:bg-[#B72A86] active:bg-[#A02475]"
        >
          Checkout
        </button>
      </div>
    </div>
  );
}
