import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check } from 'lucide-react';
import type { SnackbarState } from './useSaveSnackbar';

interface SaveSnackbarProps {
  snackbar: SnackbarState | null;
  onAction: () => void;
  /**
   * Positioning is the caller's: the default sits at the bottom of the viewport, and
   * on mobile the caller lifts it above the sticky bottom bar (e.g. `bottom-24`).
   */
  className?: string;
  /**
   * Which edge the pill animates in from, and back out to. Separate from
   * `className` because position is the caller's and the motion has to agree
   * with it: a pill placed at the top that rises from below reads as leaving
   * rather than arriving. Model B enters from the bottom; model C's top pill
   * from the top.
   */
  enterFrom?: 'bottom' | 'top';
}

/** 8px of travel, away from the edge the pill is pinned to. */
const OFFSET = 8;

/**
 * The save confirmation for models B and C: one dark banner, the one dark surface
 * in a light-mode app, which is what makes it read as transient. It carries no
 * close button — it dismisses itself inside `SNACKBAR_DISMISS_MS`, and asking the
 * buyer to clear something already leaving is a control that earns nothing.
 *
 * The live region stays mounted and empty between saves, with the banner animating
 * inside it: a `role="status"` inserted along with its text is missed by some
 * screen readers. `snackbar.key` remounts the banner so a repeat message replays
 * its entrance, and `AnimatePresence` is what lets the outgoing one animate away
 * rather than vanish — it is held one frame past the state that described it.
 */
export function SaveSnackbar({
  snackbar,
  onAction,
  className = 'bottom-6',
  enterFrom = 'bottom',
}: SaveSnackbarProps) {
  const prefersReducedMotion = useReducedMotion();
  const hidden = { opacity: 0, y: enterFrom === 'top' ? -OFFSET : OFFSET };

  return (
    <div
      role="status"
      className={`pointer-events-none fixed inset-x-0 z-[70] flex justify-center px-4 ${className}`}
    >
      <AnimatePresence>
        {snackbar && (
          <motion.div
            key={snackbar.key}
            initial={prefersReducedMotion ? false : hidden}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : hidden}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { type: 'tween', duration: 0.2, ease: [0, 0, 0.2, 1] }
            }
            className="pointer-events-auto flex max-w-full items-center gap-3 rounded-lg bg-ink py-2 pl-4 pr-4 text-caption text-white shadow-lg"
          >
            <Check aria-hidden className="h-4 w-4 shrink-0" />
            <span className="min-w-0">{snackbar.message}</span>
            {snackbar.actionLabel && (
              <button
                type="button"
                onClick={onAction}
                className="h-8 shrink-0 cursor-pointer px-1 text-caption font-bold text-[#CE3197] transition-opacity hover:opacity-80"
              >
                {snackbar.actionLabel}
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
