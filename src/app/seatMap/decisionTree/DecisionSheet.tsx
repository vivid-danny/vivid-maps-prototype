import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { DecisionChips } from './DecisionChips';
import type { DecisionQuestionId, DecisionSelection, FollowUpId } from './types';

type SheetPhase = 'closed' | 'entering' | 'open' | 'exiting';

interface DecisionSheetProps {
  isOpen: boolean;
  selection: DecisionSelection;
  streamingText: string | null;
  isStreaming: boolean;
  matchCount: number;
  hasActiveQuestion: boolean;
  onLevel0Select: (questionId: DecisionQuestionId | null) => void;
  onLevel1Select: (followUpId: FollowUpId | null) => void;
  onBackToLevel0: () => void;
  onSomethingElseSubmit: (text: string) => void;
  onClose: () => void;
}

/**
 * Mobile shell for model B. There is no room for a 340px side panel, so the
 * same chip stack arrives as a bottom sheet — the pattern the prototype already
 * uses for mobile filters. Only the shell differs; the interaction is identical.
 *
 * Built as a sibling of `FilterSheet` rather than a generalization of it, so
 * model A's filter sheet keeps its exact props and behavior. The slide and
 * backdrop reuse `FilterSheet`'s CSS animations.
 */
export function DecisionSheet({
  isOpen,
  selection,
  streamingText,
  isStreaming,
  matchCount,
  hasActiveQuestion,
  onLevel0Select,
  onLevel1Select,
  onBackToLevel0,
  onSomethingElseSubmit,
  onClose,
}: DecisionSheetProps) {
  const [phase, setPhase] = useState<SheetPhase>('closed');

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

  return (
    <div className="fixed inset-0 z-[70] flex items-end">
      <button
        type="button"
        aria-label="Close recommendations"
        onClick={onClose}
        className={`compare-backdrop--${isExiting ? 'exiting' : 'entering'} absolute inset-0 cursor-default bg-[#04092C99]`}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Find my seats"
        className={`compare-sheet--${phase} relative flex max-h-[85vh] w-full min-h-0 flex-col overflow-hidden rounded-t-lg bg-white`}
        onAnimationEnd={handleAnimationEnd}
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-line-thin px-3">
          <h2 className="text-[18px] font-bold leading-[22.5px] text-ink">Find my seats</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close recommendations"
            className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center text-ink"
          >
            <X className="h-5 w-5" strokeWidth={2} />
          </button>
        </div>

        <div className="no-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto px-3 py-4">
          <DecisionChips
            selection={selection}
            streamingText={streamingText}
            isStreaming={isStreaming}
            onLevel0Select={onLevel0Select}
            onLevel1Select={onLevel1Select}
            onBackToLevel0={onBackToLevel0}
            onSomethingElseSubmit={onSomethingElseSubmit}
          />
        </div>

        <div className="flex h-14 shrink-0 items-center border-t border-line-thin px-3">
          <button
            type="button"
            onClick={onClose}
            className="h-10 w-full cursor-pointer rounded-[4px] bg-[#CE3197] text-body font-medium tabular-nums text-white transition-colors hover:bg-[#B72A86] active:bg-[#A02475]"
          >
            {hasActiveQuestion
              ? `View ${matchCount} ${matchCount === 1 ? 'Result' : 'Results'}`
              : 'View Results'}
          </button>
        </div>
      </div>
    </div>
  );
}
