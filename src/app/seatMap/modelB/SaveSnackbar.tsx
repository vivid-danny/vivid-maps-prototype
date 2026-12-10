import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check } from 'lucide-react';
import type { SnackbarState } from './useSaveSnackbar';

/**
 * Where the banner sits, which is also how wide it is and which way it moves.
 * The three travel together — a banner pinned to the top that rises from below
 * reads as leaving rather than arriving, and one pinned 8px from both side
 * edges has to fill the width between them — so they are one decision rather
 * than three the caller could mismatch.
 *
 * `bottom-center` — model B: a centred pill at its intrinsic width, rising.
 * `top-full-bleed` — model C: edge to edge, 8px clear of the top, left and
 *   right edges, descending. Its bottom edge is always occupied (the drawer at
 *   `full`/`default`, the floating rail at `cards`, `ExpandingCard`'s Checkout
 *   bar), and full width at the top reads as a page-level alert.
 */
export type SnackbarPlacement = 'bottom-center' | 'top-full-bleed';

interface SaveSnackbarProps {
  snackbar: SnackbarState | null;
  onAction: () => void;
  placement?: SnackbarPlacement;
  /**
   * `bottom-center` only: lift clear of a sticky bottom bar. Mobile model B's
   * detail sheet has one.
   */
  lifted?: boolean;
}

/** 8px of travel, away from the edge the banner is pinned to. */
const OFFSET = 8;

// Every class is written out in full — Tailwind only emits what it can see in
// the source, so none of these may be assembled from parts.
const PLACEMENT: Record<
  SnackbarPlacement,
  { region: string; liftedRegion: string; banner: string; from: number }
> = {
  'bottom-center': {
    region: 'bottom-6 justify-items-center px-4',
    liftedRegion: 'bottom-24 justify-items-center px-4',
    banner: 'max-w-full',
    from: OFFSET,
  },
  'top-full-bleed': {
    region: 'top-2 justify-items-stretch px-2',
    liftedRegion: 'top-2 justify-items-stretch px-2',
    banner: 'w-full',
    from: -OFFSET,
  },
};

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
  placement = 'bottom-center',
  lifted = false,
}: SaveSnackbarProps) {
  const prefersReducedMotion = useReducedMotion();
  const { region, liftedRegion, banner, from } = PLACEMENT[placement];
  const hidden = { opacity: 0, y: from };

  return (
    <div
      role="status"
      /* A grid, not a flex row: a save during the outgoing banner's exit leaves
         two in the DOM at once, and `[grid-area:1/1]` below lays them into the
         same cell so they overlap. As flex siblings they split the row instead
         and the copy wraps mid-exit. The cell takes the taller of the two, and
         the incoming banner is later in the DOM so it paints over the outgoing
         one. */
      className={`pointer-events-none fixed inset-x-0 z-[70] grid ${lifted ? liftedRegion : region}`}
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
            className={`${banner} pointer-events-auto flex [grid-area:1/1] items-center gap-3 rounded-lg bg-ink py-2 pl-4 pr-4 text-caption text-white shadow-lg`}
          >
            <Check aria-hidden className="h-4 w-4 shrink-0" />
            {/* One line, always: the message names a section, so it is as long as
                the longest section label. Wrapping would grow the banner and shift
                the Compare button down mid-save. `min-w-0` is what lets a flex
                child shrink far enough to ellipsize at all. */}
            <span className="min-w-0 truncate">{snackbar.message}</span>
            {snackbar.actionLabel && (
              <button
                type="button"
                onClick={onAction}
                /* `ml-auto` pushes the action to the far edge when the banner is
                   full-bleed, and does nothing to a pill at its intrinsic width. */
                className="ml-auto h-8 shrink-0 cursor-pointer px-1 text-caption font-bold text-[#CE3197] transition-opacity hover:opacity-80"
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
