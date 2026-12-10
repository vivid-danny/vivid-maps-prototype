import type { Listing } from '../model/types';
import type { ComparisonModel } from '../model/comparisonModel';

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
 * Model A's chip reports a tray, and model B's a saved set: both appear once
 * there is something in them and read as state. Model C's chip is an entry
 * point — comparison is a destination the buyer can always reach, so it is
 * always there and opens an empty state at zero. A disabled chip would answer
 * "why can't I press this?" with nothing. `off` carries none.
 */
export function showsCompareChip(model: ComparisonModel, comparedCount: number): boolean {
  if (model === 'c') return true;
  if (model === 'a' || model === 'b') return comparedCount > 0;
  return false;
}

/**
 * Whether an open comparison surface should close itself once the set empties.
 *
 * Model A: yes. Its chip vanishes at zero, so an open tray holding nothing is
 * unreachable and showing an empty shell is the worse end state.
 *
 * Model C: no. Its chip is always present and opens at zero deliberately — the
 * table carries an empty state inviting the buyer to add tickets. Closing on
 * empty would shut the surface in the same frame the chip opened it.
 */
export function closesComparisonWhenEmpty(model: ComparisonModel): boolean {
  return model !== 'c';
}

/**
 * Whether saving a listing raises a confirmation toast.
 *
 * Models B and C both save from a surface that closes, or from a control on a
 * card the buyer is about to swipe past: the listing leaves the view in the
 * same moment it is saved, so the toast is the only confirmation there is.
 *
 * Model A's tray animates the listing into a row the buyer can see, which says
 * the same thing the toast would — and model A is the baseline the other two
 * are tested against, so it keeps its silence. `off` has nothing to confirm.
 */
export function showsSaveSnackbar(model: ComparisonModel): boolean {
  return model === 'b' || model === 'c';
}

/**
 * What a save toggle should do to the confirmation toast.
 *
 * `raise` — the add lands, so confirm it.
 * `dismiss` — the toggle removes. Nothing new is raised, and any pill still up
 *   is cleared: in model C the same bookmark saves and un-saves, so a pill from
 *   a second ago would be describing a listing that is no longer saved, and its
 *   Compare action would open a table one column shorter than it implied.
 * `none` — the model raises no toast, or the add is a no-op because the
 *   comparison is already at `MAX_COMPARISON` (`toggleComparison` drops it
 *   silently, so "Saved!" would be a lie).
 */
export type SaveFeedback = 'raise' | 'dismiss' | 'none';

export function saveFeedbackForToggle(
  model: ComparisonModel,
  { isCompared, isFull }: { isCompared: boolean; isFull: boolean },
): SaveFeedback {
  if (!showsSaveSnackbar(model)) return 'none';
  if (isCompared) return 'dismiss';
  return isFull ? 'none' : 'raise';
}
