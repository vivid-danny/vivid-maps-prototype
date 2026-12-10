import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * One string for every save, whatever the count and whichever control saved it.
 * The banner used to say something different on the first save than on the ones
 * after, which made the buyer read it again each time to work out which kind
 * this one was — and the count it was keying off is already on the Compare chip.
 */
export const SAVE_MESSAGE = 'Saved! Pick another to compare side-by-side.';
export const SNACKBAR_DISMISS_MS = 3000;

export interface SnackbarState {
  message: string;
  /** Always 'Compare'. Nullable so a future message can carry no action. */
  actionLabel: string | null;
  /** Bumped per save so a repeat message restarts the animation. */
  key: number;
}

/**
 * The rule, kept pure so it needs no renderer: un-saving (count 0) raises
 * nothing, and every save raises the same banner — one message, one action.
 *
 * Every banner offers Compare, the first one included: it is the buyer's way
 * into the tray, and an action that comes and goes between saves makes them
 * check each time whether this is the kind they can act on. Opening a
 * one-column table is a reachable, honest end state; model C's chip already
 * opens an empty one by design.
 */
export function buildSnackbar(savedCount: number): SnackbarState | null {
  if (savedCount <= 0) return null;
  return { message: SAVE_MESSAGE, actionLabel: 'Compare', key: 0 };
}

/**
 * Holds the current snackbar and auto-dismisses it after `SNACKBAR_DISMISS_MS`.
 * A new save restarts the timer; the timer never pauses.
 */
export function useSaveSnackbar() {
  const [snackbar, setSnackbar] = useState<SnackbarState | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const keyRef = useRef(0);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const dismiss = useCallback(() => {
    clearTimer();
    setSnackbar(null);
  }, [clearTimer]);

  const notifySaved = useCallback(
    (savedCount: number) => {
      clearTimer();
      const next = buildSnackbar(savedCount);
      if (!next) {
        setSnackbar(null);
        return;
      }
      keyRef.current += 1;
      setSnackbar({ ...next, key: keyRef.current });
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        setSnackbar(null);
      }, SNACKBAR_DISMISS_MS);
    },
    [clearTimer],
  );

  useEffect(() => clearTimer, [clearTimer]);

  return { snackbar, notifySaved, dismiss };
}
