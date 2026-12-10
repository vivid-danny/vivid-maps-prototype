import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { motion, useDragControls, useReducedMotion } from 'motion/react';
import type { ListingsDrawerState } from './useListingsDrawer';
import { HANDLE_HEIGHT, RAIL_STRIP_HEIGHT, sheetTop } from './sheetTop';

export interface ListingsDrawerProps {
  drawer: ListingsDrawerState;
  /** The vertical list, composed by the caller from the shared ListingsPanel. */
  listingsPanel: ReactNode;
  rail: ReactNode;
  expanded: ReactNode | null;
  /** Height the map occupies at the `default` detent, e.g. '35dvh'. */
  mapHeight: string;
  /** Called once a drag has settled, so the map resizes once rather than per frame. */
  onSettled: () => void;
}

/**
 * Model C's mobile listings surface: one draggable sheet resting at three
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
 *
 * The filter chips are deliberately *not* in here. They sit above the map, under
 * the event header, so they stay in view at every detent — carried inside the
 * drawer they slid off the bottom of the screen with it at the `cards` detent.
 */

/** A rail gesture has to move this far, and be this vertical, to raise the drawer. */
const INTENT_THRESHOLD = 10;

export function ListingsDrawer({
  drawer,
  listingsPanel,
  rail,
  expanded,
  mapHeight,
  onSettled,
}: ListingsDrawerProps) {
  const prefersReducedMotion = useReducedMotion();
  const dragControls = useDragControls();
  const { detent, expandedListingId } = drawer;

  // One resize per settle, not per frame.
  const settledRef = useRef(onSettled);
  settledRef.current = onSettled;
  useEffect(() => {
    const timer = window.setTimeout(() => settledRef.current(), 320);
    return () => window.clearTimeout(timer);
  }, [detent]);

  /**
   * Vertical-intent detection for the carousel.
   *
   * At the `cards` detent there is no handle to grab, so the carousel itself has
   * to accept a drag upward — without stealing the horizontal swipe that is its
   * main job. A gesture only becomes a sheet drag once it has moved far enough
   * to be unambiguous *and* is more vertical than horizontal.
   */
  const railGesture = useRef<{ x: number; y: number; claimed: boolean } | null>(null);

  const onRailPointerDown = useCallback((event: React.PointerEvent) => {
    railGesture.current = { x: event.clientX, y: event.clientY, claimed: false };
  }, []);

  const onRailPointerMove = useCallback(
    (event: React.PointerEvent) => {
      const start = railGesture.current;
      if (!start || start.claimed) return;
      const dx = Math.abs(event.clientX - start.x);
      const dy = Math.abs(event.clientY - start.y);
      if (dy < INTENT_THRESHOLD || dy <= dx) return;
      start.claimed = true;
      dragControls.start(event);
    },
    [dragControls],
  );

  const onRailPointerEnd = useCallback(() => {
    railGesture.current = null;
  }, []);

  const isCards = detent === 'cards';
  const isExpanded = expandedListingId !== null;
  const top = sheetTop(detent, mapHeight, isExpanded);

  return (
    <motion.div
      // The drag lives on the sheet, not on the handle, so the whole surface
      // follows the finger. With it on the handle the handle alone translated and
      // tore away from the content below, opening a transparent gap onto the map
      // mid-drag — and the sheet only caught up on release.
      drag="y"
      dragListener={false}
      dragControls={dragControls}
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={0.12}
      // The detent is expressed as `top`; the drag's own `y` is scratch. Without
      // snapping it back, each gesture leaves a few pixels of residual transform
      // and the sheet walks away from its detents a few px at a time.
      dragSnapToOrigin
      onDragEnd={(_event, info) => drawer.settleDrag(info.offset.y, info.velocity.y)}
      className={`absolute inset-x-0 bottom-0 z-[40] flex flex-col rounded-t-lg ${
        isCards ? '' : 'bg-white'
      }`}
      style={{ top }}
      animate={{ top }}
      transition={
        prefersReducedMotion
          ? { duration: 0 }
          : { type: 'tween', duration: 0.26, ease: [0.4, 0, 0.2, 1] }
      }
    >
      {/* The handle is where a drag may *start* — `dragListener={false}` above
          means nothing else can begin one, so a vertical gesture on the list
          still scrolls it. Sized for a thumb (HANDLE_HEIGHT), not for the bar.

          Absent at the `cards` detent: there the cards float over the map with
          no sheet behind them, so a handle would be chrome from a mode the buyer
          has left. Dragging back up starts from the carousel instead. */}
      {!isCards && (
        <div
          onPointerDown={(event) => dragControls.start(event)}
          className="flex shrink-0 cursor-grab touch-none items-center justify-center rounded-t-lg active:cursor-grabbing"
          style={{ height: HANDLE_HEIGHT }}
          aria-label="Drag to resize the listings panel"
          role="separator"
        >
          <span aria-hidden className="h-1.5 w-12 rounded-full bg-line" />
        </div>
      )}

      {isCards ? (
        /* The rail stays mounted under an expanded card rather than being
           swapped out for it: the card grows out of the rail, and unmounting the
           rail would lose the scroll position the buyer swiped to. */
        <div className="relative min-h-0 flex-1">
          <div
            className="absolute inset-x-0 top-0"
            style={{ height: RAIL_STRIP_HEIGHT }}
            aria-hidden={isExpanded}
            // With no handle at this detent, the carousel carries the drag-up
            // affordance: a gesture that is clearly vertical raises the drawer,
            // anything flatter stays with the carousel's horizontal scroll.
            onPointerDown={isExpanded ? undefined : onRailPointerDown}
            onPointerMove={isExpanded ? undefined : onRailPointerMove}
            onPointerUp={isExpanded ? undefined : onRailPointerEnd}
            onPointerCancel={isExpanded ? undefined : onRailPointerEnd}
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
        <div className="min-h-0 flex-1 overflow-hidden px-3">{listingsPanel}</div>
      )}
    </motion.div>
  );
}
