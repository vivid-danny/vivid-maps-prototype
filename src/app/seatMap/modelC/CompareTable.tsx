import { useCallback, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import type { LayoutMode, Listing } from '../model/types';
import { formatPrice } from '../behavior/utils';
import { DealScorePill } from '../../components/listingRow/DealScorePill';
import { MetaLine } from '../../components/listingRow/MetaLine';
import { COMPARE_ROW_KEYS, COMPARE_ROW_LABELS, compareRows, type CompareRowValue } from './compareRows';

export interface CompareTableProps {
  listings: Listing[];
  /** sectionId -> zone color, so a column's accent matches its listing row. */
  zoneColorBySectionId: Map<string, string>;
  layoutMode: LayoutMode;
  onRemove: (listingId: string) => void;
  /** Opens the listing's ticket detail. */
  onView: (listing: Listing) => void;
}

/**
 * Model C's comparison surface: one pinned column of attribute labels and one
 * scrolling column per listing, so attributes line up across listings and can be
 * read down a row instead of held in the head. That alignment is the whole bet,
 * which is why:
 *
 * - every column is built from `COMPARE_ROW_KEYS`, so a listing that lacks a
 *   value yields an em-dash rather than a missing row (see `compareRows.ts`);
 * - columns keep their intrinsic width and the table scrolls, exactly as the
 *   filter chip row does behind `ScrollRow`. A column that shortened "Mobile
 *   Ticket Transfer" would lose the comparison it exists to make.
 */

/** Fixed, never shared-down. Mobile gets the wider column — fewer fit anyway. */
const COLUMN_WIDTH: Record<LayoutMode, number> = { desktop: 200, mobile: 240 };
/**
 * Includes `LABEL_INSET` on each side, so the text keeps its own room.
 *
 * Sized to the longest label ("View Score", ~68px at
 * `text-caption font-medium`) plus the gutter — no wider. Every pixel here is
 * taken from the listing columns beside it, and the labels are the one thing in
 * the table that is read once rather than compared.
 */
const LABEL_WIDTH: Record<LayoutMode, number> = { desktop: 120, mobile: 112 };

/** The label column's gutter. Flush to the surface's edge the labels read clipped. */
const LABEL_INSET = 'pl-4 pr-2';

/** Production's CTA heights, as the ticket detail uses them. */
const CTA = 'h-9 w-full cursor-pointer rounded-[4px] text-small font-medium transition-colors';

/**
 * The foot of the pinned column, matching the CTA stack beside it exactly:
 * `py-3` (12 + 12) around two `h-9` buttons with a `gap-1.5` between them.
 *
 * It has to be exact. The pinned column is `self-start`, so its height is its
 * own content — one pixel short and the Checkout / View-Details buttons of a
 * scrolled column show through underneath the labels.
 */
const CTA_STACK_HEIGHT = 12 + 36 + 6 + 36 + 12;

function CellValue({ value }: { value: CompareRowValue }) {
  if (value.kind === 'absent') {
    return <span className="text-ink-muted">—</span>;
  }
  if (value.kind === 'bool') {
    // Pink, not green: green already means "Lowest Price in Section" on the
    // listing card, and DESIGN.md's second principle is that color carries
    // meaning rather than decoration.
    return value.value ? (
      <Check className="h-4 w-4 text-[#CE3197]" strokeWidth={2.5} aria-label="Yes" />
    ) : (
      <span className="text-ink-muted">—</span>
    );
  }
  return <span className="text-ink">{value.text}</span>;
}

export function CompareTable({
  listings,
  zoneColorBySectionId,
  layoutMode,
  onRemove,
  onView,
}: CompareTableProps) {
  const columnWidth = COLUMN_WIDTH[layoutMode];
  const labelWidth = LABEL_WIDTH[layoutMode];

  // The pinned column only earns a shadow once there is something scrolled
  // underneath it — otherwise the shadow reads as a stray rule down the table.
  const [isScrolled, setIsScrolled] = useState(false);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const handleScroll = useCallback(() => {
    const left = scrollerRef.current?.scrollLeft ?? 0;
    setIsScrolled(left > 0);
  }, []);

  const rowsByListing = listings.map((listing) => compareRows(listing));

  // `self-start`, not the flex default: a stretched item takes the *container's*
  // cross size, and this table is taller than the surface it scrolls inside. At
  // that height the white ran out partway down and the scrolled columns showed
  // through the labels. Sized to its own content it covers the full table.
  const pinnedClass = `sticky left-0 z-10 shrink-0 self-start bg-white ${
    isScrolled ? 'shadow-[2px_0_4px_rgba(4,9,44,0.06)]' : ''
  }`;

  // `scrollPaddingLeft` is what makes the snap usable: a column's
  // `scrollSnapAlign: 'start'` aligns to the *scrollport's* start edge, which sits
  // at scrollLeft 0 — underneath the pinned label column. Without the padding every
  // snap parked a listing column behind the labels, so a short drag swallowed the
  // column it was meant to bring into view. Inset by the label width, a column
  // snaps flush to the pinned column's right edge; a deliberate scroll past that
  // still slides it under, which is what the pinning is for.
  const scrollerStyle = { scrollSnapType: 'x proximity', scrollPaddingLeft: labelWidth };

  return (
    <div
      ref={scrollerRef}
      onScroll={handleScroll}
      className="scroll-gutter relative flex min-h-0 flex-1 overflow-auto"
      style={scrollerStyle}
    >
      {/* Pinned label column: the heads cell is blank, then one cell per row key,
          then a blank foot aligning with the CTA stack. */}
      <div className={pinnedClass} style={{ width: labelWidth }}>
        <div className="border-b border-line-thin bg-white" style={{ height: 150 }} />
        {COMPARE_ROW_KEYS.map((key) => (
          <div
            key={key}
            className={`flex h-11 items-center border-b border-line-thin ${LABEL_INSET} text-caption font-medium text-ink-secondary`}
          >
            {COMPARE_ROW_LABELS[key]}
          </div>
        ))}
        <div style={{ height: CTA_STACK_HEIGHT }} />
      </div>

      {listings.map((listing, columnIndex) => {
        const accentColor = zoneColorBySectionId.get(listing.sectionId) ?? null;
        return (
          <div
            key={listing.listingId}
            className="shrink-0 border-r border-line-thin"
            style={{ width: columnWidth, scrollSnapAlign: 'start' }}
          >
            {/* Column head. Deliberately *not* sticky: only the label column is
                pinned, and it is pinned horizontally. A head that stayed while
                the rows scrolled under it put a second frozen edge in a surface
                that is already pinned on one axis. */}
            <div className="border-b border-line-thin bg-white" style={{ height: 150 }}>
              <div className="relative h-[72px] w-full">
                <img
                  src={listing.seatViewUrl}
                  alt={`View from Section ${listing.sectionLabel}`}
                  className="h-full w-full object-cover"
                />
                {accentColor && (
                  <span
                    aria-hidden
                    className="absolute inset-x-0 bottom-0 h-1"
                    style={{ backgroundColor: accentColor }}
                  />
                )}
                <button
                  type="button"
                  onClick={() => onRemove(listing.listingId)}
                  aria-label={`Remove Section ${listing.sectionLabel} from comparison`}
                  className="absolute right-1 top-1 flex h-6 w-6 cursor-pointer items-center justify-center rounded-[4px] bg-white/90 text-ink shadow-[0_1px_3px_rgba(4,9,44,0.08)] backdrop-blur-sm transition-colors hover:bg-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex flex-col gap-0.5 px-2 pt-1.5">
                <p className="truncate text-small font-medium text-ink">
                  Section {listing.sectionLabel}
                </p>
                <MetaLine
                  parts={[
                    listing.rowNumber === null ? null : { text: `Row ${listing.rowNumber}` },
                    {
                      text: `${listing.quantityAvailable} ${
                        listing.quantityAvailable === 1 ? 'ticket' : 'tickets'
                      }`,
                    },
                  ]}
                />
                <div className="flex items-center gap-1.5">
                  <span className="text-small font-bold text-ink">{formatPrice(listing.price)}</span>
                  <DealScorePill score={listing.dealScore} />
                </div>
              </div>
            </div>

            {rowsByListing[columnIndex]!.map((row) => (
              <div
                key={row.key}
                data-compare-cell={row.key}
                className="flex h-11 items-center border-b border-line-thin px-2 text-caption"
              >
                <CellValue value={row.value} />
              </div>
            ))}

            <div className="flex flex-col gap-1.5 px-2 py-3">
              <button
                type="button"
                className={`${CTA} bg-[#CE3197] text-white hover:bg-[#B72A86] active:bg-[#A02475]`}
              >
                Checkout
              </button>
              <button
                type="button"
                onClick={() => onView(listing)}
                className={`${CTA} border border-line bg-white text-ink hover:bg-surface-50`}
              >
                View Details
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
