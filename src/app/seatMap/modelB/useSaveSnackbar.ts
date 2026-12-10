import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * One format for every save, whatever the count and whichever control saved it.
 * The banner used to say something different on the first save than on the ones
 * after, which made the buyer read it again each time to work out which kind
 * this one was — and the count it was keying off is already on the Compare chip.
 *
 * `sectionLabel` is the bare number on `Listing`; every other surface renders it
 * as "Section 348", so the banner does too. A listing with no label — zone-only
 * inventory — falls back to the sentence without it rather than printing
 * "Section " with nothing after it.
 */
export function saveMessage(sectionLabel: string | null): string {
  return sectionLabel ? `Saved Section ${sectionLabel} for comparison!` : 'Saved for comparison!';
}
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
export function buildSnackbar(savedCount: number, sectionLabel: string | null): SnackbarState | null {
  if (savedCount <= 0) return null;
  return { message: saveMessage(sectionLabel), actionLabel: 'Compare', key: 0 };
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
    (savedCount: number, sectionLabel: string | null) => {
      clearTimer();
      const next = buildSnackbar(savedCount, sectionLabel);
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
