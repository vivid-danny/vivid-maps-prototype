import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Columns3, Plus } from 'lucide-react';
import type { LayoutMode } from '../../seatMap/model/types';
import { MAX_COMPARISON } from '../../seatMap/behavior/comparison';

interface TicketDetailHeaderProps {
  seatViewUrl: string;
  sectionLabel: string;
  layoutMode: LayoutMode;
  onBack: () => void;
  /** Models A and C's save-to-compare affordance. Hidden under model B and off. */
  showCompare?: boolean;
  isCompared: boolean;
  comparedCount: number;
  isComparisonFull: boolean;
  onToggleCompare: () => void;
  onViewComparisons: () => void;
}

/** Keep in step with the .compare-tray-chip-- animations in styles/index.css. */
const COMPARE_TRAY_CHIP_MS = 300;

/**
 * Production floats these controls on the photo as white chips: 32px tall, 8px
 * radius, ink glyph, with the Shadow-Border elevation so they hold against any
 * seat view.
 */
const CHIP =
  'flex h-8 items-center gap-1 rounded-[4px] px-3 text-small font-medium shadow-[0_1px_3px_rgba(0,0,0,0.05),0_1px_2px_-1px_rgba(0,0,0,0.08),0_0_0_1px_rgba(0,0,0,0.06)] transition-colors';

export function TicketDetailHeader({
  seatViewUrl,
  sectionLabel,
  layoutMode,
  onBack,
  showCompare = true,
  isCompared,
  comparedCount,
  isComparisonFull,
  onToggleCompare,
  onViewComparisons,
}: TicketDetailHeaderProps) {
  const isAtCapacity = isComparisonFull && !isCompared;
  // The tray chip has to outlive its own count to animate away, so it keeps the
  // last non-zero count to label itself with while it slides back under Compare.
  const [trayPhase, setTrayPhase] = useState<'absent' | 'entering' | 'open' | 'exiting'>(
    comparedCount > 0 ? 'open' : 'absent',
  );
  const lastTrayCount = useRef(comparedCount);
  if (comparedCount > 0) lastTrayCount.current = comparedCount;

  useEffect(() => {
    if (comparedCount > 0) {
      setTrayPhase((phase) => (phase === 'absent' || phase === 'exiting' ? 'entering' : phase));
      return;
    }
    setTrayPhase((phase) => (phase === 'absent' ? phase : 'exiting'));
  }, [comparedCount]);

  useEffect(() => {
    if (trayPhase !== 'entering' && trayPhase !== 'exiting') return;
    const settled = trayPhase === 'entering' ? 'open' : 'absent';
    const timer = window.setTimeout(() => setTrayPhase(settled), COMPARE_TRAY_CHIP_MS);
    return () => window.clearTimeout(timer);
  }, [trayPhase]);

  const trayCount = comparedCount > 0 ? comparedCount : lastTrayCount.current;
  // 288 is the production height at 375 wide; the desktop panel is narrower, so
  // the same photo there would eat the fold.
  const photoHeight = layoutMode === 'mobile' ? 288 : 220;

  return (
    <div className="relative w-full shrink-0">
      <img
        src={seatViewUrl}
        alt={`View from Section ${sectionLabel}`}
        className="w-full object-cover"
        style={{ height: photoHeight }}
      />
      <button
        type="button"
        onClick={onBack}
        aria-label="Back to listings"
        className={`absolute left-4 top-4 flex h-8 w-8 cursor-pointer items-center justify-center rounded-[4px] bg-white text-ink shadow-[0_1px_3px_rgba(0,0,0,0.05),0_1px_2px_-1px_rgba(0,0,0,0.08),0_0_0_1px_rgba(0,0,0,0.06)] transition-colors hover:bg-surface-50`}
      >
        <ArrowLeft className="h-4 w-4" />
      </button>

      <div className="absolute right-4 top-4 flex items-center gap-2">
        {showCompare && trayPhase !== 'absent' && (
          <button
            type="button"
            onClick={onViewComparisons}
            aria-label={`View all ${trayCount} ${trayCount === 1 ? 'comparison' : 'comparisons'}`}
            aria-hidden={trayPhase === 'exiting'}
            title="View all comparisons"
            className={`${CHIP} cursor-pointer bg-white text-ink hover:bg-surface-50 ${
              trayPhase === 'entering'
                ? 'compare-tray-chip--entering'
                : trayPhase === 'exiting'
                  ? 'compare-tray-chip--exiting'
                  : ''
            }`}
          >
            <Columns3 className="h-3.5 w-3.5" />
            {trayCount}
          </button>
        )}
        {showCompare && (
        <button
          type="button"
          onClick={onToggleCompare}
          disabled={isAtCapacity}
          aria-pressed={isCompared}
          title={isAtCapacity ? `You can compare up to ${MAX_COMPARISON} listings` : undefined}
          className={`${CHIP} ${
            isCompared
              ? 'cursor-pointer bg-[#CE3197] text-white hover:bg-[#B72A86] active:bg-[#A02475]'
              : isAtCapacity
                ? 'cursor-not-allowed bg-white text-ink-muted opacity-70'
                : 'cursor-pointer bg-white text-ink hover:bg-surface-50'
          }`}
        >
          <span className="relative h-3.5 w-3.5 shrink-0">
            <Plus
              className={`compare-chip-glyph absolute inset-0 h-3.5 w-3.5 ${
                isCompared ? 'scale-50 opacity-0' : 'scale-100 opacity-100'
              }`}
            />
            <Check
              className={`compare-chip-glyph absolute inset-0 h-3.5 w-3.5 ${
                isCompared ? 'scale-100 opacity-100' : 'scale-50 opacity-0'
              }`}
            />
          </span>
          {/* Both labels stay mounted to morph, so the collapsed one is hidden
              from assistive tech — otherwise the button reads "Added Compare". */}
          <span className="flex">
            <span
              className={`compare-chip-label ${isCompared ? 'compare-chip-label--shown' : ''}`}
              aria-hidden={!isCompared}
            >
              <span>Added</span>
            </span>
            <span
              className={`compare-chip-label ${isCompared ? '' : 'compare-chip-label--shown'}`}
              aria-hidden={isCompared}
            >
              <span>Compare</span>
            </span>
          </span>
        </button>
        )}
      </div>
    </div>
  );
}
