import { ArrowLeft, Bookmark } from 'lucide-react';
import type { LayoutMode } from '../../seatMap/model/types';
import { MAX_COMPARISON } from '../../seatMap/behavior/comparison';

interface TicketDetailHeaderProps {
  seatViewUrl: string;
  sectionLabel: string;
  layoutMode: LayoutMode;
  onBack: () => void;
  /** The save-to-compare affordance. Hidden under `off`, which has no comparison. */
  showCompare?: boolean;
  isCompared: boolean;
  isComparisonFull: boolean;
  onToggleCompare: () => void;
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
  showCompare = true,
  isCompared,
  isComparisonFull,
  onToggleCompare,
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

      <div className="absolute right-4 top-4 flex items-center gap-2">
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
          {/* A bookmark, outline to filled — the same save language model C's
              rail card and expanded card use, so the gesture reads the same
              wherever the buyer saves from. */}
          <span className="relative h-3.5 w-3.5 shrink-0">
            <Bookmark
              className={`compare-chip-glyph absolute inset-0 h-3.5 w-3.5 ${
                isCompared ? 'scale-50 opacity-0' : 'scale-100 opacity-100'
              }`}
              fill="none"
            />
            <Bookmark
              className={`compare-chip-glyph absolute inset-0 h-3.5 w-3.5 ${
                isCompared ? 'scale-100 opacity-100' : 'scale-50 opacity-0'
              }`}
              fill="currentColor"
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
