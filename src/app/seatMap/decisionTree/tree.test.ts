import { describe, expect, it } from 'vitest';
import { DECISION_QUESTIONS, getFollowUp } from './tree';
import { createManifestSeatMapModel } from '../mock/createManifestSeatMapModel';
import type { Listing } from '../model/types';

const model = createManifestSeatMapModel();

/**
 * A follow-up that nobody can answer is worse than no follow-up: the buyer
 * picks it and the map goes blank. The floor is deliberately well above zero,
 * and counted twice — once over the whole venue and once over what survives the
 * default two-ticket quantity filter, which is the state a buyer actually
 * lands in.
 */
const MINIMUM_MATCHES = 20;
const MINIMUM_MATCHES_FOR_A_PAIR = 10;

function surviving(question: (typeof DECISION_QUESTIONS)[number], predicate: (l: Listing) => boolean) {
  const afterQuestion = question.filter
    ? model.listings.filter(question.filter)
    : model.listings;
  return afterQuestion.filter(predicate);
}

describe('shipped decision tree', () => {
  it('gives every question at least three follow-ups to choose between', () => {
    for (const question of DECISION_QUESTIONS) {
      expect(question.followUps.length, question.id).toBeGreaterThanOrEqual(3);
    }
  });

  it('keeps follow-up ids unique within a question', () => {
    for (const question of DECISION_QUESTIONS) {
      const ids = question.followUps.map((followUp) => followUp.id);
      expect(new Set(ids).size, question.id).toBe(ids.length);
    }
  });

  it('resolves every shipped follow-up by id', () => {
    for (const question of DECISION_QUESTIONS) {
      for (const followUp of question.followUps) {
        expect(getFollowUp(question.id, followUp.id)).toBe(followUp);
      }
    }
  });

  it('narrows rather than widens — every follow-up filters or ranks', () => {
    for (const question of DECISION_QUESTIONS) {
      for (const followUp of question.followUps) {
        expect(
          Boolean(followUp.filter) || Boolean(followUp.rank),
          `${question.id}/${followUp.id}`,
        ).toBe(true);
      }
    }
  });

  it('leaves every follow-up with real inventory behind it', () => {
    for (const question of DECISION_QUESTIONS) {
      for (const followUp of question.followUps) {
        if (!followUp.filter) continue;
        const matches = surviving(question, followUp.filter);
        expect(matches.length, `${question.id}/${followUp.id}`).toBeGreaterThanOrEqual(
          MINIMUM_MATCHES,
        );
        const pairs = matches.filter((listing) => listing.quantityAvailable >= 2);
        expect(pairs.length, `${question.id}/${followUp.id} (2+ seats)`).toBeGreaterThanOrEqual(
          MINIMUM_MATCHES_FOR_A_PAIR,
        );
      }
    }
  });

  it('never badges more listings than a follow-up leaves standing', () => {
    for (const question of DECISION_QUESTIONS) {
      for (const followUp of question.followUps) {
        if (!followUp.filter || followUp.recommendedCount === undefined) continue;
        const matches = surviving(question, followUp.filter);
        expect(matches.length, `${question.id}/${followUp.id}`).toBeGreaterThanOrEqual(
          followUp.recommendedCount,
        );
      }
    }
  });
});

describe('selling-fast question', () => {
  const question = DECISION_QUESTIONS.find((q) => q.id === 'selling-fast')!;

  it('asks the buyer what is going to sell out', () => {
    expect(question.label).toBe("What's going to sell out?");
  });

  it('keys its scarcity follow-ups off the section, not just the listing', () => {
    const cheap = question.followUps.find((f) => f.id === 'cheap-going-fast')!;
    const views = question.followUps.find((f) => f.id === 'views-going-fast')!;
    for (const listing of surviving(question, cheap.filter!)) {
      expect(listing.sectionInventory).toBe('low');
    }
    for (const listing of surviving(question, views.filter!)) {
      expect(listing.sectionInventory).toBe('low');
    }
  });
});

describe('best-view question', () => {
  const question = DECISION_QUESTIONS.find((q) => q.id === 'best-view')!;

  it('ranks on the view score rather than the raw row number', () => {
    const upperFrontRow = model.listings.find(
      (l) => l.sectionId.startsWith('3') && l.rowNumber === 1 && !l.isObstructed,
    )!;
    const lowerBoxDeeper = model.listings.find(
      (l) => l.sectionId === '20' && (l.rowNumber ?? 0) > 1 && !l.isObstructed,
    )!;
    expect(question.rank(lowerBoxDeeper)).toBeGreaterThan(question.rank(upperFrontRow));
  });

  it('can exclude an obstructed view', () => {
    const noObstruction = question.followUps.find((f) => f.id === 'no-obstruction')!;
    for (const listing of surviving(question, noObstruction.filter!)) {
      expect(listing.isObstructed).toBe(false);
    }
  });
});
