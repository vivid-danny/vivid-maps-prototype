import { AnimatePresence, motion } from 'motion/react';
import { DecisionChips } from './DecisionChips';
import type { DecisionQuestionId, DecisionSelection, FollowUpId } from './types';

export const DECISION_PANEL_WIDTH = 340;

interface DecisionPanelProps {
  isOpen: boolean;
  selection: DecisionSelection;
  streamingText: string | null;
  isStreaming: boolean;
  onLevel0Select: (questionId: DecisionQuestionId | null) => void;
  onLevel1Select: (followUpId: FollowUpId | null) => void;
  onBackToLevel0: () => void;
  onSomethingElseSubmit: (text: string) => void;
  /** Fired when the width transition settles, so MapLibre can repaint. */
  onTransitionSettled: () => void;
}

/**
 * Desktop shell for model B. Two layers on purpose: the outer wrapper animates
 * its width so the listings sidebar and map are pushed right, and the content
 * inside counter-animates its x so the panel slides rather than squeezing.
 *
 * It sits outside the listings sidebar, so the ticket detail overlay — which is
 * `absolute inset-0` within that sidebar — never covers it. The detail page is
 * a step inside the narrowed list, not a departure from it.
 */
export function DecisionPanel({
  isOpen,
  selection,
  streamingText,
  isStreaming,
  onLevel0Select,
  onLevel1Select,
  onBackToLevel0,
  onSomethingElseSubmit,
  onTransitionSettled,
}: DecisionPanelProps) {
  return (
    <AnimatePresence initial={false}>
      {isOpen && (
        <motion.div
          key="decision-panel"
          initial={{ width: 0 }}
          animate={{ width: DECISION_PANEL_WIDTH }}
          exit={{ width: 0 }}
          transition={{ duration: 0.3, ease: 'easeInOut' }}
          onAnimationComplete={onTransitionSettled}
          className="h-full shrink-0 overflow-hidden"
        >
          <motion.div
            initial={{ x: -DECISION_PANEL_WIDTH }}
            animate={{ x: 0 }}
            exit={{ x: -DECISION_PANEL_WIDTH }}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
            className="h-full py-4 pl-4"
            style={{ width: DECISION_PANEL_WIDTH }}
          >
            <div className="no-scrollbar h-full overflow-y-auto rounded-lg bg-white p-4">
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
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
