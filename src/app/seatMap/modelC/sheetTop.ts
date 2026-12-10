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

/**
 * One compact rail card: a 120px seat view over an 84px info row.
 *
 * The info row's height is set by its *right* column — deal-score pill, "Fees
 * Incl." and the price, 64px of text — plus 10px of air above and below. Sized
 * to the left column instead (section + row, 51px) the price's last line is
 * clipped by the card's own `overflow-hidden`.
 */
export const RAIL_CARD_HEIGHT = 204;

/**
 * Space under the carousel.
 *
 * The cards float over the map rather than sitting in a panel, so they need
 * air beneath them — run flush to the bottom edge they read as cut off. Enough
 * air to clear the edge and no more: at 32px the rail read as parked above the
 * bottom of the screen rather than resting near it.
 */
export const RAIL_BOTTOM_GAP = 24;

/**
 * Space above the carousel.
 *
 * A horizontal scroller has to clip vertically (`overflow-y` cannot be visible
 * while `overflow-x` scrolls), so anything a card paints *outside* its box — the
 * selected card's ring and every card's drop shadow — is sliced off at the top
 * edge without this. It is padding inside the scroller, not margin, so the cards
 * still rest at the same place.
 */
export const RAIL_TOP_GAP = 10;

/**
 * Height the drawer keeps at the `cards` detent.
 *
 * Deliberately *excludes* the handle: at this detent the drawer shows no chrome
 * at all — no handle bar, no white panel — so the cards read as floating over
 * the map rather than as a list peeking out of a sheet. Dragging back up starts
 * from a vertical gesture on the carousel itself.
 */
export const RAIL_STRIP_HEIGHT = RAIL_TOP_GAP + RAIL_CARD_HEIGHT + RAIL_BOTTOM_GAP;

/**
 * An expanded card stops just short of the top of the region.
 *
 * It is a ticket-detail page, not a peek at one, so it takes nearly all of the
 * height — its content scrolls under a sticky bottom bar. But it stops short:
 * the strip of scrimmed map left above it is what makes it read as a sheet over
 * the venue rather than a panel that has replaced it, and the scrim behind it
 * has to be visible somewhere to do its job. 8% matches model B's expanded
 * detail sheet (`SHEET_SNAP.expanded`).
 */
const EXPANDED_TOP = '8%';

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
