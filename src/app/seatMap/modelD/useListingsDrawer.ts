import { useCallback, useEffect, useState } from 'react';
import { type Detent, detentAfterMapSelection, resolveDetent } from './detents';

export interface ListingsDrawerState {
  detent: Detent;
  /** The rail card currently expanded into ticket detail, if any. */
  expandedListingId: string | null;
  setDetent: (detent: Detent) => void;
  /** Called on drag release with `motion`'s offset and velocity. */
  settleDrag: (offsetY: number, velocityY: number) => void;
  expand: (listingId: string) => void;
  collapse: () => void;
  /** A price-pin tap: drop to the rail with that listing centered. */
  focusFromMap: () => void;
}

/**
 * Model D's mobile drawer: which detent it rests at, and whether a rail card is
 * expanded.
 *
 * The pin-tap transition is **not** an effect watching selection — it is
 * `focusFromMap`, which `SeatMapRoot` calls from the map's own `onSelect`
 * callback. An effect could not tell a pin tap from a row tap in the list, and
 * the two must do different things. This mirrors how model B resets its question
 * on the filter callbacks rather than in an effect watching filter state.
 */
export function useListingsDrawer({ enabled }: { enabled: boolean }): ListingsDrawerState {
  // `default` is today's split, so model D opens looking exactly like model A.
  const [detent, setDetentState] = useState<Detent>('default');
  const [expandedListingId, setExpandedListingId] = useState<string | null>(null);

  const collapse = useCallback(() => setExpandedListingId(null), []);

  const setDetent = useCallback((next: Detent) => setDetentState(next), []);

  const settleDrag = useCallback((offsetY: number, velocityY: number) => {
    setDetentState((current) => resolveDetent(current, offsetY, velocityY));
  }, []);

  const expand = useCallback((listingId: string) => setExpandedListingId(listingId), []);

  const focusFromMap = useCallback(() => {
    setDetentState((current) => detentAfterMapSelection(current));
  }, []);

  // An expanded card only exists inside the rail. Leaving `cards` — by drag or
  // by any other route — collapses it first, so the drawer never arrives at
  // `default` with a full-height card still mounted underneath the list.
  useEffect(() => {
    if (detent !== 'cards') setExpandedListingId(null);
  }, [detent]);

  // Switching away from model D, or to desktop, leaves no drawer to be in.
  useEffect(() => {
    if (!enabled) {
      setDetentState('default');
      setExpandedListingId(null);
    }
  }, [enabled]);

  return {
    detent,
    expandedListingId,
    setDetent,
    settleDrag,
    expand,
    collapse,
    focusFromMap,
  };
}
