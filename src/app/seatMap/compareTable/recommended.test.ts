import { describe, expect, it } from 'vitest';
import type { Listing } from '../model/types';
import { recommendedListingId } from './recommended';

function listing(overrides: Partial<Listing> & { listingId: string }): Listing {
  return {
    sectionId: '214',
    sectionLabel: '214',
    rowId: '19',
    rowNumber: 19,
    seatIds: ['214:19:s5', '214:19:s6'],
    price: 10_000,
    seatViewUrl: '',
    perks: [],
    dealScore: 5,
    viewScore: 5,
    isObstructed: false,
    sectionInventory: 'medium',
    quantityAvailable: 2,
    feePerTicket: 1_000,
    delivery: { method: 'mobile_transfer', label: 'mobile_transfer', description: '' },
    ...overrides,
  };
}

describe('recommendedListingId', () => {
  it('returns null for an empty set', () => {
    expect(recommendedListingId([])).toBeNull();
  });

  it('returns null for a single listing', () => {
    expect(recommendedListingId([listing({ listingId: 'a' })])).toBeNull();
  });

  it('picks the highest deal score', () => {
    expect(recommendedListingId([
      listing({ listingId: 'a', dealScore: 7.3 }),
      listing({ listingId: 'b', dealScore: 9.1 }),
    ])).toBe('b');
  });

  it('breaks a tie on the lower price', () => {
    expect(recommendedListingId([
      listing({ listingId: 'a', dealScore: 8, price: 9000 }),
      listing({ listingId: 'b', dealScore: 8, price: 7000 }),
    ])).toBe('b');
  });

  it('still picks one when every score is below the pill floor', () => {
    expect(recommendedListingId([
      listing({ listingId: 'a', dealScore: 4 }),
      listing({ listingId: 'b', dealScore: 5 }),
    ])).toBe('b');
  });

  it('keeps the earlier column when deal score and price both tie', () => {
    const a = listing({ listingId: 'a', dealScore: 8, price: 7000 });
    const b = listing({ listingId: 'b', dealScore: 8, price: 7000 });
    expect(recommendedListingId([a, b])).toBe('a');
    expect(recommendedListingId([b, a])).toBe('b');
  });
});
