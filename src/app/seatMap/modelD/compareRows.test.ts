import { describe, expect, it } from 'vitest';
import type { Listing } from '../model/types';
import { COMPARE_ROW_KEYS, compareRows } from './compareRows';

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
    isUnmapped: overrides.isUnmapped,
    isSectionUnmapped: overrides.isSectionUnmapped,
  };
}

describe('compareRows', () => {
  it('returns every row key, in order, for any listing', () => {
    expect(compareRows(createListing()).map((r) => r.key)).toEqual([...COMPARE_ROW_KEYS]);
  });

  it('returns the same ordered keys for a listing missing everything optional', () => {
    const bare = createListing({
      rowNumber: null, rowId: null, perks: [], sectionId: '996', sectionLabel: '996',
      quantityAvailable: 1, isSectionUnmapped: true,
    });
    expect(compareRows(bare).map((r) => r.key)).toEqual([...COMPARE_ROW_KEYS]);
  });

  it('reads an absent zone for a structural section rather than "undefined"', () => {
    const row = compareRows(createListing({ sectionId: '996' })).find((r) => r.key === 'zone');
    expect(row!.value).toEqual({ kind: 'absent' });
  });

  it('names the buyer-facing zone label', () => {
    const row = compareRows(createListing({ sectionId: '214' })).find((r) => r.key === 'zone');
    expect(row!.value).toEqual({ kind: 'text', text: 'Club Reserved' });
  });

  it('reads no perks as absent, and names them otherwise', () => {
    const none = compareRows(createListing({ perks: [] })).find((r) => r.key === 'perks');
    expect(none!.value).toEqual({ kind: 'absent' });
    const some = compareRows(createListing({ perks: ['aisle', 'vip'] })).find((r) => r.key === 'perks');
    expect(some!.value).toEqual({ kind: 'text', text: 'Aisle, VIP' });
  });

  it('formats price and fees per ticket in dollars', () => {
    const rows = compareRows(createListing({ price: 81000, feePerTicket: 8600 }));
    expect(rows.find((r) => r.key === 'price')!.value).toEqual({ kind: 'text', text: '$810' });
    expect(rows.find((r) => r.key === 'fees')!.value).toEqual({ kind: 'text', text: '$86' });
  });

  it('reads scores to one decimal', () => {
    const rows = compareRows(createListing({ dealScore: 10, viewScore: 9.4 }));
    expect(rows.find((r) => r.key === 'dealScore')!.value).toEqual({ kind: 'text', text: '10.0' });
    expect(rows.find((r) => r.key === 'viewScore')!.value).toEqual({ kind: 'text', text: '9.4' });
  });

  it('names the sightline rather than scoring it', () => {
    const clear = compareRows(createListing({ isObstructed: false })).find((r) => r.key === 'sightline');
    expect(clear!.value).toEqual({ kind: 'text', text: 'Clear' });
    const blocked = compareRows(createListing({ isObstructed: true })).find((r) => r.key === 'sightline');
    expect(blocked!.value).toEqual({ kind: 'text', text: 'Obstructed' });
  });

  it('reads "together" as a boolean, false for a single ticket', () => {
    expect(compareRows(createListing({ quantityAvailable: 1 })).find((r) => r.key === 'together')!.value)
      .toEqual({ kind: 'bool', value: false });
    expect(compareRows(createListing({ quantityAvailable: 3 })).find((r) => r.key === 'together')!.value)
      .toEqual({ kind: 'bool', value: true });
  });

  it('pluralizes the available count', () => {
    expect(compareRows(createListing({ quantityAvailable: 1 })).find((r) => r.key === 'available')!.value)
      .toEqual({ kind: 'text', text: '1 ticket' });
    expect(compareRows(createListing({ quantityAvailable: 4 })).find((r) => r.key === 'available')!.value)
      .toEqual({ kind: 'text', text: '4 tickets' });
  });

  it('names the delivery method from the listing', () => {
    expect(compareRows(createListing()).find((r) => r.key === 'delivery')!.value)
      .toEqual({ kind: 'text', text: 'Mobile Transfer' });
  });
});
