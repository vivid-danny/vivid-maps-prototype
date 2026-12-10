import { Check, X } from 'lucide-react';
import type { SnackbarState } from './useSaveSnackbar';

interface SaveSnackbarProps {
  snackbar: SnackbarState | null;
  onAction: () => void;
  onDismiss: () => void;
  /**
   * Positioning is the caller's: the default sits at the bottom of the viewport, and
   * on mobile the caller lifts it above the sticky bottom bar (e.g. `bottom-24`).
   */
  className?: string;
  /**
   * Which edge the pill animates in from. Separate from `className` because
   * position is the caller's and entrance has to agree with it: a pill placed
   * at the top that rises from below reads as leaving rather than arriving.
   * Model B enters from the bottom; model C's top pill from the top.
   */
  enterFrom?: 'bottom' | 'top';
}

/**
 * Model B's save confirmation: one dark pill, the one dark surface in a light-mode
 * app, which is what makes it read as transient. `role="status"` announces it
 * without taking focus. `snackbar.key` remounts the pill so a repeat message
 * replays its entrance.
 */
export function SaveSnackbar({
  snackbar,
  onAction,
  onDismiss,
  className = 'bottom-6',
  enterFrom = 'bottom',
}: SaveSnackbarProps) {
  if (!snackbar) return null;

  return (
    <div
      role="status"
      className={`pointer-events-none fixed inset-x-0 z-[70] flex justify-center px-4 ${className}`}
    >
      <div
        key={snackbar.key}
        className={`save-snackbar ${enterFrom === 'top' ? 'save-snackbar--top' : ''} pointer-events-auto flex max-w-full items-center gap-3 rounded-full bg-ink py-2 pl-4 pr-2 text-caption text-white shadow-lg`}
      >
        <Check aria-hidden className="h-4 w-4 shrink-0" />
        <span className="min-w-0">{snackbar.message}</span>
        {snackbar.actionLabel && (
          <button
            type="button"
            onClick={onAction}
            className="h-8 shrink-0 cursor-pointer px-2 text-caption font-bold text-[#CE3197] transition-opacity hover:opacity-80"
          >
            {snackbar.actionLabel}
          </button>
        )}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss"
          className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-white/70 transition-colors hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
