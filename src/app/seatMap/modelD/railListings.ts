import type { Listing, SelectionState, SortBy } from '../model/types';

/**
 * What the card rail shows, given the current map selection.
 *
 * `ListingsPanel` does this internally for the vertical list. The rail is a
 * sibling of that list, not a child of it, so it needs the same rule — and the
 * two must agree, or collapsing the drawer would silently change which listings
 * the buyer is looking at.
 *
 * **Mirrors `ListingsPanel`'s `filteredListings` and `sortedListings`.** If the
 * panel's rule changes, this changes with it. There is no model-B rank index
 * here: model D has no decision tree.
 */
export function railListings(
  listings: Listing[],
  selection: SelectionState,
  sortBy: SortBy,
): Listing[] {
  const filtered = !selection.sectionId
    ? listings
    : selection.rowId
      ? listings.filter((l) => l.sectionId === selection.sectionId && l.rowId === selection.rowId)
      : listings.filter((l) => l.sectionId === selection.sectionId);

  const sorted = [...filtered];
  if (sortBy === 'price') {
    sorted.sort((a, b) => a.price - b.price);
  } else {
    sorted.sort((a, b) => b.dealScore - a.dealScore);
  }
  return sorted;
}
