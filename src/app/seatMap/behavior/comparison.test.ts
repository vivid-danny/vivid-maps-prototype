import { describe, expect, it } from 'vitest';
import type { Listing } from '../model/types';
import {
  getPriceStats,
  MAX_COMPARISON,
  closesComparisonWhenEmpty,
  showsCompareChip,
  showsSaveSnackbar,
  saveFeedbackForToggle,
  reconcileComparison,
  removeFromComparison,
  resolveComparedListings,
  toggleComparison,
} from './comparison';

function createListing(listingId: string, price = 10000): Listing {
  return {
    listingId,
    sectionId: '214',
    sectionLabel: '214',
    rowId: null,
    rowNumber: null,
    seatIds: [],
    price,
    seatViewUrl: 'seat-view.png',
    perks: [],
    dealScore: 5.5,
    viewScore: 5,
    isObstructed: false,
    quantityAvailable: 2,
    feePerTicket: 1000,
    delivery: {
      method: 'mobile_transfer',
      label: 'Mobile Transfer',
      description: 'Transferred to your phone',
    },
  };
}

/** A comparison holding the maximum number of listings. */
function atCapacity(): string[] {
  return Array.from({ length: MAX_COMPARISON }, (_, i) => `id-${i}`);
}

describe('toggleComparison', () => {
  it('adds a listing that is not yet compared', () => {
    expect(toggleComparison([], 'a')).toEqual(['a']);
  });

  it('removes a listing that is already compared', () => {
    expect(toggleComparison(['a', 'b'], 'a')).toEqual(['b']);
  });

  it('preserves insertion order when adding', () => {
    const ids = ['c', 'a', 'b'].reduce(toggleComparison, [] as string[]);
    expect(ids).toEqual(['c', 'a', 'b']);
  });

  it(`refuses to add past ${MAX_COMPARISON} listings`, () => {
    const full = atCapacity();
    expect(toggleComparison(full, 'overflow')).toBe(full);
  });

  it('still allows removal when at capacity', () => {
    const full = atCapacity();
    const removed = toggleComparison(full, full[1]!);
    expect(removed).toEqual(full.filter((id) => id !== full[1]));
  });
});

describe('removeFromComparison', () => {
  it('removes the listing', () => {
    expect(removeFromComparison(['a', 'b'], 'b')).toEqual(['a']);
  });

  it('returns the same reference when the id is absent', () => {
    const ids = ['a'];
    expect(removeFromComparison(ids, 'z')).toBe(ids);
  });
});

describe('reconcileComparison', () => {
  it('drops ids that are no longer in the listing set', () => {
    const listings = [createListing('a'), createListing('c')];
    expect(reconcileComparison(['a', 'b', 'c'], listings)).toEqual(['a', 'c']);
  });

  it('returns the same reference when every id is still present', () => {
    const ids = ['a', 'b'];
    const listings = [createListing('a'), createListing('b')];
    expect(reconcileComparison(ids, listings)).toBe(ids);
  });

  it('returns the same reference for an empty comparison', () => {
    const ids: string[] = [];
    expect(reconcileComparison(ids, [createListing('a')])).toBe(ids);
  });

  it('keeps a saved id that is absent from the filtered set but present in the full one', () => {
    const saved = ['keep'];
    expect(reconcileComparison(saved, [createListing('keep'), createListing('other')])).toBe(saved);
    expect(reconcileComparison(saved, [createListing('other')])).toEqual([]);
  });
});

describe('resolveComparedListings', () => {
  it('resolves ids to listings in the order they were added', () => {
    const listings = [createListing('a'), createListing('b'), createListing('c')];
    const resolved = resolveComparedListings(['c', 'a'], listings);
    expect(resolved.map((l) => l.listingId)).toEqual(['c', 'a']);
  });

  it('skips ids with no matching listing', () => {
    const resolved = resolveComparedListings(['a', 'missing'], [createListing('a')]);
    expect(resolved.map((l) => l.listingId)).toEqual(['a']);
  });
});

describe('getPriceStats', () => {
  it('returns null for an empty set', () => {
    expect(getPriceStats([])).toBeNull();
  });

  it('reports the single price as both lowest and average', () => {
    expect(getPriceStats([createListing('a', 7250)])).toEqual({ lowest: 7250, average: 7250 });
  });

  it('reports the minimum and the mean across the set', () => {
    const listings = [
      createListing('a', 12000),
      createListing('b', 2800),
      createListing('c', 5600),
    ];
    expect(getPriceStats(listings)).toEqual({ lowest: 2800, average: 6800 });
  });

  it('rounds a fractional mean to the nearest cent', () => {
    const listings = [createListing('a', 100), createListing('b', 101)];
    expect(getPriceStats(listings)?.average).toBe(101);
  });
});

describe('showsCompareChip', () => {
  it("hides model A's chip until something is in the tray", () => {
    expect(showsCompareChip('a', 0)).toBe(false);
    expect(showsCompareChip('a', 1)).toBe(true);
  });

  /** Model B's chip, like model A's, reports a saved set rather than opening one. */
  it("gates model B's chip on having something saved", () => {
    expect(showsCompareChip('b', 0)).toBe(false);
    expect(showsCompareChip('b', 1)).toBe(true);
  });

  /**
   * One of model C's three bets is that comparison is a destination you can
   * always get to, not an affordance that appears once you have picked
   * something — so the chip is there at zero, and opens an empty state.
   */
  it("always shows model C's chip — compare is a place you can always go", () => {
    expect(showsCompareChip('c', 0)).toBe(true);
    expect(showsCompareChip('c', 3)).toBe(true);
  });

  it('shows no chip under off', () => {
    expect(showsCompareChip('off', 0)).toBe(false);
    expect(showsCompareChip('off', 2)).toBe(false);
  });
});

describe('closesComparisonWhenEmpty', () => {
  /**
   * Model A's chip vanishes at zero, so an open tray with nothing in it is
   * unreachable — closing it is the only sane end state.
   */
  it('closes an emptied tray under model A', () => {
    expect(closesComparisonWhenEmpty('a')).toBe(true);
    expect(closesComparisonWhenEmpty('b')).toBe(true);
  });

  /**
   * Model C's chip is always there and opens at zero on purpose: the surface
   * carries an empty state. Auto-closing would shut it the instant it opened.
   */
  it("leaves model C's surface open when empty", () => {
    expect(closesComparisonWhenEmpty('c')).toBe(false);
  });
});

describe('showsSaveSnackbar', () => {
  /**
   * B saves from the detail and C from a bookmark on the photo; in both the
   * listing leaves the buyer's view the moment it is saved, so a toast is the
   * only confirmation available.
   */
  it('raises a save toast for models B and C', () => {
    expect(showsSaveSnackbar('b')).toBe(true);
    expect(showsSaveSnackbar('c')).toBe(true);
  });

  /**
   * Model A's tray animates the listing into a visible row, which is the
   * confirmation — a toast on top of it would say the same thing twice. `off`
   * has no comparison to confirm into.
   */
  it('stays silent for model A and off', () => {
    expect(showsSaveSnackbar('a')).toBe(false);
    expect(showsSaveSnackbar('off')).toBe(false);
  });
});

describe('saveFeedbackForToggle', () => {
  const free = { isCompared: false, isFull: false };

  it('raises a toast for an add that lands', () => {
    expect(saveFeedbackForToggle('c', free)).toBe('raise');
    expect(saveFeedbackForToggle('b', free)).toBe('raise');
  });

  /**
   * `toggleComparison` silently no-ops past MAX_COMPARISON, so a toast here would
   * say "Saved!" about a listing that was never added.
   */
  it('stays quiet for an add the full comparison will drop', () => {
    expect(saveFeedbackForToggle('c', { isCompared: false, isFull: true })).toBe('none');
  });

  /**
   * Un-saving does not raise — and in model C the same bookmark is tapped to save
   * and to un-save, so a pill still reading "Saved!" from a second ago is now
   * describing a listing that is gone. It is dismissed rather than left standing.
   */
  it('dismisses a standing toast when the toggle removes', () => {
    expect(saveFeedbackForToggle('c', { isCompared: true, isFull: false })).toBe('dismiss');
    expect(saveFeedbackForToggle('c', { isCompared: true, isFull: true })).toBe('dismiss');
  });

  it('never touches the toast under a model that has none', () => {
    expect(saveFeedbackForToggle('a', free)).toBe('none');
    expect(saveFeedbackForToggle('a', { isCompared: true, isFull: false })).toBe('none');
    expect(saveFeedbackForToggle('off', free)).toBe('none');
  });
});
