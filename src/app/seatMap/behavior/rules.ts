import { parseSeatFeatureId } from '../model/ids';
import type { HoverState, LayoutMode, Listing, SelectionState } from '../model/types';
import { EMPTY_HOVER, EMPTY_SELECTION } from '../model/types';

export function buildSectionSelection(sectionId: string): SelectionState {
  return {
    sectionId,
    rowId: null,
    listingId: null,
    seatIds: [],
  };
}

export function buildRowSelection(sectionId: string, rowId: string): SelectionState {
  return {
    sectionId,
    rowId,
    listingId: null,
    seatIds: [],
  };
}

export function buildListingSelection(sectionId: string, listingId: string, seatIds: string[], rowId?: string | null): SelectionState {
  const derivedRowId = rowId ?? (seatIds.length > 0 ? (parseSeatFeatureId(seatIds[0])?.rowId ?? null) : null);

  return {
    sectionId,
    rowId: derivedRowId,
    listingId,
    seatIds,
  };
}

export function getToggledSelection(previous: SelectionState, next: SelectionState): SelectionState {
  const isClickingSection = !!next.sectionId && !next.rowId && next.seatIds.length === 0;
  const isClickingRow = !!next.rowId && next.seatIds.length === 0;
  const isClickingSeat = next.seatIds.length > 0;

  let shouldDeselect = false;

  if (isClickingSeat) {
    shouldDeselect =
      previous.listingId === next.listingId
      && previous.seatIds.length === next.seatIds.length
      && previous.seatIds.every((id) => next.seatIds.includes(id));
  } else if (isClickingRow) {
    // rowId is only unique within a section (rows.geojson stores rowId "1", "2", ... per
    // section), so the section has to match too — otherwise clicking the same row number in
    // a different section would deselect instead of replacing the selection.
    shouldDeselect = previous.sectionId === next.sectionId && previous.rowId === next.rowId;
  } else if (isClickingSection) {
    // Only deselect if previous was also a section-level selection on the same section.
    // If previous had a row/seat selected, clicking the section is a level change (e.g.
    // clicking an unavailable row to select the parent section), not a toggle.
    shouldDeselect = previous.sectionId === next.sectionId && !previous.rowId && previous.seatIds.length === 0;
  }

  return shouldDeselect ? EMPTY_SELECTION : next;
}

export function buildSectionHover(sectionId: string): HoverState {
  return {
    listingId: null,
    sectionId,
    rowId: null,
  };
}

export function buildRowHover(sectionId: string, rowId: string): HoverState {
  return {
    listingId: null,
    sectionId,
    rowId,
  };
}

export function buildListingHover(sectionId: string, listingId: string): HoverState {
  return {
    listingId,
    sectionId,
    rowId: null,
  };
}

export function clearHover(): HoverState {
  return EMPTY_HOVER;
}

/**
 * Pole-position hover priority. The listings panel reports whichever card holds
 * the pole position as the user scrolls; on desktop a real pointer hover outranks
 * it, so a scroll never steals the highlight from the card under the cursor. On
 * mobile there is no pointer hover to protect, so the pole always wins.
 *
 * Pass `listing: null` for the clear case — that only wipes hover the pole itself
 * set, leaving a pointer hover alone.
 */
export function resolvePoleHover(
  previous: HoverState,
  listing: Listing | null,
  layoutMode: LayoutMode,
): HoverState {
  if (!listing) {
    return previous.source === 'pole' ? { ...EMPTY_HOVER } : previous;
  }

  if (layoutMode !== 'mobile' && previous.source === 'pointer') return previous;

  return {
    listingId: listing.listingId,
    sectionId: listing.sectionId,
    rowId: listing.rowId ?? null,
    source: 'pole',
  };
}
