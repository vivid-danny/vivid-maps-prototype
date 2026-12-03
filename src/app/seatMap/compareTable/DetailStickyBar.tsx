import { MAX_COMPARISON } from '../behavior/comparison';

interface DetailStickyBarProps {
  isSaved: boolean;
  /** The comparison set is full and this listing is not in it. */
  isAtCapacity: boolean;
  onToggleSave: () => void;
  onCheckout: () => void;
}

const BUTTON = 'h-12 flex-1 rounded-[4px] text-body font-medium transition-colors';

/**
 * Model C's detail actions as a committed bar rather than chips on the photo:
 * Save to compare (outline) beside Checkout (filled), equal widths. Checkout is
 * inert, as in the existing detail. A saved listing never disables its button
 * even when the set is full, because tapping it removes rather than adds. The
 * disabled look is spelled out conditionally instead of with a `disabled:`
 * variant, so the markup carries the word only when the attribute is really set.
 */
export function DetailStickyBar({ isSaved, isAtCapacity, onToggleSave, onCheckout }: DetailStickyBarProps) {
  const isBlocked = isAtCapacity && !isSaved;

  return (
    <div className="flex items-center gap-2 border-t border-line bg-white px-4 py-3">
      <button
        type="button"
        onClick={onToggleSave}
        disabled={isBlocked}
        aria-pressed={isSaved}
        title={isBlocked ? `You can compare up to ${MAX_COMPARISON} listings` : undefined}
        className={`${BUTTON} border border-[#CE3197] bg-white text-[#CE3197] ${
          isBlocked ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:bg-[#CE3197]/5'
        }`}
      >
        {isSaved ? 'Saved' : 'Save to compare'}
      </button>
      <button
        type="button"
        onClick={onCheckout}
        className={`${BUTTON} cursor-pointer bg-[#CE3197] text-white hover:bg-[#B72A86] active:bg-[#A02475]`}
      >
        Checkout
      </button>
    </div>
  );
}
