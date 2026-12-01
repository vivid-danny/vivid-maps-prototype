import { BadgeCheck } from 'lucide-react';
import type { Listing } from '../../seatMap/model/types';
import { parseSeatFeatureId } from '../../seatMap/model/ids';
import { formatPrice } from '../../seatMap/behavior/utils';
import { DealScorePill } from '../listingRow/DealScorePill';

interface TicketDetailInfoProps {
  listing: Listing;
  /** Returns to the list with this listing's section selected. */
  onSeeAllInSection?: () => void;
}

function formatSeatNumbers(seatIds: string[]): string | null {
  const seatNumbers = seatIds
    .map((seatId) => parseSeatFeatureId(seatId)?.seatNumber ?? null)
    .filter((seatNumber): seatNumber is number => seatNumber !== null)
    .sort((a, b) => a - b);

  if (seatNumbers.length === 0) return null;
  if (seatNumbers.length === 1) return `Seat ${seatNumbers[0]}`;

  const isContiguous = seatNumbers.every((seatNumber, index) => (
    index === 0 || seatNumber === seatNumbers[index - 1] + 1
  ));

  if (isContiguous) {
    return `Seats ${seatNumbers[0]}-${seatNumbers[seatNumbers.length - 1]}`;
  }

  return `Seats ${seatNumbers.join(', ')}`;
}

/**
 * The block under the photo: deal pill, section name, row line, section link and
 * the price column. Production reserves the left of the pill row for a pink
 * scarcity badge; the prototype has no scarcity data, so that slot stays empty.
 */
export function TicketDetailInfo({ listing, onSeeAllInSection }: TicketDetailInfoProps) {
  const formattedSeatNumbers = listing.isUnmapped ? null : formatSeatNumbers(listing.seatIds);
  const rowParts = [
    listing.rowNumber === null ? null : `Row ${listing.rowNumber}`,
    `${listing.quantityAvailable} ${listing.quantityAvailable === 1 ? 'ticket' : 'tickets'}`,
    formattedSeatNumbers,
  ].filter((part): part is string => part !== null);
  const isSuperSeller = listing.perks.includes('super_seller');

  return (
    <div className="flex flex-col gap-1 px-4 pt-4">
      <div className="flex min-h-[18px] items-start justify-between gap-2">
        <span />
        <DealScorePill score={listing.dealScore} />
      </div>

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-[18px] font-bold leading-[22.5px] text-ink">
            Section {listing.sectionLabel}
          </h3>
          <p className="flex flex-wrap items-center gap-x-1 text-body font-normal leading-5 text-ink">
            <span>{rowParts.join(' | ')}</span>
            {isSuperSeller && (
              <span className="flex items-center gap-1">
                <span aria-hidden className="text-[#A0A2B3]">|</span>
                <BadgeCheck aria-hidden className="h-5 w-5 shrink-0 text-[#13BDC3]" />
                Super Seller
              </span>
            )}
          </p>
          {onSeeAllInSection && (
            <button
              type="button"
              onClick={onSeeAllInSection}
              className="mt-1 cursor-pointer text-left text-small font-normal text-[#CE3197] hover:underline"
            >
              See all tickets in this section
            </button>
          )}
        </div>

        <div className="shrink-0 text-right">
          <p className="text-caption font-normal text-ink-secondary">Fees Incl.</p>
          <p className="text-[20px] font-bold leading-[25px] text-ink">
            {formatPrice(listing.price)}
            <span className="text-caption font-normal text-ink-muted"> ea</span>
          </p>
        </div>
      </div>
    </div>
  );
}
