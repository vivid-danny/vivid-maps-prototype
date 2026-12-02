import { describe, expect, it } from 'vitest';
import venueSeatCounts from './venueSeatCounts.json';
import { createManifestSeatMapModel } from './createManifestSeatMapModel';
import { isAisleListing } from '../model/perks';
import { buildRowFeatureId } from '../model/ids';
import { ZONES, getZone } from '../model/zones';
import { computeViewScore } from '../model/viewScore';
import { sectionInventoryTiers } from '../model/inventory';
import { getZoneColor } from '../config/themes';
import type { Perk } from '../model/types';

const PINNED_FIRST_LISTING = { id: 'listing-362-12-4', price: 7646, dealScore: 4.1 };

function sortRowIds(rowSeatCounts: Record<string, number>): string[] {
  return Object.keys(rowSeatCounts).sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
}

describe('createManifestSeatMapModel aisle perks', () => {
  it('derives aisle perks from row-edge seats', () => {
    const model = createManifestSeatMapModel();
    const rowSeatCounts = venueSeatCounts as Record<string, Record<string, number>>;

    const listingsWithAisle = model.listings.filter((listing) => listing.perks.includes('aisle'));
    const listingsWithoutAisle = model.listings.filter((listing) => !listing.perks.includes('aisle'));

    expect(listingsWithAisle.length).toBeGreaterThan(0);
    expect(listingsWithoutAisle.length).toBeGreaterThan(0);

    for (const listing of model.listings) {
      const expected = isAisleListing({
        seatIds: listing.seatIds,
        rowSeatCount: listing.rowId ? (rowSeatCounts[listing.sectionId]?.[listing.rowId] ?? 0) : 0,
      });
      expect(listing.perks.includes('aisle')).toBe(expected);
    }
  });
});

describe('createManifestSeatMapModel mixed row scenarios', () => {
  it('includes deterministic mapped, row-unmapped, and section-unmapped scenarios', () => {
    const model = createManifestSeatMapModel();
    const rowSeatCounts = venueSeatCounts as Record<string, Record<string, number>>;
    const scenarioSections = [
      { sectionId: '214', mixedRowId: '5' },
      { sectionId: '316', mixedRowId: '12' },
      { sectionId: '24', mixedRowId: '13' },
    ] as const;

    const rowsWithListings = new Set(
      model.listings
        .filter((listing) => listing.rowId !== null)
        .map((listing) => buildRowFeatureId(listing.sectionId, listing.rowId!)),
    );

    for (const { sectionId, mixedRowId } of scenarioSections) {
      const rowIds = sortRowIds(rowSeatCounts[sectionId]!);
      const backRowId = rowIds[rowIds.length - 1]!;
      const mappedFullRowId = rowIds.find((rowId) => rowId !== mixedRowId && rowId !== backRowId)!;
      const mixedMappedRowId = rowIds.find((rowId) => rowId !== mixedRowId && rowId !== mappedFullRowId && rowId !== backRowId)!;
      const multiMappedRowId = rowIds.find((rowId) => rowId !== mixedRowId && rowId !== mappedFullRowId && rowId !== mixedMappedRowId && rowId !== backRowId)!;
      const deterministicListings = model.listings.filter((listing) =>
        listing.sectionId === sectionId
        && (
          listing.listingId.includes('-row-unmapped-')
          || listing.listingId.includes('-mapped-full-row')
          || listing.listingId.includes('-mapped-priority-demo')
          || listing.listingId.includes('-unmapped-full-row')
          || listing.listingId.includes('-section-unmapped-')
          || listing.listingId.includes('-multi-mapped-')
        ),
      );
      const mappedFullRow = model.listings.find((listing) => listing.listingId === `listing-${sectionId}-${mappedFullRowId}-mapped-full-row`);
      const mappedPriorityRow = model.listings.find((listing) => listing.listingId === `listing-${sectionId}-${mixedMappedRowId}-mapped-priority-demo`);
      const mappedPriorityOverflow = model.listings.find((listing) => listing.listingId === `listing-${sectionId}-${mixedMappedRowId}-mapped-row-unmapped-1`);
      const unmappedFullRow = model.listings.find((listing) => listing.listingId === `listing-${sectionId}-${backRowId}-unmapped-full-row`);
      const rowUnmapped1 = model.listings.find((listing) => listing.listingId === `listing-${sectionId}-${mixedRowId}-row-unmapped-1`);
      const sectionUnmapped1 = model.listings.find((listing) => listing.listingId === `listing-${sectionId}-section-unmapped-1`);
      const sectionUnmapped2 = model.listings.find((listing) => listing.listingId === `listing-${sectionId}-section-unmapped-2`);

      expect(deterministicListings).toHaveLength(9);

      expect(rowUnmapped1?.seatIds).toEqual([]);
      expect(rowUnmapped1?.rowId).toBe(mixedRowId);
      expect(rowUnmapped1?.isUnmapped).toBe(true);
      expect(rowUnmapped1?.quantityAvailable).toBe(2);

      expect(sectionUnmapped1?.seatIds).toEqual([]);
      expect(sectionUnmapped1?.rowId).toBe(backRowId);
      expect(sectionUnmapped1?.rowNumber).toBe(rowIds.length);
      expect(sectionUnmapped1?.isUnmapped).toBe(true);
      expect(sectionUnmapped1?.isSectionUnmapped).toBe(true);
      expect(sectionUnmapped2?.seatIds).toEqual([]);
      expect(sectionUnmapped2?.rowId).toBe(backRowId);
      expect(sectionUnmapped2?.rowNumber).toBe(rowIds.length);
      expect(sectionUnmapped2?.isUnmapped).toBe(true);
      expect(sectionUnmapped2?.isSectionUnmapped).toBe(true);

      expect(unmappedFullRow?.seatIds).toEqual([]);
      expect(unmappedFullRow?.rowId).toBe(backRowId);
      expect(unmappedFullRow?.isUnmapped).toBe(true);
      expect(unmappedFullRow?.quantityAvailable).toBe(rowSeatCounts[sectionId]?.[backRowId]);

      expect(mappedFullRow?.rowId).toBe(mappedFullRowId);
      expect(mappedFullRow?.rowNumber).not.toBeNull();
      expect(mappedFullRow?.isUnmapped).toBeUndefined();
      expect(mappedFullRow?.seatIds).toEqual(
        Array.from(
          { length: rowSeatCounts[sectionId]?.[mappedFullRowId] ?? 0 },
          (_, seatIndex) => `${sectionId}:${mappedFullRowId}:s${seatIndex + 1}`,
        ),
      );

      expect(mappedPriorityRow?.rowId).toBe(mixedMappedRowId);
      expect(mappedPriorityRow?.rowNumber).not.toBeNull();
      expect(mappedPriorityRow?.isUnmapped).toBeUndefined();
      expect(mappedPriorityRow?.seatIds).toEqual(
        Array.from(
          { length: Math.min(2, rowSeatCounts[sectionId]?.[mixedMappedRowId] ?? 0) },
          (_, seatIndex) => `${sectionId}:${mixedMappedRowId}:s${seatIndex + 1}`,
        ),
      );

      expect(mappedPriorityOverflow?.seatIds).toEqual([]);
      expect(mappedPriorityOverflow?.rowId).toBe(mixedMappedRowId);
      expect(mappedPriorityOverflow?.rowNumber).toBe(mappedPriorityRow?.rowNumber);
      expect(mappedPriorityOverflow?.isUnmapped).toBe(true);
      expect(mappedPriorityOverflow?.quantityAvailable).toBe(2);

      const multiMapped2 = model.listings.find((listing) => listing.listingId === `listing-${sectionId}-${multiMappedRowId}-multi-mapped-2`);
      const multiMapped4 = model.listings.find((listing) => listing.listingId === `listing-${sectionId}-${multiMappedRowId}-multi-mapped-4`);

      expect(multiMapped2?.rowId).toBe(multiMappedRowId);
      expect(multiMapped2?.rowNumber).not.toBeNull();
      expect(multiMapped2?.isUnmapped).toBeUndefined();
      expect(multiMapped2?.quantityAvailable).toBe(2);
      expect(multiMapped2?.seatIds).toEqual([1, 2].map((n) => `${sectionId}:${multiMappedRowId}:s${n}`));

      expect(multiMapped4?.rowId).toBe(multiMappedRowId);
      expect(multiMapped4?.rowNumber).toBe(multiMapped2?.rowNumber);
      expect(multiMapped4?.isUnmapped).toBeUndefined();
      expect(multiMapped4?.quantityAvailable).toBe(4);
      expect(multiMapped4?.seatIds).toEqual([3, 4, 5, 6].map((n) => `${sectionId}:${multiMappedRowId}:s${n}`));

      expect(rowsWithListings.has(buildRowFeatureId(sectionId, mixedRowId))).toBe(true);
      expect(rowsWithListings.has(buildRowFeatureId(sectionId, mappedFullRowId))).toBe(true);
      expect(rowsWithListings.has(buildRowFeatureId(sectionId, mixedMappedRowId))).toBe(true);
      expect(rowsWithListings.has(buildRowFeatureId(sectionId, multiMappedRowId))).toBe(true);
      expect(rowsWithListings.has(buildRowFeatureId(sectionId, backRowId))).toBe(true);
      const pinListings = model.pinsBySection.get(sectionId) ?? [];
      expect(pinListings.some((pin) => pin.listing.rowId === null)).toBe(false);
    }
  });
});

describe('createManifestSeatMapModel listing quantity mix', () => {
  it('skews mapped listings toward larger ticket quantities over singles', () => {
    const model = createManifestSeatMapModel();
    const mappedListings = model.listings.filter((listing) => listing.seatIds.length > 0);
    const singleTicketListings = mappedListings.filter((listing) => listing.quantityAvailable === 1);
    const largerGroupListings = mappedListings.filter((listing) => listing.quantityAvailable >= 4);

    expect(largerGroupListings.length).toBeGreaterThan(singleTicketListings.length);
  });
});

describe('createManifestSeatMapModel zones', () => {
  it('assigns zone ids to sections', () => {
    const model = createManifestSeatMapModel();
    const zoneBySectionId = new Map(model.sections.map((section) => [section.sectionId, section.zone]));

    expect(zoneBySectionId.get('1')).toBe('lower-box');
    expect(zoneBySectionId.get('204')).toBe('club-reserved');
    expect(zoneBySectionId.get('306')).toBe('upper-out-infield');
    expect(zoneBySectionId.get('996')).toBeUndefined();
  });

  it('paints every zone id with its table color', () => {
    for (const zone of ZONES) {
      expect(getZoneColor(zone.id)).toBe(zone.color);
    }
  });
});

describe('createManifestSeatMapModel perks', () => {
  const model = createManifestSeatMapModel();

  it.each<Perk>([
    'aisle',
    'front_of_section',
    'ada_accessible',
    'food_and_drink',
    'super_seller',
    'vip',
  ])('puts %s on at least one listing', (perk) => {
    expect(model.listings.some((listing) => listing.perks.includes(perk))).toBe(true);
  });

  it('leaves every zone with listings behind it', () => {
    for (const zone of ZONES) {
      expect(model.listings.some((listing) => getZone(listing.sectionId)?.id === zone.id)).toBe(true);
    }
  });

  /**
   * Perks draw from the same seeded rng as price and dealScore. A new draw
   * inserted anywhere but after the last existing one shifts every price in
   * the venue, which no other test would notice.
   */
  it('keeps the rng draw order stable', () => {
    const first = model.listings[0]!;

    expect({ id: first.listingId, price: first.price, dealScore: first.dealScore }).toEqual(
      PINNED_FIRST_LISTING,
    );
  });
});

describe('createManifestSeatMapModel derived listing metadata', () => {
  it('gives every listing a view score on the dealScore scale', () => {
    const model = createManifestSeatMapModel();
    for (const listing of model.listings) {
      expect(listing.viewScore).toBeGreaterThanOrEqual(0);
      expect(listing.viewScore).toBeLessThanOrEqual(10);
      expect(listing.viewScore).toBe(
        computeViewScore({
          sectionId: listing.sectionId,
          rowNumber: listing.isSectionUnmapped ? null : listing.rowNumber,
          numRows: Object.keys(
            (venueSeatCounts as Record<string, Record<string, number>>)[listing.sectionId]!,
          ).length,
          isFrontOfSection: listing.perks.includes('front_of_section'),
          isObstructed: listing.isObstructed,
        }),
      );
    }
  });

  it('obstructs a minority of listings, hashed rather than drawn', () => {
    const model = createManifestSeatMapModel();
    const obstructed = model.listings.filter((listing) => listing.isObstructed);
    expect(obstructed.length).toBeGreaterThan(0);
    expect(obstructed.length).toBeLessThan(model.listings.length * 0.2);
    // Re-running the generator has to reproduce exactly the same set.
    const again = new Set(
      createManifestSeatMapModel()
        .listings.filter((listing) => listing.isObstructed)
        .map((listing) => listing.listingId),
    );
    expect(again).toEqual(new Set(obstructed.map((listing) => listing.listingId)));
  });

  it('stamps one section-inventory band across each section', () => {
    const model = createManifestSeatMapModel();
    const expected = sectionInventoryTiers(model.listingsBySection);
    for (const [sectionId, listings] of model.listingsBySection) {
      for (const listing of listings) {
        expect(listing.sectionInventory).toBe(expected.get(sectionId));
      }
    }
    const bands = new Set(model.listings.map((listing) => listing.sectionInventory));
    expect(bands).toEqual(new Set(['low', 'medium', 'high']));
  });
});
