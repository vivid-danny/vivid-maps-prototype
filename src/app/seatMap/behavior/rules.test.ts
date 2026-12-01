import { describe, expect, it } from 'vitest';
import { buildRowSelection, buildSectionSelection, getToggledSelection } from './rules';
import { EMPTY_SELECTION } from '../model/types';
import type { SelectionState } from '../model/types';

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
