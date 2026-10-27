import { describe, expect, it } from 'vitest';
import type { Listing } from '../model/types';
import {
  MAX_COMPARISON,
  reconcileComparison,
  removeFromComparison,
  resolveComparedListings,
  toggleComparison,
} from './comparison';

function createListing(listingId: string): Listing {
  return {
    listingId,
    sectionId: '214',
    sectionLabel: '214',
    rowId: null,
    rowNumber: null,
    seatIds: [],
    price: 10000,
    seatViewUrl: 'seat-view.png',
    perks: [],
    dealScore: 5.5,
    quantityAvailable: 2,
    feePerTicket: 1000,
    delivery: {
      method: 'mobile_transfer',
      label: 'Mobile Transfer',
      description: 'Transferred to your phone',
    },
  };
}

describe('toggleComparison', () => {
  it('adds a listing that is not yet compared', () => {
    expect(toggleComparison([], 'a')).toEqual(['a']);
  });

  it('removes a listing that is already compared', () => {
    expect(toggleComparison(['a', 'b'], 'a')).toEqual(['b']);
  });

  it('preserves insertion order when adding', () => {
    const ids = ['c', 'a', 'b'].reduce(toggleComparison, [] as string[]);
    expect(ids).toEqual(['c', 'a', 'b']);
  });

  it(`refuses to add past ${MAX_COMPARISON} listings`, () => {
    const full = ['a', 'b', 'c'];
    expect(toggleComparison(full, 'd')).toBe(full);
  });

  it('still allows removal when at capacity', () => {
    expect(toggleComparison(['a', 'b', 'c'], 'b')).toEqual(['a', 'c']);
  });
});

describe('removeFromComparison', () => {
  it('removes the listing', () => {
    expect(removeFromComparison(['a', 'b'], 'b')).toEqual(['a']);
  });

  it('returns the same reference when the id is absent', () => {
    const ids = ['a'];
    expect(removeFromComparison(ids, 'z')).toBe(ids);
  });
});

describe('reconcileComparison', () => {
  it('drops ids that are no longer in the listing set', () => {
    const listings = [createListing('a'), createListing('c')];
    expect(reconcileComparison(['a', 'b', 'c'], listings)).toEqual(['a', 'c']);
  });

  it('returns the same reference when every id is still present', () => {
    const ids = ['a', 'b'];
    const listings = [createListing('a'), createListing('b')];
    expect(reconcileComparison(ids, listings)).toBe(ids);
  });

  it('returns the same reference for an empty comparison', () => {
    const ids: string[] = [];
    expect(reconcileComparison(ids, [createListing('a')])).toBe(ids);
  });
});

describe('resolveComparedListings', () => {
  it('resolves ids to listings in the order they were added', () => {
    const listings = [createListing('a'), createListing('b'), createListing('c')];
    const resolved = resolveComparedListings(['c', 'a'], listings);
    expect(resolved.map((l) => l.listingId)).toEqual(['c', 'a']);
  });

  it('skips ids with no matching listing', () => {
    const resolved = resolveComparedListings(['a', 'missing'], [createListing('a')]);
    expect(resolved.map((l) => l.listingId)).toEqual(['a']);
  });
});
