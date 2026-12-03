import { useCallback, useEffect, useRef, useState } from 'react';

export const FIRST_SAVE_MESSAGE = "Saved! Pick another and we'll line them up side by side.";
export const LATER_SAVE_MESSAGE = 'Saved! Ready to compare whenever you are.';
export const SNACKBAR_DISMISS_MS = 4000;

export interface SnackbarState {
  message: string;
  /** 'Compare' from the second save on; null on the first. */
  actionLabel: string | null;
  /** Bumped per save so a repeat message restarts the animation. */
  key: number;
}

/**
 * The rule, kept pure so it needs no renderer: un-saving (count 0) raises nothing,
 * the first save only confirms, and from the second save on the toast offers Compare
 * — it is the buyer's first natural way into the table.
 */
export function buildSnackbar(savedCount: number): SnackbarState | null {
  if (savedCount <= 0) return null;
  if (savedCount === 1) return { message: FIRST_SAVE_MESSAGE, actionLabel: null, key: 0 };
  return { message: LATER_SAVE_MESSAGE, actionLabel: 'Compare', key: 0 };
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
