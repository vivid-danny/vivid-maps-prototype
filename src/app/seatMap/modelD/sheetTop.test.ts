import { describe, expect, it } from 'vitest';
import {
  HANDLE_HEIGHT,
  RAIL_BOTTOM_GAP,
  RAIL_CARD_HEIGHT,
  RAIL_STRIP_HEIGHT,
  sheetTop,
} from './sheetTop';

const MAP_HEIGHT = '35dvh';

describe('sheetTop', () => {
  it('puts the sheet at the top of the viewport at the full detent', () => {
    expect(sheetTop('full', MAP_HEIGHT, false)).toBe('0px');
  });

  it('leaves the map its band at the default detent', () => {
    expect(sheetTop('default', MAP_HEIGHT, false)).toBe(MAP_HEIGHT);
  });

  it('leaves only the rail showing at the cards detent', () => {
    expect(sheetTop('cards', MAP_HEIGHT, false)).toBe('calc(100% - 220px)');
  });

  /**
   * The card detent shows no sheet chrome at all — no handle, no white panel —
   * so the strip is one compact card plus the gap that lifts it off the bottom
   * edge of the screen. Deriving it keeps the number honest if either changes.
   */
  it('sizes the rail strip from one compact card and its bottom gap', () => {
    expect(RAIL_STRIP_HEIGHT).toBe(RAIL_CARD_HEIGHT + RAIL_BOTTOM_GAP);
  });

  it('leaves the carousel real space below it, not a flush edge', () => {
    expect(RAIL_BOTTOM_GAP).toBeGreaterThanOrEqual(20);
  });

  /** The handle is the only place a drag can start, so it has to be thumb-sized. */
  it('gives the handle a thumb-sized hit area', () => {
    expect(HANDLE_HEIGHT).toBeGreaterThanOrEqual(32);
  });

  /**
   * An expanded card has to grow upward out of the rail. Without this the
   * drawer keeps the rail's 140px box and the card renders as an ~80px sliver:
   * the buyer sees the top of a seat-view photo and no header row, no detail
   * sections and no Checkout.
   */
  /**
   * An expanded card is a ticket-detail page, not a peek: it takes the full
   * height of the region so its own content can scroll under a sticky bottom
   * bar, rather than leaving a strip of map above it.
   */
  it('takes the full height of the region when a card is expanded', () => {
    expect(sheetTop('cards', MAP_HEIGHT, true)).toBe('0px');
  });

  it('ignores expansion at the detents where no card can be expanded', () => {
    expect(sheetTop('full', MAP_HEIGHT, true)).toBe('0px');
    expect(sheetTop('default', MAP_HEIGHT, true)).toBe(MAP_HEIGHT);
  });
});
