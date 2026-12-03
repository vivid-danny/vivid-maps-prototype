import type { Listing } from '../model/types';
import type { ComparisonModel } from '../decisionTree/types';

// Maximum listings a buyer can hold in the comparison tray at once. The tray shows a
// dotted placeholder for every slot still free, so this also sets how many it renders.
export const MAX_COMPARISON = 5;

// Toggle a listing in the comparison tray. Adding past MAX_COMPARISON is a no-op;
// the UI disables the Compare button at that point, this is the safety net.
export function toggleComparison(ids: string[], listingId: string): string[] {
  if (ids.includes(listingId)) {
    return ids.filter((id) => id !== listingId);
  }
  if (ids.length >= MAX_COMPARISON) return ids;
  return [...ids, listingId];
}

export function removeFromComparison(ids: string[], listingId: string): string[] {
  if (!ids.includes(listingId)) return ids;
  return ids.filter((id) => id !== listingId);
}

// Drop ids that no longer exist in the (quantity-filtered) listing set.
// Returns the same array reference when nothing changed so effects stay quiet.
export function reconcileComparison(ids: string[], listings: Listing[]): string[] {
  if (ids.length === 0) return ids;
  const present = new Set(listings.map((l) => l.listingId));
  const next = ids.filter((id) => present.has(id));
  return next.length === ids.length ? ids : next;
}

// Resolve ids to listings, preserving the order they were added in.
export function resolveComparedListings(ids: string[], listings: Listing[]): Listing[] {
  if (ids.length === 0) return [];
  const byId = new Map(listings.map((l) => [l.listingId, l]));
  return ids
    .map((id) => byId.get(id))
    .filter((listing): listing is Listing => listing !== undefined);
}

export interface PriceStats {
  /** Cheapest per-ticket price in the set, in cents. */
  lowest: number;
  /** Mean per-ticket price in the set, in cents, rounded to the nearest cent. */
  average: number;
}

// Market context for the comparison tray: how the buyer's picks sit against the
// event as a whole. Returns null for an empty set so the caller renders nothing
// rather than "$0".
export function getPriceStats(listings: Listing[]): PriceStats | null {
  if (listings.length === 0) return null;
  let lowest = Infinity;
  let total = 0;
  for (const listing of listings) {
    if (listing.price < lowest) lowest = listing.price;
    total += listing.price;
  }
  return { lowest, average: Math.round(total / listings.length) };
}

/**
 * Whether the filter row carries a Compare chip at all.
 *
 * Model A's chip reports a tray, and model C's a saved set: both appear once
 * there is something in them and read as state. Model D's chip is an entry
 * point — comparison is a destination the buyer can always reach, so it is
 * always there and opens an empty state at zero. A disabled chip would answer
 * "why can't I press this?" with nothing.
 *
 * Model B's "Find my seats" trigger and model A's chip are mutually exclusive by
 * construction, and neither belongs under `off`.
 */
export function showsCompareChip(model: ComparisonModel, comparedCount: number): boolean {
  if (model === 'd') return true;
  if (model === 'a' || model === 'c') return comparedCount > 0;
  return false;
}

/**
 * Whether an open comparison surface should close itself once the set empties.
 *
 * Model A: yes. Its chip vanishes at zero, so an open tray holding nothing is
 * unreachable and showing an empty shell is the worse end state.
 *
 * Model D: no. Its chip is always present and opens at zero deliberately — the
 * table carries an empty state inviting the buyer to add tickets. Closing on
 * empty would shut the surface in the same frame the chip opened it.
 */
export function closesComparisonWhenEmpty(model: ComparisonModel): boolean {
  return model !== 'd';
}

/**
 * Whether "Clear all" should also close the surface.
 *
 * The same split as `closesComparisonWhenEmpty`, and for the same reason: under
 * model D the empty state is a destination, so clearing lands on it rather than
 * dismissing the surface the buyer just opened.
 */
export function closesComparisonOnClearAll(model: ComparisonModel): boolean {
  return model !== 'd';
}
