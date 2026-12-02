import { describe, expect, it } from 'vitest';
import { sectionInventoryTiers, seatsRemaining } from './inventory';
import type { Listing } from './types';

function listing(sectionId: string, quantityAvailable: number): Listing {
  return {
    listingId: `${sectionId}-${quantityAvailable}-${Math.random()}`,
    sectionId,
    sectionLabel: sectionId,
    rowId: '1',
    rowNumber: 1,
    seatIds: [],
    price: 10_000,
    seatViewUrl: '',
    perks: [],
    dealScore: 5,
    viewScore: 5,
    isObstructed: false,
    sectionInventory: 'medium',
    quantityAvailable,
    feePerTicket: 1_000,
    delivery: { method: 'mobile_transfer', label: '', description: '' },
  };
}

function sectionsOf(seatsBySection: Record<string, number[]>): Map<string, Listing[]> {
  return new Map(
    Object.entries(seatsBySection).map(([sectionId, quantities]) => [
      sectionId,
      quantities.map((quantity) => listing(sectionId, quantity)),
    ]),
  );
}

describe('seatsRemaining', () => {
  it('totals the seats across a section’s listings', () => {
    expect(seatsRemaining([listing('1', 2), listing('1', 4)])).toBe(6);
  });

  it('is zero for a section with nothing left', () => {
    expect(seatsRemaining([])).toBe(0);
  });
});

describe('sectionInventoryTiers', () => {
  it('bands the venue into its own quartiles', () => {
    const tiers = sectionInventoryTiers(
      sectionsOf({
        a: [1],
        b: [2],
        c: [10],
        d: [12],
        e: [40],
        f: [60],
      }),
    );
    expect(tiers.get('a')).toBe('low');
    expect(tiers.get('b')).toBe('low');
    expect(tiers.get('c')).toBe('medium');
    expect(tiers.get('d')).toBe('medium');
    expect(tiers.get('e')).toBe('high');
    expect(tiers.get('f')).toBe('high');
  });

  it('counts every listing in a section, not just the biggest', () => {
    const tiers = sectionInventoryTiers(
      sectionsOf({ thin: [2], spread: [2, 2, 2, 2, 2, 2], a: [3], b: [4], c: [5] }),
    );
    expect(tiers.get('thin')).toBe('low');
    expect(tiers.get('spread')).toBe('high');
  });

  it('handles a venue with one section', () => {
    const tiers = sectionInventoryTiers(sectionsOf({ only: [5] }));
    expect(tiers.get('only')).toBe('low');
  });

  it('is empty for a venue with no sections', () => {
    expect(sectionInventoryTiers(new Map()).size).toBe(0);
  });
});
