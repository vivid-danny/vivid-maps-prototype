import { SelectChevron } from '../../components/chrome/Icon';
import type { Filters, SortBy } from '../types';

const CHIP =
  'relative flex min-h-8 min-w-0 flex-1 items-center justify-center gap-1 rounded border border-line bg-white px-3 py-1 text-small text-ink has-[:focus-visible]:ring-1 has-[:focus-visible]:ring-[#D63384]';

export const PRICE_RANGES: Array<{ label: string; min: number; max: number }> = [
  { label: 'Any price', min: 0, max: Number.MAX_SAFE_INTEGER },
  { label: '$167 – $400', min: 16_700, max: 40_000 },
  { label: '$400 – $900', min: 40_000, max: 90_000 },
  { label: '$900+', min: 90_000, max: Number.MAX_SAFE_INTEGER },
];

interface ZoneFiltersProps {
  filters: Filters;
  priceRangeIndex: number;
  onQuantityChange: (quantity: number) => void;
  onPriceRangeChange: (index: number) => void;
  variant?: 'desktop' | 'mobile';
  /** Mobile only: sort rides the filter bar instead of a header row. */
  sortBy?: SortBy;
  onSortByChange?: (sortBy: SortBy) => void;
}

/**
 * Mobile has no header row to put sort in, so it leads the filter bar as an
 * icon-only button, as production does. The native select sits transparently
 * over it, matching how every other chip here works.
 */
function SortChip({
  sortBy,
  onSortByChange,
}: {
  sortBy: SortBy;
  onSortByChange: (sortBy: SortBy) => void;
}) {
  return (
    <div className="relative flex h-8 w-9 shrink-0 items-center justify-center rounded border border-line bg-white has-[:focus-visible]:ring-1 has-[:focus-visible]:ring-[#D63384]">
      {/* The decreasing-bars glyph production uses here, not the up/down
          arrows the desktop sort label pairs with. */}
      <img
        src="/icons/filter.svg"
        alt=""
        aria-hidden
        draggable={false}
        className="h-[14px] w-[14px]"
      />
      <select
        aria-label="Sort listings"
        value={sortBy}
        onChange={(event) => onSortByChange(event.target.value as SortBy)}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      >
        <option value="price">Lowest Price</option>
        <option value="dealScore">Deal Score</option>
      </select>
    </div>
  );
}

/** Quantity and price range. Both apply to Tier 1 and Tier 2 alike. */
export function ZoneFilters({
  filters,
  priceRangeIndex,
  onQuantityChange,
  onPriceRangeChange,
  variant = 'desktop',
  sortBy,
  onSortByChange,
}: ZoneFiltersProps) {
  const isMobile = variant === 'mobile';
  return (
    <div className={`flex h-8 items-center gap-2 ${isMobile ? 'no-scrollbar overflow-x-auto' : ''}`}>
      {isMobile && sortBy && onSortByChange && (
        <SortChip sortBy={sortBy} onSortByChange={onSortByChange} />
      )}
      <div className={CHIP}>
        <span className="truncate">{PRICE_RANGES[priceRangeIndex]!.label}</span>
        <SelectChevron />
        <select
          aria-label="Price range"
          value={priceRangeIndex}
          onChange={(event) => onPriceRangeChange(Number(event.target.value))}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        >
          {PRICE_RANGES.map((range, index) => (
            <option key={range.label} value={index}>
              {range.label}
            </option>
          ))}
        </select>
      </div>

      <div className={CHIP}>
        <span className="truncate">
          {filters.quantity} {filters.quantity === 1 ? 'Ticket' : 'Tickets'}
        </span>
        <SelectChevron />
        <select
          aria-label="Ticket quantity"
          value={filters.quantity}
          onChange={(event) => onQuantityChange(Number(event.target.value))}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        >
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <option key={n} value={n}>
              {n} {n === 1 ? 'Ticket' : 'Tickets'}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
