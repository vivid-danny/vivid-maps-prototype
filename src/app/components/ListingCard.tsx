import { memo, useState, type CSSProperties } from 'react';
import { Check, Plus } from 'lucide-react';
import type { Listing } from '../seatMap/model/types';
import { useHoverIntent } from './useHoverIntent';
import { useLongPress } from './useLongPress';
import { formatPrice, PERK_LABELS } from '../seatMap/behavior/utils';
import { resolveInteractionState } from '../seatMap/behavior/visualState';
import { MAX_COMPARISON } from '../seatMap/behavior/comparison';

const LISTING_CARD_PADDING = { top: 8, right: 16, bottom: 8, left: 8 };

/** Width of the slide-in compare button. Content shifts right by the same amount. */
const COMPARE_BUTTON_WIDTH = 44;

/**
 * How long the pointer must settle on a card before the compare button slides out.
 * Sweeping the mouse across the list should trigger nothing; this is the dwell that
 * separates "landed here" from "passing through". Retracting is immediate.
 */
const COMPARE_REVEAL_DWELL_MS = 250;

const CARD_COLORS = {
  default:  { bg: '#FFFFFF', border: '#E0DCE3' },
  hover:    { bg: '#F6F6FB', border: '#717488' },
  pressed:  { bg: '#F6F6FB', border: '#717488' },
  selected: { bg: '#F6F6FB', border: '#717488' },
};

interface ListingCardProps {
  listing: Listing;
  isSelected: boolean;
  isHovered: boolean;
  onClick: (listing: Listing) => void;
  onHover: (listing: Listing | null) => void;
  disableHover?: boolean;
  /** Comparison model B: show the slide-in "add to comparison" button. */
  compareEnabled?: boolean;
  isCompared?: boolean;
  isComparisonFull?: boolean;
  /** Stable callback — the card supplies its own listingId so memo isn't defeated. */
  onToggleCompare?: (listingId: string) => void;
  /** Mobile: this card's button is revealed (owned by ListingsPanel, one at a time). */
  isRevealed?: boolean;
  onLongPress?: (listingId: string) => void;
}

function ListingCardInner({
  listing,
  isSelected,
  isHovered,
  onClick,
  onHover,
  disableHover = false,
  compareEnabled = false,
  isCompared = false,
  isComparisonFull = false,
  onToggleCompare,
  isRevealed = false,
  onLongPress,
}: ListingCardProps) {
  const hoverIntent = useHoverIntent<Listing | null>(disableHover ? undefined : onHover, null);
  const [localHover, setLocalHover] = useState(false);
  const [localPressed, setLocalPressed] = useState(false);

  // The reveal gets its own dwell, separate from the card's own hover highlight —
  // the highlight stays immediate, only the button waits for the pointer to settle.
  const [revealDwelled, setRevealDwelled] = useState(false);
  const revealIntent = useHoverIntent<boolean>(
    compareEnabled && !disableHover ? setRevealDwelled : undefined,
    false,
    COMPARE_REVEAL_DWELL_MS,
  );

  // Long press is the mobile equivalent of hover. Only armed in model B on touch.
  const longPress = useLongPress(
    compareEnabled && disableHover && onLongPress
      ? () => onLongPress(listing.listingId)
      : undefined,
  );

  const handleMouseEnter = () => {
    setLocalHover(true);
    hoverIntent.enter(listing);
    revealIntent.enter(true);
  };

  const handleMouseLeave = () => {
    setLocalHover(false);
    setLocalPressed(false);
    hoverIntent.leave();
    revealIntent.leave();
    setRevealDwelled(false); // retract immediately, even mid-dwell
  };

  const cardBase = 'flex items-center justify-between rounded-md border cursor-pointer transition-colors ';
  let cardClass = cardBase;
  if (compareEnabled) {
    cardClass += 'relative overflow-hidden select-none [-webkit-touch-callout:none] ';
  }
  const paddingStyle = {
    paddingTop: LISTING_CARD_PADDING.top,
    paddingRight: LISTING_CARD_PADDING.right,
    paddingBottom: LISTING_CARD_PADDING.bottom,
    paddingLeft: LISTING_CARD_PADDING.left,
  };

  const state = resolveInteractionState({
    isAvailable: true,
    isSelected,
    isPressed: !disableHover && localPressed,
    isHovered: isHovered || (!disableHover && localHover),
  });
  const colors = state === 'available' ? CARD_COLORS.default : CARD_COLORS[state];
  const cardStyle: CSSProperties = {
    ...paddingStyle,
    backgroundColor: colors.bg,
    borderColor: colors.border,
  };

  const locationLabel = listing.rowNumber === null
    ? `Section ${listing.sectionLabel}`
    : `Section ${listing.sectionLabel}, Row ${listing.rowNumber}`;

  // Desktop reveals only after the pointer has settled on this card (revealDwelled) —
  // never from the isHovered prop, which also goes true from map hover and mobile pole
  // position.
  const showCompareButton = compareEnabled && (disableHover ? isRevealed : revealDwelled);
  const isAtCapacity = isComparisonFull && !isCompared;

  // The reveal must stay height-neutral: the virtualizer measures every row with a
  // ResizeObserver, so a height change here re-measures and shifts every row below.
  const contentShift: CSSProperties = compareEnabled
    ? {
      transform: showCompareButton ? `translateX(${COMPARE_BUTTON_WIDTH}px)` : 'translateX(0)',
      transition: 'transform 180ms cubic-bezier(0.215, 0.61, 0.355, 1)',
    }
    : {};

  return (
    <div
      onClick={() => {
        if (longPress.consumeClick()) return; // swallow the click after a long press
        onClick(listing);
      }}
      onMouseEnter={disableHover ? undefined : handleMouseEnter}
      onMouseLeave={disableHover ? undefined : handleMouseLeave}
      onMouseDown={disableHover ? undefined : () => setLocalPressed(true)}
      onMouseUp={disableHover ? undefined : () => setLocalPressed(false)}
      onTouchStart={compareEnabled ? longPress.onTouchStart : undefined}
      onTouchMove={compareEnabled ? longPress.onTouchMove : undefined}
      onTouchEnd={compareEnabled ? longPress.onTouchEnd : undefined}
      onTouchCancel={compareEnabled ? longPress.onTouchCancel : undefined}
      className={cardClass}
      style={cardStyle}
    >
      {compareEnabled && onToggleCompare && (
        <button
          type="button"
          tabIndex={showCompareButton ? 0 : -1}
          aria-hidden={!showCompareButton}
          disabled={isAtCapacity}
          aria-pressed={isCompared}
          aria-label={`${isCompared ? 'Remove' : 'Add'} ${locationLabel} ${isCompared ? 'from' : 'to'} comparison`}
          title={isAtCapacity ? `You can compare up to ${MAX_COMPARISON} listings` : undefined}
          onClick={(e) => {
            e.stopPropagation(); // the root div's onClick opens the detail page
            onToggleCompare(listing.listingId);
          }}
          className={`absolute inset-y-0 left-0 flex items-center justify-center text-white transition-transform duration-[180ms] ease-out ${
            showCompareButton ? 'translate-x-0' : '-translate-x-full'
          } ${
            isCompared
              ? 'bg-[#D63384] hover:bg-[#C22575]'
              : isAtCapacity
                ? 'cursor-not-allowed bg-ink-muted opacity-60'
                : 'cursor-pointer bg-ink hover:bg-ink-secondary'
          }`}
          style={{ width: COMPARE_BUTTON_WIDTH }}
        >
          {isCompared ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
        </button>
      )}

      {/* Left side: Image + Section, Row, Tickets, Perks */}
      <div className="flex items-center gap-4 min-w-0" style={contentShift}>
        <img
          src={listing.seatViewUrl}
          alt={`View from Section ${listing.sectionLabel}`}
          className="w-18 h-18 rounded-sm object-cover flex-shrink-0"
        />
        <div className="flex flex-col gap-0.5 min-w-0">
          <span className="text-sm font-medium text-gray-900">
            {locationLabel}
          </span>
          <span className="text-sm text-gray-500">
            {listing.quantityAvailable} {listing.quantityAvailable === 1 ? 'ticket' : 'tickets'}
          </span>
          {(listing.dealScore >= 6 || listing.perks.length > 0) && (
            <div className="flex flex-wrap gap-1 mt-2">
              {listing.dealScore >= 6 && (
                <span
                  className="text-[12px] leading-tight px-1.5 py-0.5 rounded font-bold"
                  style={{ backgroundColor: 'oklch(92% 0.07 145)', color: 'oklch(35% 0.12 145)' }}
                >
                  {listing.dealScore.toFixed(1)}
                </span>
              )}
              {listing.perks.map((perk) => (
                <span
                  key={perk}
                  className="text-[12px] leading-tight px-1.5 py-0.5 rounded"
                  style={{ backgroundColor: 'oklch(95% 0.008 320)', color: 'oklch(48% 0.015 320)' }}
                >
                  {PERK_LABELS[perk]}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right side: Price */}
      <div className="flex shrink-0 flex-col items-end">
        <div className="text-xl font-bold text-gray-900">
          {formatPrice(listing.price)} <span className="text-sm font-normal text-gray-500">ea.</span>
        </div>
        <span className="text-small font-normal text-ink-secondary">Fees Incl.</span>
      </div>
    </div>
  );
}

export const ListingCard = memo(ListingCardInner);
