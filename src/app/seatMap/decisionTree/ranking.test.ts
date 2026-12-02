import { describe, expect, it } from 'vitest';
import type { Listing } from '../model/types';
import type { DecisionQuestion, FollowUpChip } from './types';
import {
  decisionPredicates,
  narrowListings,
  rankIndexByListingId,
  rankListings,
  recommendationReason,
  resolveRecommendedCount,
} from './ranking';
import { DECISION_QUESTION_BY_ID, DECISION_QUESTIONS } from './tree';

const Icon = () => null;

function listing(id: string, overrides: Partial<Listing> = {}): Listing {
  return {
    listingId: id,
    sectionId: '101',
    sectionLabel: '101',
    rowId: 'A',
    rowNumber: 1,
    seatIds: [`${id}-1`],
    price: 10_000,
    seatViewUrl: '',
    perks: [],
    dealScore: 5,
    viewScore: 5,
    isObstructed: false,
    sectionInventory: 'medium',
    quantityAvailable: 2,
    feePerTicket: 1_000,
    delivery: { method: 'mobile_transfer', label: 'Mobile', description: '' },
    ...overrides,
  };
}

const cheapQuestion: DecisionQuestion = {
  id: 'best-deal',
  label: 'Which seats are the best deal?',
  icon: Icon,
  description: '',
  rank: (l) => l.dealScore,
  recommendedCount: 3,
  reason: (l, rank) => (rank === 0 ? 'Top pick' : 'Also good'),
  followUps: [],
};

const underOneHundred: FollowUpChip = {
  id: 'under-100',
  label: 'Under $100',
  icon: Icon,
  filter: (l) => l.price < 10_000,
  recommendedCount: 1,
};

describe('decisionPredicates', () => {
  it('is empty with no answers', () => {
    expect(decisionPredicates(null, null)).toEqual([]);
  });

  it('stacks the question and follow-up filters', () => {
    const question: DecisionQuestion = { ...cheapQuestion, filter: (l) => l.perks.length > 0 };
    expect(decisionPredicates(question, underOneHundred)).toHaveLength(2);
  });

  it('skips a question that only ranks', () => {
    expect(decisionPredicates(cheapQuestion, underOneHundred)).toHaveLength(1);
  });
});

describe('narrowListings', () => {
  const all = [
    listing('a', { price: 5_000 }),
    listing('b', { price: 20_000 }),
    listing('c', { price: 9_000, perks: ['aisle'] }),
  ];

  it('returns the input untouched when nothing is narrowing', () => {
    expect(narrowListings(all, [])).toBe(all);
  });

  it('applies every predicate — narrowing only, never widening', () => {
    const narrowed = narrowListings(all, [
      (l) => l.price < 10_000,
      (l) => l.perks.length > 0,
    ]);
    expect(narrowed.map((l) => l.listingId)).toEqual(['c']);
  });

  it('can narrow to nothing', () => {
    expect(narrowListings(all, [() => false])).toEqual([]);
  });
});

describe('rankListings', () => {
  it('leaves order alone with no question', () => {
    const all = [listing('a'), listing('b')];
    expect(rankListings(all, null, null)).toBe(all);
  });

  it('orders by the question score, highest first', () => {
    const all = [
      listing('a', { dealScore: 3 }),
      listing('b', { dealScore: 9 }),
      listing('c', { dealScore: 6 }),
    ];
    expect(rankListings(all, cheapQuestion, null).map((l) => l.listingId)).toEqual(['b', 'c', 'a']);
  });

  it("lets a follow-up's own ranking take over", () => {
    const boosted: FollowUpChip = { ...underOneHundred, filter: undefined, rank: (l) => -l.price };
    const all = [
      listing('a', { dealScore: 9, price: 20_000 }),
      listing('b', { dealScore: 1, price: 4_000 }),
    ];
    expect(rankListings(all, cheapQuestion, boosted).map((l) => l.listingId)).toEqual(['b', 'a']);
  });

  it('breaks ties stably so the order survives a re-render', () => {
    const all = [listing('z'), listing('a'), listing('m')];
    expect(rankListings(all, cheapQuestion, null).map((l) => l.listingId)).toEqual(['a', 'm', 'z']);
  });

  it('does not mutate the input array', () => {
    const all = [listing('a', { dealScore: 1 }), listing('b', { dealScore: 9 })];
    rankListings(all, cheapQuestion, null);
    expect(all.map((l) => l.listingId)).toEqual(['a', 'b']);
  });
});

describe('rankIndexByListingId', () => {
  it('maps each listing to its position', () => {
    const index = rankIndexByListingId([listing('a'), listing('b'), listing('c')]);
    expect([...index.entries()]).toEqual([['a', 0], ['b', 1], ['c', 2]]);
  });
});

describe('resolveRecommendedCount', () => {
  it('is zero with no question', () => {
    expect(resolveRecommendedCount(null, null)).toBe(0);
  });

  it("uses the question's count on its own", () => {
    expect(resolveRecommendedCount(cheapQuestion, null)).toBe(3);
  });

  it('lets a follow-up tighten the count', () => {
    expect(resolveRecommendedCount(cheapQuestion, underOneHundred)).toBe(1);
  });

  it('never lets a follow-up widen it', () => {
    const loose: FollowUpChip = { ...underOneHundred, recommendedCount: 10 };
    expect(resolveRecommendedCount(cheapQuestion, loose)).toBe(3);
  });

  it('inherits the question count when the follow-up sets none', () => {
    const silent: FollowUpChip = { ...underOneHundred, recommendedCount: undefined };
    expect(resolveRecommendedCount(cheapQuestion, silent)).toBe(3);
  });
});

/**
 * Nothing renders these today — the card shows a badge instead. The copy and the
 * helper are kept ready for a future treatment, so they stay covered: this suite
 * is what stops the unrendered copy from rotting. See DECISION_REASONS.md.
 */
describe('recommendationReason', () => {
  it('is rank-aware', () => {
    expect(recommendationReason(listing('a'), 0, cheapQuestion, 3)).toBe('Top pick');
    expect(recommendationReason(listing('a'), 2, cheapQuestion, 3)).toBe('Also good');
  });

  it('says nothing about the follow-up — the chips above already do', () => {
    const cheap = listing('a', { price: 9_000 });
    const narrowed = narrowListings([cheap], decisionPredicates(cheapQuestion, underOneHundred));
    expect(narrowed).toHaveLength(1);
    expect(recommendationReason(narrowed[0]!, 0, cheapQuestion, 3)).toBe('Top pick');
  });

  it('every shipped question can produce a line for any rank', () => {
    for (const question of DECISION_QUESTIONS) {
      for (const rank of [0, 1]) {
        const line = recommendationReason(listing('a'), rank, question, 3);
        expect(line.length).toBeGreaterThan(0);
        expect(line).not.toContain('undefined');
      }
    }
  });
});

describe('premium-perks question', () => {
  const question = DECISION_QUESTION_BY_ID['premium-perks']!;

  it('ignores perks that say nothing about where you sit', () => {
    expect(question.filter!(listing('a', { perks: ['super_seller'] }))).toBe(false);
    expect(question.filter!(listing('b', { perks: ['ada_accessible'] }))).toBe(false);
    expect(question.filter!(listing('c', { perks: ['aisle'] }))).toBe(true);
  });

  it('ranks by location perks only', () => {
    const seller = listing('seller', { perks: ['aisle', 'super_seller'], dealScore: 5 });
    const located = listing('located', { perks: ['aisle', 'vip'], dealScore: 5 });

    expect(question.rank!(located)).toBeGreaterThan(question.rank!(seller));
  });
});
