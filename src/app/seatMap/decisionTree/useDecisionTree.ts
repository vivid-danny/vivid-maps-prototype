import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DECISION_QUESTION_BY_ID, STREAMING_RESPONSES, getFollowUp, matchTextToQuestion } from './tree';
import { decisionPredicates, resolveRecommendedCount } from './ranking';
import type { DecisionQuestionId, DecisionSelection, FollowUpId } from './types';

/** Beats, in ms. The question takes longer than the follow-up — it does more work. */
const LEVEL_0_BEAT = 600;
const LEVEL_1_BEAT = 400;
const CHAR_INTERVAL = 25;
const POST_STREAM_PAUSE = 800;

const EMPTY_SELECTION: DecisionSelection = { level0: null, level1: null };

/**
 * Model B's state. Two paths are tracked: `selection` is what the buyer has
 * clicked, `displayed` is what the list is actually showing. The gap between
 * them is the loading beat — without it the results would swap in before the
 * spinner had anything to cover.
 */
export function useDecisionTree(enabled: boolean) {
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [selection, setSelection] = useState<DecisionSelection>(EMPTY_SELECTION);
  const [displayed, setDisplayed] = useState<DecisionSelection>(EMPTY_SELECTION);
  const [isLoading, setIsLoading] = useState(false);
  const [streamingText, setStreamingText] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);

  // Handlers decide against the live selection without re-entering a state
  // updater — a side effect inside one would double-schedule under StrictMode.
  const selectionRef = useRef<DecisionSelection>(EMPTY_SELECTION);
  selectionRef.current = selection;

  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, delay: number) => {
    const id = window.setTimeout(fn, delay);
    timersRef.current.push(id);
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const reset = useCallback(() => {
    clearTimers();
    setSelection(EMPTY_SELECTION);
    setDisplayed(EMPTY_SELECTION);
    setIsLoading(false);
    setStreamingText(null);
    setIsStreaming(false);
  }, [clearTimers]);

  // Switching away from model B leaves nothing of model B behind.
  useEffect(() => {
    if (!enabled) {
      setIsPanelOpen(false);
      reset();
    }
  }, [enabled, reset]);

  const togglePanel = useCallback(() => {
    if (isPanelOpen) reset();
    setIsPanelOpen((open) => !open);
  }, [isPanelOpen, reset]);

  const closePanel = useCallback(() => {
    setIsPanelOpen(false);
    reset();
  }, [reset]);

  /**
   * Mobile only. The bottom sheet is how the buyer reaches the tree at all, so
   * dismissing it to look at the results must not throw the answers away — on
   * mobile, "the sheet is up" and "a question is active" are separate facts.
   * The pinned question's X is still the way to clear.
   */
  const hideShell = useCallback(() => {
    setIsPanelOpen(false);
  }, []);

  const selectLevel0 = useCallback(
    (questionId: DecisionQuestionId | null) => {
      clearTimers();
      setStreamingText(null);
      setIsStreaming(false);

      const isDeselect = questionId === null || questionId === selectionRef.current.level0;
      if (isDeselect) {
        setSelection(EMPTY_SELECTION);
        setDisplayed(EMPTY_SELECTION);
        setIsLoading(false);
        return;
      }

      setSelection({ level0: questionId, level1: null });
      setIsLoading(true);
      schedule(() => {
        setDisplayed({ level0: questionId, level1: null });
        setIsLoading(false);
      }, LEVEL_0_BEAT);
    },
    [clearTimers, schedule],
  );

  const selectLevel1 = useCallback(
    (followUpId: FollowUpId | null) => {
      clearTimers();
      const current = selectionRef.current;
      const isDeselect = followUpId === null || followUpId === current.level1;
      if (isDeselect) {
        setSelection({ ...current, level1: null });
        setDisplayed((shown) => ({ ...shown, level1: null }));
        setIsLoading(false);
        return;
      }

      setSelection({ ...current, level1: followUpId });
      setIsLoading(true);
      schedule(() => {
        setDisplayed((shown) => ({ ...shown, level1: followUpId }));
        setIsLoading(false);
      }, LEVEL_1_BEAT);
    },
    [clearTimers, schedule],
  );

  const backToLevel0 = useCallback(() => {
    clearTimers();
    setSelection(EMPTY_SELECTION);
    setDisplayed(EMPTY_SELECTION);
    setIsLoading(false);
    setStreamingText(null);
    setIsStreaming(false);
  }, [clearTimers]);

  /**
   * Free text is keyword-matched to a question, then the canned answer types out
   * a character at a time before the results land. The typing is the only thing
   * standing in for work the prototype never does.
   */
  const submitSomethingElse = useCallback(
    (text: string) => {
      clearTimers();
      const questionId = matchTextToQuestion(text);
      const response = STREAMING_RESPONSES[questionId];

      setStreamingText('');
      setIsStreaming(true);
      setSelection({ level0: questionId, level1: null });
      setDisplayed(EMPTY_SELECTION);
      setIsLoading(false);

      let charIndex = 0;
      const typeNext = () => {
        if (charIndex < response.length) {
          charIndex += 1;
          setStreamingText(response.slice(0, charIndex));
          schedule(typeNext, CHAR_INTERVAL);
          return;
        }
        setIsStreaming(false);
        schedule(() => {
          setStreamingText(null);
          setDisplayed({ level0: questionId, level1: null });
        }, POST_STREAM_PAUSE);
      };
      typeNext();
    },
    [clearTimers, schedule],
  );

  const question = displayed.level0 ? DECISION_QUESTION_BY_ID[displayed.level0] : null;
  const followUp = getFollowUp(displayed.level0, displayed.level1);

  // Keyed off the displayed answer, not the shell: a dismissed mobile sheet
  // still leaves its narrowing in place. Closing the desktop panel resets
  // `displayed`, which empties this by itself.
  const predicates = useMemo(() => decisionPredicates(question, followUp), [question, followUp]);

  return {
    isPanelOpen,
    togglePanel,
    closePanel,
    hideShell,
    /** What the buyer has clicked — drives the chips. */
    selection,
    /** What the list is showing — drives results. */
    displayed,
    isLoading,
    streamingText,
    isStreaming,
    selectLevel0,
    selectLevel1,
    backToLevel0,
    submitSomethingElse,
    question,
    followUp,
    predicates,
    recommendedCount: resolveRecommendedCount(question, followUp),
    /** True once an answer is narrowing the list, so sort reads "Best Match". */
    hasActiveQuestion: question !== null,
  };
}

export type DecisionTreeState = ReturnType<typeof useDecisionTree>;
