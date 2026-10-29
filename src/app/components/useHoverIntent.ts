import { useRef, useEffect, useCallback } from 'react';

const HOVER_DELAY_MS = 0;

/**
 * Delays cross-component hover callbacks while allowing immediate local visual
 * feedback. Cancels pending callbacks on leave/unmount — so leaving before the
 * delay elapses fires nothing at all, which is what makes a pass-through inert.
 *
 * `delayMs` defaults to HOVER_DELAY_MS (0, i.e. next macrotask) for map/panel
 * hover. Pass a real dwell when the pointer should have to settle first.
 */
export function useHoverIntent<T>(
  onHoverChange: ((value: T) => void) | undefined,
  clearValue: T,
  delayMs: number = HOVER_DELAY_MS
): { enter: (value: T) => void; leave: () => void } {
  const timeoutRef = useRef<number | null>(null);
  const hasFiredRef = useRef(false);
  const callbackRef = useRef(onHoverChange);
  const delayRef = useRef(delayMs);

  // Keep refs fresh without invalidating enter/leave
  callbackRef.current = onHoverChange;
  delayRef.current = delayMs;

  useEffect(() => {
    return () => {
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  const enter = useCallback((value: T) => {
    if (!callbackRef.current) return;
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
    }
    hasFiredRef.current = false;
    timeoutRef.current = window.setTimeout(() => {
      hasFiredRef.current = true;
      timeoutRef.current = null;
      callbackRef.current?.(value);
    }, delayRef.current);
  }, []);

  const leave = useCallback(() => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (hasFiredRef.current) {
      callbackRef.current?.(clearValue);
      hasFiredRef.current = false;
    }
  }, [clearValue]);

  return { enter, leave };
}
