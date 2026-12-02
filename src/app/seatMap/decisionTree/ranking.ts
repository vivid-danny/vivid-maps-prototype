import type { Listing } from '../model/types';
import type { DecisionQuestion, FollowUpChip } from './types';

/**
 * The decision tree is a filter stack: the question narrows, the follow-up
 * narrows further, and the surviving set is ordered by the question's ranking.
 * Everything downstream — the list, the pins, the venue paint — reads the same
 * narrowed set, so the map always shows what survived the buyer's answers.
 */

/** Every predicate the current answers put on the stack. Narrowing only. */
export function decisionPredicates(
  question: DecisionQuestion | null,
  followUp: FollowUpChip | null,
): Array<(listing: Listing) => boolean> {
  const predicates: Array<(listing: Listing) => boolean> = [];
  if (question?.filter) predicates.push(question.filter);
  if (followUp?.filter) predicates.push(followUp.filter);
  return predicates;
}

export function narrowListings(
  listings: Listing[],
  predicates: Array<(listing: Listing) => boolean>,
): Listing[] {
  if (predicates.length === 0) return listings;
  return listings.filter((listing) => predicates.every((predicate) => predicate(listing)));
}

/**
 * Orders the narrowed set. A follow-up's own `rank` takes over when it has one
 * — that is the source prototype's `sortBoost` — otherwise the question ranks.
 * Ties break on listingId so the order is stable across renders.
 */
export function rankListings(
  listings: Listing[],
  question: DecisionQuestion | null,
  followUp: FollowUpChip | null,
): Listing[] {
  if (!question) return listings;
  const score = followUp?.rank ?? question.rank;
  return [...listings].sort((a, b) => {
    const delta = score(b) - score(a);
    if (delta !== 0) return delta;
    return a.listingId.localeCompare(b.listingId);
  });
}

/** listingId → position in the ranked order, for a downstream re-sort. */
export function rankIndexByListingId(ranked: Listing[]): Map<string, number> {
  const index = new Map<string, number>();
  ranked.forEach((listing, position) => index.set(listing.listingId, position));
  return index;
}

/**
 * How many of the surviving listings earn a Best Match badge. A follow-up can
 * only tighten the count, never loosen it — narrowing never widens.
 */
export function resolveRecommendedCount(
  question: DecisionQuestion | null,
  followUp: FollowUpChip | null,
): number {
  if (!question) return 0;
  const base = question.recommendedCount;
  if (followUp?.recommendedCount === undefined) return base;
  return Math.min(base, followUp.recommendedCount);
}

/**
 * The reason line for a recommended listing. Rank-aware, and about this listing
 * only — the chips above already say what the buyer filtered on, so restating
 * the follow-up here would read the answer back at them twice.
 *
 * **No caller renders this today.** The listing card carries a Best Match badge
 * over the seat view instead of a prose line. This stays tested and ready — see
 * DECISION_REASONS.md in the repo root for why, and for the four edits that put
 * the line back on screen.
 */
export function recommendationReason(
  listing: Listing,
  rank: number,
  question: DecisionQuestion,
  maxRank: number,
): string {
  return question.reason(listing, rank, maxRank);
}
