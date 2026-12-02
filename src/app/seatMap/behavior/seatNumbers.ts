import type { Listing } from '../model/types';
import { parseSeatFeatureId } from '../model/ids';

/**
 * "Seat 4", "Seats 4-7" or "Seats 4, 9". Contiguous runs collapse to a range —
 * production reads a listing's seats as a block, not a list.
 *
 * Shared by the listing card and the ticket detail so the two never disagree
 * about which seats a listing holds.
 */
export function formatSeatNumbers(seatIds: string[]): string | null {
  const seatNumbers = seatIds
    .map((seatId) => parseSeatFeatureId(seatId)?.seatNumber ?? null)
    .filter((seatNumber): seatNumber is number => seatNumber !== null)
    .sort((a, b) => a - b);

  if (seatNumbers.length === 0) return null;
  if (seatNumbers.length === 1) return `Seat ${seatNumbers[0]}`;

  const isContiguous = seatNumbers.every((seatNumber, index) => (
    index === 0 || seatNumber === seatNumbers[index - 1]! + 1
  ));

  if (isContiguous) {
    return `Seats ${seatNumbers[0]}-${seatNumbers[seatNumbers.length - 1]}`;
  }

  return `Seats ${seatNumbers.join(', ')}`;
}

/** Null for an unmapped listing — it has no seat assignments to claim. */
export function listingSeatLabel(listing: Listing): string | null {
  if (listing.isUnmapped) return null;
  return formatSeatNumbers(listing.seatIds);
}
