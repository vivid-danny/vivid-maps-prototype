import { describe, expect, it } from 'vitest';
import type { Listing, SelectionState } from '../model/types';
import { railListings } from './railListings';

function createListing(overrides: Partial<Listing> = {}): Listing {
  return {
    listingId: overrides.listingId ?? 'listing-1',
    sectionId: overrides.sectionId ?? '214',
    sectionLabel: overrides.sectionLabel ?? '214',
    rowId: overrides.rowId ?? null,
    rowNumber: overrides.rowNumber ?? null,
    seatIds: overrides.seatIds ?? [],
    price: overrides.price ?? 10000,
    seatViewUrl: overrides.seatViewUrl ?? 'seat-view.png',
    perks: overrides.perks ?? [],
    dealScore: overrides.dealScore ?? 5.5,
    viewScore: overrides.viewScore ?? 5,
    isObstructed: overrides.isObstructed ?? false,
    sectionInventory: overrides.sectionInventory ?? 'medium',
    quantityAvailable: overrides.quantityAvailable ?? 2,
    feePerTicket: overrides.feePerTicket ?? 1000,
    delivery: overrides.delivery ?? {
      method: 'mobile_transfer',
      label: 'Mobile Transfer',
      description: 'Transferred to your phone',
    },
  };
}

const NONE: SelectionState = { sectionId: null, rowId: null, listingId: null, seatIds: [] };

const LISTINGS = [
  createListing({ listingId: 'a', sectionId: '214', rowId: 'R1', price: 3000, dealScore: 6 }),
  createListing({ listingId: 'b', sectionId: '214', rowId: 'R2', price: 1000, dealScore: 9 }),
  createListing({ listingId: 'c', sectionId: '330', rowId: 'R1', price: 2000, dealScore: 7 }),
];

describe('railListings', () => {
  it('shows everything when nothing is selected', () => {
    expect(railListings(LISTINGS, NONE, 'price').map((l) => l.listingId)).toEqual(['b', 'c', 'a']);
  });

  it('narrows to the selected section', () => {
    const selection = { ...NONE, sectionId: '214' };
    expect(railListings(LISTINGS, selection, 'price').map((l) => l.listingId)).toEqual(['b', 'a']);
  });

  it('narrows to the selected row', () => {
    const selection = { ...NONE, sectionId: '214', rowId: 'R2' };
    expect(railListings(LISTINGS, selection, 'price').map((l) => l.listingId)).toEqual(['b']);
  });

  it('sorts by deal score, highest first, when asked', () => {
    expect(railListings(LISTINGS, NONE, 'dealScore').map((l) => l.listingId)).toEqual(['b', 'c', 'a']);
  });

  it('returns an empty list when the selection matches nothing', () => {
    expect(railListings(LISTINGS, { ...NONE, sectionId: '999' }, 'price')).toEqual([]);
  });
});
