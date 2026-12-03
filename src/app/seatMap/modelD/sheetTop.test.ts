import { describe, expect, it } from 'vitest';
import { sheetTop } from './sheetTop';

const MAP_HEIGHT = '35dvh';

describe('sheetTop', () => {
  it('puts the sheet at the top of the viewport at the full detent', () => {
    expect(sheetTop('full', MAP_HEIGHT, false)).toBe('0px');
  });

  it('leaves the map its band at the default detent', () => {
    expect(sheetTop('default', MAP_HEIGHT, false)).toBe(MAP_HEIGHT);
  });

  it('leaves only the rail showing at the cards detent', () => {
    expect(sheetTop('cards', MAP_HEIGHT, false)).toBe('calc(100% - 140px)');
  });

  /**
   * An expanded card has to grow upward out of the rail. Without this the
   * drawer keeps the rail's 140px box and the card renders as an ~80px sliver:
   * the buyer sees the top of a seat-view photo and no header row, no detail
   * sections and no Checkout.
   */
  it('grows the sheet to near-full height when a card is expanded', () => {
    expect(sheetTop('cards', MAP_HEIGHT, true)).toBe('15dvh');
  });

  it('ignores expansion at the detents where no card can be expanded', () => {
    expect(sheetTop('full', MAP_HEIGHT, true)).toBe('0px');
    expect(sheetTop('default', MAP_HEIGHT, true)).toBe(MAP_HEIGHT);
  });
});
