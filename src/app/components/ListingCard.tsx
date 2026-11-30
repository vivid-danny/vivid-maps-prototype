import { memo, useState, type CSSProperties } from 'react';
import { Check, Plus } from 'lucide-react';
import type { Listing } from '../seatMap/model/types';
import { useHoverIntent } from './useHoverIntent';
import { useLongPress } from './useLongPress';
import { formatPrice, PERK_LABELS } from '../seatMap/behavior/utils';
import { resolveInteractionState } from '../seatMap/behavior/visualState';
import { MAX_COMPARISON } from '../seatMap/behavior/comparison';
import { MetaLine } from './listingRow/MetaLine';
import { PriceStack } from './listingRow/PriceStack';

/**
 * Production's listing row: an 80px band whose left edge is a zone-colored
 * accent bar, then the seat view, then the text block, then the price lane.
 * The row's border sits on the thumbnail and the two text columns rather than
 * wrapping the whole card, so the accent bar reads as the card's edge.
 */
const CARD_COLORS: Record<string, { bg: string; border: string }> = {
  available: { bg: '#FFFFFF', border: '#D3D3DC' },
  hover:     { bg: '#F6F6FB', border: '#717488' },
  pressed:   { bg: '#F6F6FB', border: '#717488' },
  selected:  { bg: '#F6F6FB', border: '#717488' },
};

/** Width of the slide-in compare button. The row's lanes make room by the same amount. */
const COMPARE_BUTTON_WIDTH = 44;

/**
 * How long the pointer must settle on a card before the compare button slides out.
 * Sweeping the mouse across the list should trigger nothing; this is the dwell that
 * separates "landed here" from "passing through". Retracting is immediate.
 */
const COMPARE_REVEAL_DWELL_MS = 250;

interface ListingCardProps {
  listing: Listing;
  isSelected: boolean;
  isHovered: boolean;
  /** Zone color for the accent bar, or null when the map isn't zone-colored. */
  accentColor: string | null;
  /** Cheapest listing in its section; drives production's green line. */
  isLowestInSection?: boolean;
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
  accentColor,
  isLowestInSection = false,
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

  const state = resolveInteractionState({
    isAvailable: true,
    isSelected,
    isPressed: !disableHover && localPressed,
    isHovered: isHovered || (!disableHover && localHover),
  });
  const colors = CARD_COLORS[state] ?? CARD_COLORS.available!;

  // Desktop reveals only after the pointer has settled on this card (revealDwelled) —
  // never from the isHovered prop, which also goes true from map hover and mobile pole
  // position.
  const showCompareButton = compareEnabled && (disableHover ? isRevealed : revealDwelled);
  const isAtCapacity = isComparisonFull && !isCompared;

  const rowStyle: CSSProperties = {
    backgroundColor: colors.bg,
    // Without an accent bar the row still needs a left edge to close it.
    borderLeft: accentColor ? `6px solid ${accentColor}` : `1px solid ${colors.border}`,
    // The lanes slide right to make room for the compare button. Padding is inside
    // the border box, so the zone accent bar is never covered, and the row's fixed
    // h-20 means the virtualizer (which measures every row) never sees a change.
    ...(compareEnabled ? { paddingLeft: showCompareButton ? COMPARE_BUTTON_WIDTH : 0 } : {}),
  };
  const edgeStyle: CSSProperties = { borderColor: colors.border };

  // The row lives on the meta line now, so the title names the section only.
  const locationLabel = `Section ${listing.sectionLabel}`;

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
      className={`relative flex h-20 cursor-pointer rounded-sm ${
        compareEnabled
          ? 'overflow-hidden select-none [-webkit-touch-callout:none] transition-[background-color,padding-left] duration-[180ms] ease-out'
          : 'transition-colors'
      }`}
      style={rowStyle}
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
            e.stopPropagation(); // the row's onClick opens the detail page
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

      {/* Seat view — a fixed lane so the text block starts on the same line in every row */}
      <div className="h-full w-[100px] shrink-0 border-y" style={edgeStyle}>
        <img
          src={listing.seatViewUrl}
          alt={`View from Section ${listing.sectionLabel}`}
          className="h-full w-full object-cover"
        />
      </div>

      <div className="flex min-w-0 grow items-center overflow-hidden border-y" style={edgeStyle}>
        {/* Fixed three-line block: the title lane stays put whether or not the
            green line is there, which a centered variable-height block breaks. */}
        <div className="flex h-[54px] min-w-0 flex-col pl-2">
          <p className="truncate text-small font-medium text-ink">{locationLabel}</p>
          <MetaLine
            parts={[
              listing.rowNumber === null ? null : { text: `Row ${listing.rowNumber}`, bold: true },
              {
                text: `${listing.quantityAvailable} ${listing.quantityAvailable === 1 ? 'ticket' : 'tickets'}`,
              },
              ...listing.perks.map((perk) => ({ text: PERK_LABELS[perk] })),
            ]}
          />
          {isLowestInSection && (
            <p className="truncate text-caption font-medium text-[#008442]">
              Lowest Price in Section
            </p>
          )}
        </div>
      </div>

      <PriceStack
        price={formatPrice(listing.price)}
        dealScore={listing.dealScore}
        borderColor={colors.border}
      />
    </div>
  );
}

export const ListingCard = memo(ListingCardInner);
