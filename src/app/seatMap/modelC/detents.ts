/**
 * Model C's mobile listings drawer rests at one of three detents, named for
 * what the buyer sees rather than for a height:
 *
 * - `full`    — the list covers the viewport, the map is scrolled off above.
 * - `default` — today's split: a 35dvh map with the list below it. Model C
 *               opens here, so it starts identical to model A.
 * - `cards`   — the map goes full-bleed and the list becomes a horizontal rail
 *               of swipeable cards floating over its bottom.
 *
 * Positive `offsetY` and `velocityY` are downward, toward `cards`, matching
 * `motion`'s drag axis.
 */
export type Detent = 'full' | 'default' | 'cards';

/** Top to bottom. Index arithmetic below depends on this order. */
export const DETENT_ORDER: readonly Detent[] = ['full', 'default', 'cards'];

/** px/s past which a gesture counts as a flick regardless of how far it moved. */
export const FLICK_VELOCITY = 500;

/** px a slow drag must cover to change detent at all. */
export const DRAG_DISTANCE = 96;

function step(current: Detent, direction: -1 | 0 | 1): Detent {
  if (direction === 0) return current;
  const index = DETENT_ORDER.indexOf(current);
  // Clamped, not wrapped: a drag past the last detent stays there rather than
  // reappearing at the other end of the stack.
  const next = Math.min(DETENT_ORDER.length - 1, Math.max(0, index + direction));
  return DETENT_ORDER[next]!;
}

/**
 * Where the drawer lands when a drag is released.
 *
 * Velocity is read before distance, so a flick wins when the two disagree — a
 * buyer who flicks up after overshooting downward meant the flick.
 *
 * **One detent per gesture.** A single drag never skips `default` to get from
 * `full` to `cards`: a buyer who overshoots would lose the list entirely and
 * have to find their way back.
 */
export function resolveDetent(current: Detent, offsetY: number, velocityY: number): Detent {
  if (Math.abs(velocityY) >= FLICK_VELOCITY) {
    return step(current, velocityY > 0 ? 1 : -1);
  }
  if (Math.abs(offsetY) >= DRAG_DISTANCE) {
    return step(current, offsetY > 0 ? 1 : -1);
  }
  return current;
}

/**
 * Where the drawer goes when the buyer taps a price pin on the map.
 *
 * Always the rail: they have just said "this one, over here", and the rail is
 * the state that keeps the map in view while naming the listing. The caller
 * scrolls the rail to that listing.
 */
export function detentAfterMapSelection(_current: Detent): Detent {
  return 'cards';
}
