import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { MessageSquare, Sparkles, X } from 'lucide-react';
import { DECISION_QUESTIONS, DECISION_QUESTION_BY_ID } from './tree';
import type { DecisionQuestionId, DecisionSelection, FollowUpId } from './types';

interface DecisionChipsProps {
  selection: DecisionSelection;
  streamingText: string | null;
  isStreaming: boolean;
  onLevel0Select: (questionId: DecisionQuestionId | null) => void;
  onLevel1Select: (followUpId: FollowUpId | null) => void;
  onBackToLevel0: () => void;
  onSomethingElseSubmit: (text: string) => void;
}

const CHIP_BASE =
  'flex w-full cursor-pointer items-center justify-start gap-2 rounded-lg border-2 px-3.5 py-3 text-left transition-all duration-200';
const CHIP_OFF = 'border-line bg-white hover:border-[#CE3197]';
const CHIP_ON = 'border-[#CE3197] bg-[#CE3197]';

/**
 * Model B's question stack, ported from the `event-decision` prototype.
 * Level 0 is a vertical list of plain-language questions; answering one swaps
 * the stack for that question pinned at the top plus its narrowing follow-ups.
 */
export function DecisionChips({
  selection,
  streamingText,
  isStreaming,
  onLevel0Select,
  onLevel1Select,
  onBackToLevel0,
  onSomethingElseSubmit,
}: DecisionChipsProps) {
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customQuestion, setCustomQuestion] = useState('');

  const handleChipClick = (questionId: DecisionQuestionId) => {
    onLevel0Select(selection.level0 === questionId ? null : questionId);
    setShowCustomInput(false);
  };

  const handleSubmit = () => {
    const trimmed = customQuestion.trim();
    if (!trimmed) return;
    onSomethingElseSubmit(trimmed);
    setCustomQuestion('');
    setShowCustomInput(false);
  };

  // Streaming view replaces the stack entirely while the answer types out.
  if (streamingText !== null) {
    return (
      <div className="flex w-full flex-col gap-3">
        <div className="flex items-center gap-2">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
            className="size-5"
          >
            <Sparkles className="size-full text-[#CE3197]" />
          </motion.div>
          <p className="text-[20px] font-bold leading-[25px] text-ink">Thinking…</p>
        </div>
        <div className="rounded-lg border-2 border-[#CE3197] bg-[#FEF9FD] px-3.5 py-3">
          <p className="text-small font-normal leading-[21px] text-ink">
            {streamingText}
            {isStreaming && (
              <motion.span
                animate={{ opacity: [1, 0] }}
                transition={{ duration: 0.6, repeat: Infinity, repeatType: 'reverse' }}
                className="text-[#CE3197]"
              >
                |
              </motion.span>
            )}
          </p>
        </div>
      </div>
    );
  }

  const isLevel1 = selection.level0 !== null;
  const selectedQuestion = selection.level0 ? DECISION_QUESTION_BY_ID[selection.level0] : null;
  const followUps = selectedQuestion?.followUps ?? [];

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex flex-col gap-1">
        <p className="text-[18px] font-bold leading-[22.5px] text-ink">
          Need help picking seats?
        </p>
        <p className="text-body font-normal text-ink-muted">
          Answer a question and we&rsquo;ll narrow the map for you.
        </p>
      </div>

      <AnimatePresence mode="wait">
        {isLevel1 && selectedQuestion ? (
          <motion.div
            key="level1"
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.2 }}
            className="flex flex-col gap-2"
          >
            <div className={`${CHIP_ON} flex w-full items-center justify-between gap-2 rounded-lg border-2 px-3.5 py-3`}>
              <div className="flex min-w-0 items-center gap-2">
                <selectedQuestion.icon className="size-[18px] shrink-0 text-white" />
                <p className="text-small font-medium leading-[21px] text-white">
                  {selectedQuestion.label}
                </p>
              </div>
              <button
                type="button"
                onClick={onBackToLevel0}
                aria-label="Clear this question"
                className="shrink-0 cursor-pointer text-white/70 transition-colors hover:text-white"
              >
                <X className="size-4" />
              </button>
            </div>

            <p className="mt-1 text-caption font-medium leading-[18px] text-ink-muted">
              Narrow it down:
            </p>

            {followUps.map((followUp, index) => {
              const Icon = followUp.icon;
              const isSelected = selection.level1 === followUp.id;
              return (
                <motion.div
                  key={followUp.id}
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.2, delay: 0.05 * index }}
                >
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onLevel1Select(isSelected ? null : followUp.id)}
                    className={`flex w-full cursor-pointer items-center justify-start gap-2 rounded-lg border-2 px-3 py-2.5 text-left transition-all duration-200 ${
                      isSelected ? 'border-[#086E88] bg-[#086E88]' : CHIP_OFF
                    }`}
                  >
                    <Icon
                      className={`size-4 shrink-0 ${isSelected ? 'text-white' : 'text-ink-muted'}`}
                    />
                    <p
                      className={`text-[13px] font-medium leading-[18px] ${
                        isSelected ? 'text-white' : 'text-ink'
                      }`}
                    >
                      {followUp.label}
                    </p>
                  </button>
                </motion.div>
              );
            })}
          </motion.div>
        ) : (
          <motion.div
            key="level0"
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 10 }}
            transition={{ duration: 0.2 }}
            className="flex flex-col gap-2"
          >
            {DECISION_QUESTIONS.map((question) => {
              const Icon = question.icon;
              const isSelected = selection.level0 === question.id;
              return (
                <button
                  key={question.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleChipClick(question.id)}
                  className={`${CHIP_BASE} ${isSelected ? CHIP_ON : CHIP_OFF}`}
                >
                  <Icon
                    className={`size-[18px] shrink-0 ${isSelected ? 'text-white' : 'text-ink-muted'}`}
                  />
                  <p
                    className={`text-small font-medium leading-[21px] ${
                      isSelected ? 'text-white' : 'text-ink'
                    }`}
                  >
                    {question.label}
                  </p>
                </button>
              );
            })}

            <button
              type="button"
              aria-expanded={showCustomInput}
              onClick={() => setShowCustomInput((open) => !open)}
              className={`${CHIP_BASE} ${showCustomInput ? CHIP_ON : CHIP_OFF}`}
            >
              <MessageSquare
                className={`size-[18px] shrink-0 ${showCustomInput ? 'text-white' : 'text-ink-muted'}`}
              />
              <p
                className={`text-small font-medium leading-[21px] ${
                  showCustomInput ? 'text-white' : 'text-ink'
                }`}
              >
                Something else…
              </p>
            </button>

            {showCustomInput && (
              <div className="flex w-full flex-col gap-2">
                <textarea
                  value={customQuestion}
                  onChange={(e) => setCustomQuestion(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSubmit();
                    }
                  }}
                  placeholder="Ask your own question…"
                  rows={3}
                  aria-label="Ask your own question"
                  className="w-full resize-none rounded-lg border-2 border-line px-3.5 py-3 text-small font-normal leading-[21px] text-ink transition-colors duration-200 focus:border-[#CE3197] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={!customQuestion.trim()}
                  className={`flex w-full items-center justify-center gap-1.5 rounded-lg py-2.5 text-small font-medium leading-[21px] transition-all duration-200 ${
                    customQuestion.trim()
                      ? 'cursor-pointer bg-[#CE3197] text-white hover:bg-[#B72A86]'
                      : 'cursor-default bg-[#EFEFF6] text-[#A0A2B3]'
                  }`}
                >
                  Submit
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
