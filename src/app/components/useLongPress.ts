import { useCallback, useEffect, useRef } from 'react';

const LONG_PRESS_MS = 450;
/** A touch that drifts further than this is a scroll, not a press. */
const MOVE_TOLERANCE_PX = 10;

interface LongPressHandlers {
  onTouchStart: (e: React.TouchEvent) => void;
  onTouchMove: (e: React.TouchEvent) => void;
  onTouchEnd: () => void;
  onTouchCancel: () => void;
  /** True when a long press just fired — the synthetic click after finger-lift must be ignored. */
  consumeClick: () => boolean;
}

/**
 * Touch long-press detection. Mirrors useHoverIntent's shape: the callback lives in a
 * ref so the returned handlers stay referentially stable, and the timer is cleared on
 * unmount.
 *
 * Pass `undefined` to disable (e.g. on desktop) — handlers become no-ops.
 */
export function useLongPress(onLongPress: (() => void) | undefined): LongPressHandlers {
  const timeoutRef = useRef<number | null>(null);
  const originRef = useRef<{ x: number; y: number } | null>(null);
  const firedRef = useRef(false);
  const callbackRef = useRef(onLongPress);

  // Keep callback ref fresh without invalidating the handlers
  callbackRef.current = onLongPress;

  const clearTimer = useCallback(() => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  const onTouchStart = useCallback((e: React.TouchEvent) => {
    if (!callbackRef.current) return;
    const touch = e.touches[0];
    if (!touch) return;
    originRef.current = { x: touch.clientX, y: touch.clientY };
    firedRef.current = false;
    clearTimer();
    timeoutRef.current = window.setTimeout(() => {
      timeoutRef.current = null;
      firedRef.current = true;
      callbackRef.current?.();
    }, LONG_PRESS_MS);
  }, [clearTimer]);

  const onTouchMove = useCallback((e: React.TouchEvent) => {
    const origin = originRef.current;
    const touch = e.touches[0];
    if (!origin || !touch) return;
    const drifted = Math.abs(touch.clientX - origin.x) > MOVE_TOLERANCE_PX
      || Math.abs(touch.clientY - origin.y) > MOVE_TOLERANCE_PX;
    if (drifted) clearTimer();
  }, [clearTimer]);

  const onTouchEnd = useCallback(() => {
    clearTimer();
    originRef.current = null;
  }, [clearTimer]);

  const consumeClick = useCallback(() => {
    if (!firedRef.current) return false;
    firedRef.current = false;
    return true;
  }, []);

  return {
    onTouchStart,
    onTouchMove,
    onTouchEnd,
    onTouchCancel: onTouchEnd,
    consumeClick,
  };
}
