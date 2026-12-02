import type { Listing } from '../model/types';

/** Which comparison prototype is live. Addressed by URL path, never stored. */
export type ComparisonModel = 'a' | 'b' | 'off';

export type DecisionQuestionId =
  | 'best-deal'
  | 'best-view'
  | 'fewest-fees'
  | 'premium-perks'
  | 'selling-fast';

export type FollowUpId = string;

type IconComponent = React.ComponentType<{ className?: string }>;

/**
 * A narrowing step. `filter` removes listings; `rank` scores what survives
 * (higher first). Follow-ups may only narrow — never widen — so a follow-up
 * without a `filter` has to supply a `rank` instead.
 */
export interface FollowUpChip {
  id: FollowUpId;
  label: string;
  icon: IconComponent;
  filter?: (listing: Listing) => boolean;
  rank?: (listing: Listing) => number;
  /** How many of the surviving listings earn a Best Match badge. */
  recommendedCount?: number;
}

export interface DecisionQuestion {
  id: DecisionQuestionId;
  /** Plain-language question, as the buyer reads it. */
  label: string;
  icon: IconComponent;
  /** One line under "Look what we found for you!". */
  description: string;
  filter?: (listing: Listing) => boolean;
  rank: (listing: Listing) => number;
  recommendedCount: number;
  /**
   * Rank-aware reason line for a recommended listing — "why this one, and why
   * here". **Not currently rendered**: the card shows a Best Match badge over
   * the seat view and no prose. Kept, with `recommendationReason` and its tests,
   * so the copy survives the badge treatment. See DECISION_REASONS.md.
   */
  reason: (listing: Listing, rank: number, maxRank: number) => string;
  followUps: FollowUpChip[];
}

/** What the panel hands `SeatMapRoot` to narrow and rank with. */
export interface DecisionSelection {
  level0: DecisionQuestionId | null;
  level1: FollowUpId | null;
}
