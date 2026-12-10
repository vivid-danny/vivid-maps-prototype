import { useCallback, useEffect, useRef, useState } from 'react';

export const FIRST_SAVE_MESSAGE = 'Saved! Pick another to compare side-by-side.';
export const LATER_SAVE_MESSAGE = 'Saved! Ready to compare whenever you are.';
export const SNACKBAR_DISMISS_MS = 3000;

export interface SnackbarState {
  message: string;
  /** Always 'Compare'. Nullable so a future message can carry no action. */
  actionLabel: string | null;
  /** Bumped per save so a repeat message restarts the animation. */
  key: number;
}

/**
 * The rule, kept pure so it needs no renderer: un-saving (count 0) raises nothing,
 * the first save invites a second, and every save after that confirms.
 *
 * Every banner offers Compare, the first one included — it is the buyer's way
 * into the tray, and a banner carrying the action on some saves and not others
 * makes them check each time whether this is the kind they can act on. Opening
 * a one-column table is a reachable, honest end state; model C's chip already
 * opens an empty one by design.
 */
export function buildSnackbar(savedCount: number): SnackbarState | null {
  if (savedCount <= 0) return null;
  const message = savedCount === 1 ? FIRST_SAVE_MESSAGE : LATER_SAVE_MESSAGE;
  return { message, actionLabel: 'Compare', key: 0 };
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
