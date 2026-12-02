import { ChipSelect, type SelectOption } from '../../components/chrome/Select';
import type { Filters, SortBy } from '../types';

const CHIP =
  'relative flex min-h-8 min-w-0 flex-1 cursor-pointer items-center justify-center gap-1 rounded border border-line bg-white px-3 py-1 text-small text-ink focus-visible:ring-1 focus-visible:ring-[#D63384]';

export const PRICE_RANGES: Array<{ label: string; min: number; max: number }> = [
  { label: 'Any price', min: 0, max: Number.MAX_SAFE_INTEGER },
  { label: '$167 – $400', min: 16_700, max: 40_000 },
  { label: '$400 – $900', min: 40_000, max: 90_000 },
  { label: '$900+', min: 90_000, max: Number.MAX_SAFE_INTEGER },
];

const SORT_OPTIONS: ReadonlyArray<SelectOption<SortBy>> = [
  { value: 'price', label: 'Lowest Price' },
  { value: 'dealScore', label: 'Deal Score' },
];

const PRICE_OPTIONS: ReadonlyArray<SelectOption<number>> = PRICE_RANGES.map((range, index) => ({
  value: index,
  label: range.label,
}));

const QUANTITY_OPTIONS: ReadonlyArray<SelectOption<number>> = [1, 2, 3, 4, 5, 6].map((n) => ({
  value: n,
  label: `${n} ${n === 1 ? 'Ticket' : 'Tickets'}`,
}));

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
      {/*
       * Mobile has no header row to put sort in, so it leads the filter bar as
       * an icon-only chip, as production does — the decreasing-bars glyph, not
       * the up/down arrows the desktop sort label pairs with.
       */}
      {isMobile && sortBy && onSortByChange && (
        <ChipSelect
          value={sortBy}
          options={SORT_OPTIONS}
          onChange={onSortByChange}
          ariaLabel="Sort listings"
          className="relative flex h-8 w-9 shrink-0 cursor-pointer items-center justify-center rounded border border-line bg-white focus-visible:ring-1 focus-visible:ring-[#D63384]"
          icon={
            <img
              src="/icons/filter.svg"
              alt=""
              aria-hidden
              draggable={false}
              className="h-[14px] w-[14px]"
            />
          }
        />
      )}

      <ChipSelect
        value={priceRangeIndex}
        options={PRICE_OPTIONS}
        onChange={onPriceRangeChange}
        ariaLabel="Price range"
        className={CHIP}
      />

      <ChipSelect
        value={filters.quantity}
        options={QUANTITY_OPTIONS}
        onChange={onQuantityChange}
        ariaLabel="Ticket quantity"
        className={CHIP}
      />
    </div>
  );
}
