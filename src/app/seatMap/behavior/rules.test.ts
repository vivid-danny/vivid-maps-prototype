import { describe, expect, it } from 'vitest';
import { buildRowSelection, buildSectionSelection, getToggledSelection, matchesListingFilters } from './rules';
import type { ListingFilters } from './rules';
import { EMPTY_SELECTION } from '../model/types';
import type { Listing, Perk, SelectionState } from '../model/types';

function seatSelection(
  sectionId: string,
  rowId: string,
  listingId: string,
  seatIds: string[],
): SelectionState {
  return { sectionId, rowId, listingId, seatIds };
}

describe('getToggledSelection', () => {
  describe('row clicks', () => {
    it('deselects when re-clicking the same row in the same section', () => {
      const previous = buildRowSelection('214', '5');
      expect(getToggledSelection(previous, buildRowSelection('214', '5'))).toEqual(EMPTY_SELECTION);
    });

    // rowId is per-section in the venue data (rows.geojson stores rowId: "1", "2", ...),
    // so the same row number recurs in every section. Selecting a row in a different
    // section must replace the selection, not clear it. See INTERACTION.md,
    // "Row single-select behavior".
    it('selects the new row when the same row number is clicked in a different section', () => {
      const previous = buildRowSelection('101', '5');
      const next = buildRowSelection('214', '5');
      expect(getToggledSelection(previous, next)).toEqual(next);
    });

    it('selects the new row when a different row in the same section is clicked', () => {
      const previous = buildRowSelection('214', '5');
      const next = buildRowSelection('214', '6');
      expect(getToggledSelection(previous, next)).toEqual(next);
    });

    it('selects the row when nothing was selected', () => {
      const next = buildRowSelection('214', '5');
      expect(getToggledSelection(EMPTY_SELECTION, next)).toEqual(next);
    });
  });

  describe('section clicks', () => {
    it('deselects when re-clicking an already section-level selected section', () => {
      const previous = buildSectionSelection('214');
      expect(getToggledSelection(previous, buildSectionSelection('214'))).toEqual(EMPTY_SELECTION);
    });

    it('moves up a level when the parent section is clicked while a row is selected', () => {
      const previous = buildRowSelection('214', '5');
      const next = buildSectionSelection('214');
      expect(getToggledSelection(previous, next)).toEqual(next);
    });

    it('selects the new section when a different section is clicked', () => {
      const previous = buildSectionSelection('101');
      const next = buildSectionSelection('214');
      expect(getToggledSelection(previous, next)).toEqual(next);
    });
  });

  describe('seat clicks', () => {
    it('deselects when re-clicking the same listing and seats', () => {
      const previous = seatSelection('214', '5', 'listing-1', ['214:5:s1', '214:5:s2']);
      const next = seatSelection('214', '5', 'listing-1', ['214:5:s1', '214:5:s2']);
      expect(getToggledSelection(previous, next)).toEqual(EMPTY_SELECTION);
    });

    it('selects the new listing when a different listing is clicked', () => {
      const previous = seatSelection('214', '5', 'listing-1', ['214:5:s1']);
      const next = seatSelection('214', '6', 'listing-2', ['214:6:s1']);
      expect(getToggledSelection(previous, next)).toEqual(next);
    });
  });
});

describe('matchesListingFilters', () => {
  const unconstrained: ListingFilters = {
    quantity: 1,
    perks: new Set<Perk>(),
    zones: new Set<string>(),
    maxPrice: null,
    minDealScore: 0,
  };

  const listing = (over: Partial<Listing>) =>
    ({ sectionId: '1', perks: [], quantityAvailable: 4, price: 4200, dealScore: 7.5, ...over }) as Listing;

  it('treats empty sets as no constraint', () => {
    expect(matchesListingFilters(listing({}), unconstrained)).toBe(true);
  });

  it('requires every selected perk', () => {
    const filters = { ...unconstrained, perks: new Set<Perk>(['aisle', 'vip']) };

    expect(matchesListingFilters(listing({ perks: ['aisle', 'vip'] }), filters)).toBe(true);
    expect(matchesListingFilters(listing({ perks: ['aisle'] }), filters)).toBe(false);
  });

  it('accepts any selected zone', () => {
    const filters = { ...unconstrained, zones: new Set(['lower-box', 'club-reserved']) };

    expect(matchesListingFilters(listing({ sectionId: '204' }), filters)).toBe(true);
    expect(matchesListingFilters(listing({ sectionId: '306' }), filters)).toBe(false);
  });

  it('excludes a listing whose section has no zone when zones are selected', () => {
    const filters = { ...unconstrained, zones: new Set(['lower-box']) };

    expect(matchesListingFilters(listing({ sectionId: '996' }), filters)).toBe(false);
  });

  it('keeps a listing whose section has no zone when no zone is selected', () => {
    expect(matchesListingFilters(listing({ sectionId: '996' }), unconstrained)).toBe(true);
  });

  it('composes with quantity', () => {
    expect(matchesListingFilters(listing({ quantityAvailable: 2 }), { ...unconstrained, quantity: 4 })).toBe(false);
  });

  /** "Under $100" means under — a $100.00 ticket is not under $100. */
  it('keeps only listings strictly under the price band', () => {
    const filters = { ...unconstrained, maxPrice: 10_000 };

    expect(matchesListingFilters(listing({ price: 9_999 }), filters)).toBe(true);
    expect(matchesListingFilters(listing({ price: 10_000 }), filters)).toBe(false);
  });

  it('keeps listings at or above the deal score floor', () => {
    const filters = { ...unconstrained, minDealScore: 7 };

    expect(matchesListingFilters(listing({ dealScore: 7 }), filters)).toBe(true);
    expect(matchesListingFilters(listing({ dealScore: 6.9 }), filters)).toBe(false);
  });

  it('treats a null band and a zero floor as no constraint', () => {
    expect(matchesListingFilters(listing({ price: 120_000, dealScore: 0 }), unconstrained)).toBe(true);
  });
});
