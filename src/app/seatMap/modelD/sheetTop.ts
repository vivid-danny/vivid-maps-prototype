import type { Detent } from './detents';

/**
 * The drag handle's height: `py-3.5` around a 6px bar.
 *
 * At `full` and `default` the handle is the *only* place a drag can start — a
 * vertical gesture anywhere else scrolls the list — so it has to be big enough
 * to hit with a thumb without aiming. The `cards` detent shows no handle at all
 * (see `RAIL_STRIP_HEIGHT`).
 */
export const HANDLE_HEIGHT = 34;

/** One compact rail card: a 120px seat view over a ~68px info row. */
export const RAIL_CARD_HEIGHT = 188;

/**
 * Space under the carousel.
 *
 * The cards float over the map rather than sitting in a panel, so they need
 * air beneath them — run flush to the bottom edge they read as cut off.
 */
export const RAIL_BOTTOM_GAP = 32;

/**
 * Height the drawer keeps at the `cards` detent.
 *
 * Deliberately *excludes* the handle: at this detent the drawer shows no chrome
 * at all — no handle bar, no white panel — so the cards read as floating over
 * the map rather than as a list peeking out of a sheet. Dragging back up starts
 * from a vertical gesture on the carousel itself.
 */
export const RAIL_STRIP_HEIGHT = RAIL_CARD_HEIGHT + RAIL_BOTTOM_GAP;

/**
 * An expanded card takes the whole region.
 *
 * It is a ticket-detail page, not a peek at one: its content scrolls under a
 * sticky bottom bar, which needs the height. Leaving a strip of map above it
 * also left the card looking like a sheet that had not finished opening.
 */
const EXPANDED_TOP = '0px';

/**
 * Where the top of the drawer sits, as a CSS length.
 *
 * Expansion is the reason this takes more than a detent: an expanded card grows
 * *upward out of* the rail, so the sheet has to open past the rail strip. Left
 * at the strip height, `ExpandingCard` renders into a sliver and the buyer sees
 * the top of a seat-view photo with no header row, no detail and no Checkout.
 */
export function sheetTop(detent: Detent, mapHeight: string, isExpanded: boolean): string {
  if (detent === 'full') return '0px';
  if (detent === 'default') return mapHeight;
  return isExpanded ? EXPANDED_TOP : `calc(100% - ${RAIL_STRIP_HEIGHT}px)`;
}
