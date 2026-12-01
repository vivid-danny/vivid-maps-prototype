import { buildListingSelection, buildRowSelection, buildSectionSelection } from '../behavior/rules';
import type { DisplayMode, Listing, SelectionState } from '../model/types';

/** Everything needed to render one pin marker and resolve what clicking it selects. */
export interface PinRenderData {
  listingId: string;
  lngLat: [number, number];
  sectionId: string;
  listing: Listing;
  isHovered: boolean;
  isSelected: boolean;
  isCompared: boolean;
}

export function getVisualSeatIds(listing: Listing, visualSeatIdsByListingId: Map<string, string[]>): string[] {
  return visualSeatIdsByListingId.get(listing.listingId) ?? listing.seatIds;
}

export function getVisualRowId(listing: Listing, visualRowIdByListingId: Map<string, string | null>): string | null {
  return visualRowIdByListingId.get(listing.listingId) ?? listing.rowId;
}

export function buildPinSelection(
  pin: PinRenderData,
  mode: DisplayMode,
  visualSeatIdsByListingId: Map<string, string[]>,
  visualRowIdByListingId: Map<string, string | null>,
): SelectionState {
  const rowId = getVisualRowId(pin.listing, visualRowIdByListingId);
  const seatIds = getVisualSeatIds(pin.listing, visualSeatIdsByListingId);
  switch (mode) {
    case 'sections':
      return buildSectionSelection(pin.sectionId);
    case 'rows':
      return rowId
        ? buildRowSelection(pin.sectionId, rowId)
        : buildSectionSelection(pin.sectionId);
    case 'seats':
      return buildListingSelection(
        pin.sectionId, pin.listing.listingId, seatIds, rowId,
      );
  }
}

/** Minimal shape of the DOM click event the marker handler needs. */
interface StoppableEvent {
  stopPropagation(): void;
}

interface PinClickDeps {
  getPin: () => PinRenderData | undefined;
  getDisplayMode: () => DisplayMode;
  getOnSelect: () => (selection: SelectionState) => void;
  getVisualSeatIdsByListingId: () => Map<string, string[]>;
  getVisualRowIdByListingId: () => Map<string, string | null>;
}

/**
 * Builds a marker click handler that resolves its selection at click time.
 *
 * Marker click listeners outlive the render that created them — markers are reused across
 * renders and the hover pin's marker is created once and reused for every subsequent hover.
 * A handler that closed over its pin, display mode or `onSelect` would keep selecting the
 * first pin it was ever created for, so every dependency is read through a getter instead.
 *
 * Also stops propagation: markers live in MapLibre's canvas container, so without this the
 * click would bubble to the map and the layer click handlers would fire for whatever section,
 * row or seat happens to sit under the pin.
 */
export function createPinClickHandler(deps: PinClickDeps): (e: StoppableEvent) => void {
  return (e: StoppableEvent) => {
    e.stopPropagation();
    const pin = deps.getPin();
    if (!pin) return;
    deps.getOnSelect()(buildPinSelection(
      pin,
      deps.getDisplayMode(),
      deps.getVisualSeatIdsByListingId(),
      deps.getVisualRowIdByListingId(),
    ));
  };
}
