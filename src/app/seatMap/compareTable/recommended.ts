import type { Listing } from '../model/types';

/**
 * The saved listing to badge "Recommended": highest deal score, then lowest price.
 * A full tie keeps the earlier listing, i.e. the leftmost column.
 * Returns null below two listings, since there is nothing to choose between.
 *
 * A score under the DealScorePill floor (6.0) does not disqualify a listing, so a
 * set of all-low scores still gets a badge.
 */
export function recommendedListingId(listings: Listing[]): string | null {
  if (listings.length < 2) return null;

  let best = listings[0];
  for (const candidate of listings.slice(1)) {
    const beatsOnScore = candidate.dealScore > best.dealScore;
    const beatsOnPrice = candidate.dealScore === best.dealScore && candidate.price < best.price;
    if (beatsOnScore || beatsOnPrice) best = candidate;
  }
  return best.listingId;
}
