import type { LayoutMode, Listing } from '../model/types';
import type { SectionManifestEntry } from '../maplibre/useVenueManifest';
import { DealScorePill } from '../../components/listingRow/DealScorePill';
import { VenueMiniPlan } from './VenueMiniPlan';
import { recommendedListingId } from './recommended';
import { COMPARE_ROWS, compareCell, type CompareCell } from './rows';

const LABEL_COL = '148px';
const LISTING_COL = '176px';
// On a phone 96 + 2 x 136 = 368 fits a 375px sheet, so two columns show beside the
// pinned label; the desktop widths would show one column and a sliver.
const MOBILE_LABEL_COL = '96px';
const MOBILE_LISTING_COL = '136px';
const HAIRLINE = 'border-[#E4E4EE]';

interface ComparisonTableProps {
  listings: Listing[];
  eventDate: string;
  sectionCenters: Map<string, SectionManifestEntry>;
  /** sectionId -> zone color, same map the listings panel uses. */
  zoneColorBySectionId: Map<string, string>;
  onSelectListing: (listing: Listing) => void;
  /** Narrows the columns on mobile so two listings show at once. Defaults to desktop widths. */
  layoutMode?: LayoutMode;
}

/**
 * A spec table: attributes down a pinned left column, one scrollable column per
 * saved listing, so differences line up and can be read across.
 */
export function ComparisonTable({
  listings,
  eventDate,
  sectionCenters,
  zoneColorBySectionId,
  onSelectListing,
  layoutMode,
}: ComparisonTableProps) {
  const recommendedId = recommendedListingId(listings);
  const isMobile = layoutMode === 'mobile';

  function renderCell(cell: CompareCell, listing: Listing) {
    switch (cell.kind) {
      case 'seatView':
        return (
          <button
            type="button"
            onClick={() => onSelectListing(listing)}
            className="block h-24 w-full overflow-hidden rounded-sm bg-[#E4E4EE]"
          >
            {cell.url && <img src={cell.url} alt={cell.alt} className="h-full w-full object-cover" />}
          </button>
        );
      case 'miniPlan':
        return (
          <VenueMiniPlan
            sectionId={cell.sectionId}
            sectionCenters={sectionCenters}
            highlightColor={zoneColorBySectionId.get(cell.sectionId) ?? null}
            className="h-24 w-24"
          />
        );
      case 'price':
        return (
          <span className="flex flex-col">
            <span className="whitespace-nowrap text-small text-ink-secondary">Fees Incl.</span>
            <span className="whitespace-nowrap text-body font-bold text-ink">
              {cell.amount}
              <span className="text-footnote font-bold text-ink-muted"> ea</span>
            </span>
          </span>
        );
      case 'dealScore':
        return <DealScorePill score={cell.score} />;
      case 'check':
        return cell.on ? (
          <svg viewBox="0 0 16 16" className="h-4 w-4 text-ink" role="img" aria-label="Yes">
            <path d="M3 8.5l3.2 3.2L13 4.8" fill="none" stroke="currentColor" strokeWidth="1.8" />
          </svg>
        ) : (
          <span className="text-ink-muted" aria-label="No">—</span>
        );
      case 'text':
        return <span className="text-body text-ink">{cell.value}</span>;
    }
  }

  return (
    <div className="overflow-x-auto">
      <div
        className="grid w-max min-w-full"
        style={
          {
            '--compare-label-col': isMobile ? MOBILE_LABEL_COL : LABEL_COL,
            '--compare-col': isMobile ? MOBILE_LISTING_COL : LISTING_COL,
            gridTemplateColumns: `var(--compare-label-col) repeat(${listings.length}, var(--compare-col))`,
          } as React.CSSProperties
        }
      >
        <div className="sticky left-0 z-10 bg-white" />
        {listings.map((listing) => (
          <div key={listing.listingId} className="flex h-6 items-end px-3">
            {listing.listingId === recommendedId && (
              <span className="rounded-[2px] bg-ink px-1.5 py-0.5 text-caption font-medium leading-none text-white">
                Recommended
              </span>
            )}
          </div>
        ))}
        {COMPARE_ROWS.map((row) => [
          <div
            key={`${row.key}-label`}
            className={`sticky left-0 z-10 flex items-center border-r border-t bg-white px-3 py-3 text-small font-medium text-ink-secondary ${HAIRLINE}`}
          >
            {row.label}
          </div>,
          ...listings.map((listing) => (
            <div
              key={`${row.key}-${listing.listingId}`}
              className={`flex items-center border-t px-3 py-3 ${HAIRLINE}`}
            >
              {renderCell(compareCell(row.key, listing, eventDate), listing)}
            </div>
          )),
        ])}
      </div>
    </div>
  );
}
