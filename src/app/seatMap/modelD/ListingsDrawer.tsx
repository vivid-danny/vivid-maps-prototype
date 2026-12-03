import { useEffect, useRef, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { Detent } from './detents';
import type { ListingsDrawerState } from './useListingsDrawer';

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

/** Sheet top offset per detent. `cards` leaves only the rail over a full map. */
function sheetTop(detent: Detent, mapHeight: string): string {
  if (detent === 'full') return '0px';
  if (detent === 'default') return mapHeight;
  return 'calc(100% - 140px)';
}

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
      style={{ top: sheetTop(detent, mapHeight) }}
      animate={{ top: sheetTop(detent, mapHeight) }}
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
        <div className="min-h-0 flex-1">
          {isExpanded ? <div className="h-full">{expanded}</div> : rail}
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-hidden bg-white px-3">{listingsPanel}</div>
      )}
    </motion.div>
  );
}
