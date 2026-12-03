import type { Detent } from './detents';

/**
 * Height of the strip the rail needs at the `cards` detent: the drag handle
 * (~16px) plus the filter chip row (~44px) plus an 80px listing card and its
 * bottom padding.
 */
export const RAIL_STRIP_HEIGHT = 140;

/** How much of the map stays visible above an expanded card. */
const EXPANDED_TOP = '15dvh';

/**
 * Where the top of the drawer sits, as a CSS length.
 *
 * Expansion is the reason this takes more than a detent: an expanded card grows
 * *upward out of* the rail, so the sheet has to open past the rail strip. Left
 * at the strip height, `ExpandingCard` renders into ~80px and the buyer sees the
 * top of a seat-view photo with no header row, no detail and no Checkout.
 */
export function sheetTop(detent: Detent, mapHeight: string, isExpanded: boolean): string {
  if (detent === 'full') return '0px';
  if (detent === 'default') return mapHeight;
  return isExpanded ? EXPANDED_TOP : `calc(100% - ${RAIL_STRIP_HEIGHT}px)`;
}
