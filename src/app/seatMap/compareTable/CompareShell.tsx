import { useEffect, useId, useState } from 'react';
import { X } from 'lucide-react';
import type { LayoutMode } from '../model/types';

type ComparePhase = 'closed' | 'entering' | 'open' | 'exiting';

interface CompareShellProps {
  isOpen: boolean;
  layoutMode: LayoutMode;
  savedCount: number;
  onClearAll: () => void;
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * Model C's comparison surface: a centered modal on desktop, a near-full-height
 * bottom sheet on mobile. It holds the spec table; it knows nothing about listings.
 *
 * Same four-phase enter/exit machine as `ComparisonView`, so children stay mounted
 * through the exit animation. The phase is seeded from `isOpen` (not `'closed'`) so
 * a shell mounted open paints its surface on the first frame.
 *
 * `layoutMode` is read on every render, never captured, so a resize across the
 * breakpoint swaps the variant instead of latching the one it mounted with.
 */
export function CompareShell({
  isOpen,
  layoutMode,
  savedCount,
  onClearAll,
  onClose,
  children,
}: CompareShellProps) {
  const titleId = useId();
  const isMobile = layoutMode === 'mobile';
  const [phase, setPhase] = useState<ComparePhase>(() => (isOpen ? 'entering' : 'closed'));

  useEffect(() => {
    if (isOpen) {
      setPhase('entering');
    } else {
      setPhase((prev) => {
        if (prev === 'open') return 'exiting';
        if (prev === 'entering') return 'closed'; // interrupted mid-enter: instant close
        return prev;
      });
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (phase === 'closed') return null;

  const isExiting = phase === 'exiting';

  const handleAnimationEnd = (e: React.AnimationEvent) => {
    if (e.target !== e.currentTarget) return; // block bubbled events from inner content
    if (phase === 'entering') setPhase('open');
    if (phase === 'exiting') setPhase('closed');
  };

  const surfaceClass = isMobile
    ? `compare-sheet--${phase} h-[92vh] w-full rounded-t-lg`
    : `compare-modal--${phase} max-h-[80vh] w-[min(960px,90vw)] rounded-lg`;

  return (
    <div className={`fixed inset-0 z-[80] flex ${isMobile ? 'items-end' : 'items-center justify-center'}`}>
      <button
        type="button"
        aria-hidden="true"
        tabIndex={-1}
        onClick={onClose}
        className={`compare-backdrop--${isExiting ? 'exiting' : 'entering'} absolute inset-0 cursor-default bg-ink/40`}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`relative flex min-h-0 flex-col overflow-hidden bg-white ${surfaceClass}`}
        onAnimationEnd={handleAnimationEnd}
      >
        {isMobile && (
          <div className="flex shrink-0 justify-center pt-2">
            <span aria-hidden className="h-1 w-9 rounded-full bg-line" />
          </div>
        )}

        <div className="flex shrink-0 items-center justify-between border-b border-line-thin px-4 py-3">
          <h2 id={titleId} className="min-w-0 text-body font-bold text-ink">Compare ({savedCount})</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClearAll}
              className="cursor-pointer text-caption font-medium text-ink-secondary transition-colors hover:text-ink"
            >
              Clear all
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close comparison"
              className="-mr-1 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded text-ink-secondary transition-colors hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="scroll-gutter flex min-h-0 flex-1 flex-col overflow-auto">{children}</div>
      </div>
    </div>
  );
}
