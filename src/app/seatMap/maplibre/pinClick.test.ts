import { describe, expect, it, vi } from 'vitest';
import { buildPinSelection, createPinClickHandler } from './pinClick';
import type { PinRenderData } from './pinClick';
import type { DisplayMode, Listing, SelectionState } from '../model/types';

function createListing(overrides: Partial<Listing> = {}): Listing {
  return {
    listingId: 'listing-1',
    sectionId: '214',
    sectionLabel: '214',
    rowId: '5',
    rowNumber: 5,
    seatIds: ['214:5:s1'],
    price: 10000,
    seatViewUrl: 'seat-view.png',
    perks: [],
    dealScore: 5.5,
    viewScore: 5,
    isObstructed: false,
    sectionInventory: 'medium',
    quantityAvailable: 2,
    feePerTicket: 1000,
    delivery: {
      method: 'mobile_transfer',
      label: 'Mobile Transfer',
      description: 'Transferred to your phone',
    },
    ...overrides,
  };
}

function createPin(overrides: Partial<PinRenderData> = {}): PinRenderData {
  const listing = overrides.listing ?? createListing();
  return {
    listingId: listing.listingId,
    lngLat: [0, 0],
    sectionId: listing.sectionId,
    listing,
    isHovered: false,
    isSelected: false,
    isCompared: false,
    ...overrides,
  };
}

describe('buildPinSelection', () => {
  const noVisualSeats = new Map<string, string[]>();
  const noVisualRows = new Map<string, string | null>();

  it('selects the section in sections mode', () => {
    const pin = createPin();
    expect(buildPinSelection(pin, 'sections', noVisualSeats, noVisualRows)).toEqual({
      sectionId: '214', rowId: null, listingId: null, seatIds: [],
    });
  });

  it('selects the row in rows mode', () => {
    const pin = createPin();
    expect(buildPinSelection(pin, 'rows', noVisualSeats, noVisualRows)).toEqual({
      sectionId: '214', rowId: '5', listingId: null, seatIds: [],
    });
  });

  it('falls back to the section in rows mode when the listing has no row', () => {
    const pin = createPin({ listing: createListing({ rowId: null }) });
    expect(buildPinSelection(pin, 'rows', noVisualSeats, noVisualRows)).toEqual({
      sectionId: '214', rowId: null, listingId: null, seatIds: [],
    });
  });

  it('selects the listing in seats mode', () => {
    const pin = createPin();
    expect(buildPinSelection(pin, 'seats', noVisualSeats, noVisualRows)).toEqual({
      sectionId: '214', rowId: '5', listingId: 'listing-1', seatIds: ['214:5:s1'],
    });
  });

  it('prefers visual row and seat assignments over the listing values', () => {
    const pin = createPin();
    const visualSeats = new Map([['listing-1', ['214:9:s7']]]);
    const visualRows = new Map<string, string | null>([['listing-1', '9']]);
    expect(buildPinSelection(pin, 'seats', visualSeats, visualRows)).toEqual({
      sectionId: '214', rowId: '9', listingId: 'listing-1', seatIds: ['214:9:s7'],
    });
  });
});

describe('createPinClickHandler', () => {
  function setup() {
    // Marker click handlers outlive the render that created them — the hover-pin marker in
    // useMapPins is created once and reused for every subsequent hover. Everything the
    // handler needs must therefore be read at click time, not captured at creation.
    const state = {
      pin: createPin() as PinRenderData | undefined,
      displayMode: 'sections' as DisplayMode,
      onSelect: vi.fn<(selection: SelectionState) => void>(),
      visualSeatIds: new Map<string, string[]>(),
      visualRowIds: new Map<string, string | null>(),
    };
    const handler = createPinClickHandler({
      getPin: () => state.pin,
      getDisplayMode: () => state.displayMode,
      getOnSelect: () => state.onSelect,
      getVisualSeatIdsByListingId: () => state.visualSeatIds,
      getVisualRowIdByListingId: () => state.visualRowIds,
    });
    return { state, handler };
  }

  function click(handler: (e: { stopPropagation(): void }) => void) {
    const stopPropagation = vi.fn();
    handler({ stopPropagation });
    return stopPropagation;
  }

  it('stops propagation so the click does not reach the map layers underneath', () => {
    const { handler } = setup();
    expect(click(handler)).toHaveBeenCalledOnce();
  });

  it('reads the current pin on every click, not the one bound at creation', () => {
    const { state, handler } = setup();
    click(handler);
    expect(state.onSelect).toHaveBeenLastCalledWith(
      expect.objectContaining({ sectionId: '214' }),
    );

    state.pin = createPin({ listing: createListing({ listingId: 'listing-2', sectionId: '101', sectionLabel: '101' }) });
    click(handler);
    expect(state.onSelect).toHaveBeenLastCalledWith(
      expect.objectContaining({ sectionId: '101' }),
    );
  });

  it('reads the current display mode on every click', () => {
    const { state, handler } = setup();
    click(handler);
    expect(state.onSelect).toHaveBeenLastCalledWith(
      expect.objectContaining({ rowId: null, listingId: null }),
    );

    state.displayMode = 'seats';
    click(handler);
    expect(state.onSelect).toHaveBeenLastCalledWith(
      expect.objectContaining({ rowId: '5', listingId: 'listing-1' }),
    );
  });

  it('reads the current onSelect callback on every click', () => {
    const { state, handler } = setup();
    const replacement = vi.fn<(selection: SelectionState) => void>();
    state.onSelect = replacement;
    click(handler);
    expect(replacement).toHaveBeenCalledOnce();
  });

  it('reads the current visual seat and row assignments on every click', () => {
    const { state, handler } = setup();
    state.displayMode = 'seats';
    state.visualSeatIds = new Map([['listing-1', ['214:9:s7']]]);
    state.visualRowIds = new Map<string, string | null>([['listing-1', '9']]);
    click(handler);
    expect(state.onSelect).toHaveBeenLastCalledWith(
      expect.objectContaining({ rowId: '9', seatIds: ['214:9:s7'] }),
    );
  });

  it('does nothing but stop propagation when the pin is gone', () => {
    const { state, handler } = setup();
    state.pin = undefined;
    expect(click(handler)).toHaveBeenCalledOnce();
    expect(state.onSelect).not.toHaveBeenCalled();
  });
});
