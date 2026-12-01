import { Columns3 } from 'lucide-react';
import { Icon, SelectChevron } from './Icon';

interface FilterChipsProps {
  className?: string;
  variant?: 'desktop' | 'mobile';
  /** Existing quantity filter — kept fully wired via the "Tickets" chip. */
  quantityFilter?: number;
  onQuantityFilterChange?: (qty: number) => void;
  /** Mobile only: opens the "all filters" sheet, which also owns sort. */
  onOpenFilters?: () => void;
  isFiltersOpen?: boolean;
  /**
   * How many listings are in the comparison tray. Above zero, the row grows a compare
   * chip — the only way back into the tray, which is otherwise reachable only by
   * adding another listing from the ticket detail page.
   */
  comparedCount?: number;
  onOpenComparison?: () => void;
}

/** Figma <Select>: 32px min-height, gray/200 border, 4px radius, centered label + chevron. */
const SELECT_CHIP =
  'flex min-h-8 min-w-0 items-center justify-center gap-1 rounded border border-line bg-white px-3 py-1 text-small font-normal text-ink';

/** Static, non-interactive select chip (price / perks / zones). Visual only. */
function StaticChip({ label, sizing }: { label: string; sizing: string }) {
  return (
    <button type="button" className={`${SELECT_CHIP} ${sizing}`}>
      <span className="truncate">{label}</span>
      <SelectChevron />
    </button>
  );
}

/**
 * The main filter row. Price, Perks and Zones are static chips; the Tickets chip
 * is the existing quantity filter — the native <select> is laid transparently over
 * the styled chip so behavior is unchanged while visuals match Figma exactly.
 *
 * Desktop distributes the chips evenly across the row. Mobile can't fit them, so
 * the row scrolls horizontally and chips keep their intrinsic width.
 */
export function FilterChips({
  className,
  variant = 'desktop',
  quantityFilter,
  onQuantityFilterChange,
  onOpenFilters,
  isFiltersOpen = false,
  comparedCount = 0,
  onOpenComparison,
}: FilterChipsProps) {
  const qty = quantityFilter ?? 2;
  const isMobile = variant === 'mobile';
  const showCompare = comparedCount > 0 && !!onOpenComparison;
  // Desktop normally splits the row into equal chips (`flex-1`, zero basis). Once the
  // compare chip claims its ~54px there isn't enough left for four equal chips to hold
  // their labels, so switch to `grow`: each chip starts at its content width and only
  // the surplus is shared, which keeps "$28 - $1,350" and "2 Tickets" intact.
  const sizing = isMobile ? 'shrink-0' : showCompare ? 'grow' : 'flex-1';

  // Neutral chip, same weight as the filters it sits beside — it reports state, it
  // isn't a call to action, and a pink fill here reads as a pressed toggle.
  const compareChip = showCompare ? (
    <button
      type="button"
      onClick={onOpenComparison}
      aria-label={`Compare ${comparedCount} ${comparedCount === 1 ? 'listing' : 'listings'}`}
      title="Open comparison"
      className={`${SELECT_CHIP} shrink-0 cursor-pointer gap-1.5 transition-colors hover:bg-surface-50`}
    >
      <Columns3 className="h-3.5 w-3.5" />
      {comparedCount}
    </button>
  ) : null;

  return (
    <div
      className={`flex h-8 items-center gap-2 ${
        isMobile ? 'no-scrollbar overflow-x-auto' : ''
      } ${className ?? ''}`}
    >
      {isMobile && (
        <button
          type="button"
          aria-label="Filters"
          aria-expanded={isFiltersOpen}
          onClick={onOpenFilters}
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded border border-line bg-white transition-colors hover:bg-surface-50"
        >
          <Icon name="filter" />
        </button>
      )}

      {!isMobile && compareChip}

      <StaticChip label="$28 - $1,350" sizing={sizing} />

      {onQuantityFilterChange ? (
        <div
          className={`relative ${SELECT_CHIP} ${sizing} has-[:focus-visible]:ring-1 has-[:focus-visible]:ring-[#D63384]`}
        >
          <span className="truncate">
            {qty} {qty === 1 ? 'Ticket' : 'Tickets'}
          </span>
          <SelectChevron />
          <select
            aria-label="Ticket quantity"
            value={qty}
            onChange={(e) => onQuantityFilterChange(Number(e.target.value))}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          >
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <option key={n} value={n}>
                {n} {n === 1 ? 'Ticket' : 'Tickets'}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <StaticChip label="2 Tickets" sizing={sizing} />
      )}

      {!isMobile && <StaticChip label="Perks" sizing={sizing} />}

      <StaticChip label="Zones" sizing={sizing} />

      {isMobile && compareChip}
    </div>
  );
}
