import { describe, expect, it } from 'vitest';
import {
  HANDLE_HEIGHT,
  RAIL_BOTTOM_GAP,
  RAIL_CARD_HEIGHT,
  RAIL_STRIP_HEIGHT,
  RAIL_TOP_GAP,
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
    expect(sheetTop('cards', MAP_HEIGHT, false)).toBe('calc(100% - 246px)');
  });

  /**
   * The card detent shows no sheet chrome at all — no handle, no white panel —
   * so the strip is one compact card plus the gaps that lift it off the bottom
   * edge and leave its ring and shadow room to paint. Deriving it keeps the
   * number honest if any of them changes.
   */
  it('sizes the rail strip from one compact card and its gaps', () => {
    expect(RAIL_STRIP_HEIGHT).toBe(RAIL_TOP_GAP + RAIL_CARD_HEIGHT + RAIL_BOTTOM_GAP);
  });

  /**
   * A horizontal scroller clips vertically, so without room above the cards the
   * selected card's ring and every card's shadow are sliced off at the top.
   */
  it('leaves the cards room above for a ring and a shadow', () => {
    expect(RAIL_TOP_GAP).toBeGreaterThanOrEqual(8);
  });

  it('leaves the carousel real space below it, not a flush edge', () => {
    expect(RAIL_BOTTOM_GAP).toBeGreaterThanOrEqual(20);
  });

  /** The handle is the only place a drag can start, so it has to be thumb-sized. */
  it('gives the handle a thumb-sized hit area', () => {
    expect(HANDLE_HEIGHT).toBeGreaterThanOrEqual(32);
  });

  /**
   * An expanded card is a ticket-detail page, not a peek — it takes nearly all
   * of the region so its content can scroll under a sticky bottom bar — but it
   * stops short of the top. The strip of scrimmed map above it is what makes it
   * read as a sheet over the venue, and the scrim has to show somewhere.
   */
  it('stops just short of the top of the region when a card is expanded', () => {
    expect(sheetTop('cards', MAP_HEIGHT, true)).toBe('8%');
  });

  it('ignores expansion at the detents where no card can be expanded', () => {
    expect(sheetTop('full', MAP_HEIGHT, true)).toBe('0px');
    expect(sheetTop('default', MAP_HEIGHT, true)).toBe(MAP_HEIGHT);
  });
});
