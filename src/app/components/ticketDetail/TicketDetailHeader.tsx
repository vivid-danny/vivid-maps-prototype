import { Check, Layers, Plus, X } from 'lucide-react';
import { MAX_COMPARISON } from '../../seatMap/behavior/comparison';

interface TicketDetailHeaderProps {
  seatViewUrl: string;
  sectionLabel: string;
  onBack: () => void;
  /** Comparison model A only — model B adds from the listing card instead. */
  compareEnabled: boolean;
  isCompared: boolean;
  comparedCount: number;
  isComparisonFull: boolean;
  onToggleCompare: () => void;
  onViewComparisons: () => void;
}

const PILL = 'flex h-8 items-center gap-1 rounded-full px-3 text-small font-medium transition-colors';

export function TicketDetailHeader({
  seatViewUrl,
  sectionLabel,
  onBack,
  compareEnabled,
  isCompared,
  comparedCount,
  isComparisonFull,
  onToggleCompare,
  onViewComparisons,
}: TicketDetailHeaderProps) {
  const isAtCapacity = isComparisonFull && !isCompared;

  return (
    <div className="relative w-full shrink-0">
      <img
        src={seatViewUrl}
        alt={`View from Section ${sectionLabel}`}
        className="w-full object-cover h-[200px]"
      />
      <button
        onClick={onBack}
        className="absolute top-3 left-3 w-8 h-8 flex items-center justify-center rounded-full bg-black/50 hover:bg-black/70 text-white cursor-pointer transition-colors"
      >
        <X className="w-4 h-4" />
      </button>

      {compareEnabled && (
      <div className="absolute top-3 right-3 flex items-center gap-2">
        {comparedCount > 0 && (
          <button
            type="button"
            onClick={onViewComparisons}
            aria-label={`View all ${comparedCount} ${comparedCount === 1 ? 'comparison' : 'comparisons'}`}
            title="View all comparisons"
            className={`${PILL} cursor-pointer bg-white/90 text-ink hover:bg-white`}
          >
            <Layers className="h-3.5 w-3.5" />
            {comparedCount}
          </button>
        )}
        <button
          type="button"
          onClick={onToggleCompare}
          disabled={isAtCapacity}
          aria-pressed={isCompared}
          title={isAtCapacity ? `You can compare up to ${MAX_COMPARISON} listings` : undefined}
          className={`${PILL} text-white ${
            isCompared
              ? 'bg-[#D63384] hover:bg-[#C22575] active:bg-[#A91D63] cursor-pointer'
              : isAtCapacity
                ? 'bg-black/50 opacity-50 cursor-not-allowed'
                : 'bg-black/50 hover:bg-black/70 cursor-pointer'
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
