import { useEffect, useRef, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { ListingsDrawerState } from './useListingsDrawer';
import { RAIL_STRIP_HEIGHT, sheetTop } from './sheetTop';

export interface ListingsDrawerProps {
  drawer: ListingsDrawerState;
  /** The vertical list, composed by the caller from the shared ListingsPanel. */
  listingsPanel: ReactNode;
  /** Filter chips. Visible at every detent — at `cards` they float over the map. */
  filterChips: ReactNode;
  rail: ReactNode;
  expanded: ReactNode | null;
  /** Height the map occupies at the `default` detent, e.g. '35dvh'. */
  mapHeight: string;
  /** Called once a drag has settled, so the map resizes once rather than per frame. */
  onSettled: () => void;
}

/**
 * Model D's mobile listings surface: one draggable sheet resting at three
 * detents (see `detents.ts`).
 *
 * Three decisions make or break how this feels:
 *
 * - **Drag starts from the handle only.** A vertical gesture anywhere else
 *   scrolls the list. Letting the whole sheet drag is the single most likely way
 *   to make this feel broken, because every attempt to scroll the list would
 *   move the sheet instead.
 * - **The map is laid out at the detent's height and resized once, on settle.**
 *   Resizing a WebGL canvas on every frame of a drag is the obvious way to make
 *   it janky.
 * - **Reduced motion snaps**, matching how the detail underlay already behaves
 *   in `styles/index.css`.
 */

export function ListingsDrawer({
  drawer,
  listingsPanel,
  filterChips,
  rail,
  expanded,
  mapHeight,
  onSettled,
}: ListingsDrawerProps) {
  const prefersReducedMotion = useReducedMotion();
  const { detent, expandedListingId } = drawer;

  // One resize per settle, not per frame.
  const settledRef = useRef(onSettled);
  settledRef.current = onSettled;
  useEffect(() => {
    const timer = window.setTimeout(() => settledRef.current(), 320);
    return () => window.clearTimeout(timer);
  }, [detent]);

  const isCards = detent === 'cards';
  const isExpanded = expandedListingId !== null;

  return (
    <motion.div
      className="absolute inset-x-0 bottom-0 z-[40] flex flex-col"
      style={{ top: sheetTop(detent, mapHeight, isExpanded) }}
      animate={{ top: sheetTop(detent, mapHeight, isExpanded) }}
      transition={
        prefersReducedMotion
          ? { duration: 0 }
          : { type: 'tween', duration: 0.26, ease: [0.4, 0, 0.2, 1] }
      }
    >
      {/* The handle is the drag surface. Everything below it scrolls normally. */}
      <motion.div
        drag="y"
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={0.12}
        onDragEnd={(_event, info) => drawer.settleDrag(info.offset.y, info.velocity.y)}
        className={`flex shrink-0 cursor-grab touch-none justify-center rounded-t-lg pb-1 pt-2 active:cursor-grabbing ${
          isCards ? 'bg-transparent' : 'bg-white'
        }`}
        aria-label="Drag to resize the listings panel"
        role="separator"
      >
        <span aria-hidden className="h-1 w-9 rounded-full bg-line" />
      </motion.div>

      {/* Chips stay reachable at every detent — collapsing the panel to look at
          the map must not cost the buyer their filters. */}
      <div className={`shrink-0 px-3 pb-3 ${isCards ? '' : 'bg-white'}`}>{filterChips}</div>

      {isCards ? (
        /* The rail stays mounted under an expanded card rather than being
           swapped out for it: the card grows out of the rail, and unmounting the
           rail would lose the scroll position the buyer swiped to. */
        <div className="relative min-h-0 flex-1">
          <div
            className="absolute inset-x-0 top-0"
            style={{ height: RAIL_STRIP_HEIGHT - 60 }}
            aria-hidden={isExpanded}
          >
            {rail}
          </div>
          {isExpanded && (
            <motion.div
              className="absolute inset-0"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { type: 'tween', duration: 0.22, ease: [0.4, 0, 0.2, 1] }
              }
            >
              {expanded}
            </motion.div>
          )}
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-hidden bg-white px-3">{listingsPanel}</div>
      )}
    </motion.div>
  );
}
