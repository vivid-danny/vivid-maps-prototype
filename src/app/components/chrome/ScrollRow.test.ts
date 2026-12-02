import { describe, expect, it } from 'vitest';
import { resolveScrollAffordance } from './ScrollRow';

describe('resolveScrollAffordance', () => {
  it('offers neither arrow when everything fits', () => {
    expect(resolveScrollAffordance({ scrollLeft: 0, scrollWidth: 320, clientWidth: 320 })).toEqual({
      canScrollLeft: false,
      canScrollRight: false,
    });
  });

  it('offers only the right arrow at the start of an overflowing row', () => {
    expect(resolveScrollAffordance({ scrollLeft: 0, scrollWidth: 600, clientWidth: 320 })).toEqual({
      canScrollLeft: false,
      canScrollRight: true,
    });
  });

  it('offers both arrows mid-scroll', () => {
    expect(resolveScrollAffordance({ scrollLeft: 100, scrollWidth: 600, clientWidth: 320 })).toEqual({
      canScrollLeft: true,
      canScrollRight: true,
    });
  });

  it('offers only the left arrow at the end', () => {
    expect(resolveScrollAffordance({ scrollLeft: 280, scrollWidth: 600, clientWidth: 320 })).toEqual({
      canScrollLeft: true,
      canScrollRight: false,
    });
  });

  /**
   * Sub-pixel layout leaves scrollLeft a fraction short of the true end, and a
   * fractional scrollWidth can exceed clientWidth on a row that visibly fits.
   * Both would otherwise strand an arrow the buyer can't use.
   */
  it('ignores sub-pixel remainders at both ends', () => {
    expect(
      resolveScrollAffordance({ scrollLeft: 279.6, scrollWidth: 600, clientWidth: 320.5 }),
    ).toEqual({ canScrollLeft: true, canScrollRight: false });
    expect(
      resolveScrollAffordance({ scrollLeft: 0, scrollWidth: 320.4, clientWidth: 320 }),
    ).toEqual({ canScrollLeft: false, canScrollRight: false });
  });
});
