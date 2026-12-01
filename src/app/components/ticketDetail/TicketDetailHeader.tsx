import { ArrowLeft, Check, Columns3, Plus } from 'lucide-react';
import type { LayoutMode } from '../../seatMap/model/types';
import { MAX_COMPARISON } from '../../seatMap/behavior/comparison';

interface TicketDetailHeaderProps {
  seatViewUrl: string;
  sectionLabel: string;
  layoutMode: LayoutMode;
  onBack: () => void;
  /** Comparison model A only — model B adds from the listing card instead. */
  compareEnabled: boolean;
  isCompared: boolean;
  comparedCount: number;
  isComparisonFull: boolean;
  onToggleCompare: () => void;
  onViewComparisons: () => void;
}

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
  compareEnabled,
  isCompared,
  comparedCount,
  isComparisonFull,
  onToggleCompare,
  onViewComparisons,
}: TicketDetailHeaderProps) {
  const isAtCapacity = isComparisonFull && !isCompared;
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

      {compareEnabled && (
        <div className="absolute right-4 top-4 flex items-center gap-2">
          {comparedCount > 0 && (
            <button
              type="button"
              onClick={onViewComparisons}
              aria-label={`View all ${comparedCount} ${comparedCount === 1 ? 'comparison' : 'comparisons'}`}
              title="View all comparisons"
              className={`${CHIP} cursor-pointer bg-white text-ink hover:bg-surface-50`}
            >
              <Columns3 className="h-3.5 w-3.5" />
              {comparedCount}
            </button>
          )}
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
            {isCompared ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            {isCompared ? 'Added' : 'Compare'}
          </button>
        </div>
      )}
    </div>
  );
}
