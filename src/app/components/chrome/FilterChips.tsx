import { Columns3 } from 'lucide-react';
import { Icon, SelectChevron } from './Icon';
import { FilterDropdown, resolveChipLabel } from './FilterDropdown';
import { ChipSelect, type SelectOption } from './Select';
import { ScrollRow } from './ScrollRow';
import { PerkFilterList, PriceFilterList, QuantityFilterList, ZoneFilterList } from './FilterLists';
import type { Perk } from '../../seatMap/model/types';
import type { Zone } from '../../seatMap/model/zones';
import type { ComparisonModel } from '../../seatMap/model/comparisonModel';
import { showsCompareChip } from '../../seatMap/behavior/comparison';

/** The quantity chip always shows its value rather than a count, so it carries
 *  its own label; these are just the options behind it. */
const QUANTITY_OPTIONS: ReadonlyArray<SelectOption<number>> = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({
  value: n,
  label: `${n} ${n === 1 ? 'Ticket' : 'Tickets'}`,
}));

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
  /**
   * Which comparison prototype is live. It decides the compare chip's shape and
   * where it sits in the row; `off` shows none.
   */
  comparisonModel?: ComparisonModel;
  /**
   * Perk and zone filters. They belong to the shared row rather than to any one
   * comparison model — a buyer who knows they want an aisle seat in Club
   * Reserved should be able to say so under every model alike.
   */
  availablePerks?: Perk[];
  perkFilter?: Set<Perk>;
  onTogglePerk?: (perk: Perk) => void;
  availableZones?: Zone[];
  zoneFilter?: Set<string>;
  onToggleZone?: (zoneId: string) => void;
  /** Price band (cents, exclusive) and deal-score floor — one dropdown, two controls. */
  maxPrice?: number | null;
  onMaxPriceChange?: (maxPrice: number | null) => void;
  minDealScore?: number;
  onMinDealScoreChange?: (minDealScore: number) => void;
  /** How many of the price dropdown's two controls are set. */
  priceFilterCount?: number;
  /** Mobile only: the Zones chip opens a sheet rather than a dropdown. */
  onOpenZones?: () => void;
}

const EMPTY_PERKS: Set<Perk> = new Set();
const EMPTY_ZONES: Set<string> = new Set();

/** Figma <Select>: 32px min-height, gray/200 border, 4px radius, centered label + chevron. */
const SELECT_CHIP =
  'flex min-h-8 shrink-0 items-center justify-center gap-1 rounded border border-line bg-white px-3 py-1 text-small font-normal text-ink';

/** Static, non-interactive select chip — only the read-only quantity fallback left. */
function StaticChip({ label, sizing }: { label: string; sizing: string }) {
  return (
    <button type="button" className={`${SELECT_CHIP} ${sizing}`}>
      <span className="whitespace-nowrap">{label}</span>
      <SelectChevron />
    </button>
  );
}

/**
 * The main filter row. Price, Perks and Zones open a `FilterDropdown`; the
 * Tickets chip is the quantity filter, a `FilterDropdown` on desktop and a
 * `ChipSelect` on mobile. Both are UI SDK underneath — nothing here lays a
 * transparent native `<select>` over a styled chip any more.
 *
 * Chips always keep their intrinsic width — no label is ever shortened. On
 * desktop they share whatever surplus the row has and the row scrolls behind
 * edge arrows once they stop fitting. Mobile scrolls by touch, so it gets no
 * arrows.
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
  comparisonModel = 'a',
  availablePerks = [],
  perkFilter = EMPTY_PERKS,
  onTogglePerk,
  availableZones = [],
  zoneFilter = EMPTY_ZONES,
  onToggleZone,
  onOpenZones,
  maxPrice = null,
  onMaxPriceChange,
  minDealScore = 0,
  onMinDealScoreChange,
  priceFilterCount = 0,
}: FilterChipsProps) {
  const qty = quantityFilter ?? 2;
  const isMobile = variant === 'mobile';
  const selectedZoneLabels = availableZones.filter((zone) => zoneFilter.has(zone.id));
  const showCompare = !!onOpenComparison && showsCompareChip(comparisonModel, comparedCount);
  /** Models B and C lead the mobile row with compare, second after All Filters. */
  const compareChipLeads = isMobile && comparisonModel !== 'a' && comparisonModel !== 'off';
  // Every chip starts at its content width; desktop shares only the surplus, so a
  // row with room still reads as a filled row and a row without one overflows
  // into the scroller rather than squeezing "$28 - $1,350" or "Club Reserved".
  const sizing = isMobile ? '' : 'grow';
  const zoneChipLabel = resolveChipLabel('Zones', selectedZoneLabels.length);
  const showPriceDropdown = !isMobile && !!onMaxPriceChange && !!onMinDealScoreChange;

  // Neutral chip, same weight as the filters it sits beside — it reports state, it
  // isn't a call to action, and a pink fill here reads as a pressed toggle.
  const compareChip = showCompare ? (
    <button
      type="button"
      onClick={onOpenComparison}
      aria-label={
        comparedCount === 0
          ? 'Compare tickets'
          : `Compare ${comparedCount} ${comparedCount === 1 ? 'listing' : 'listings'}`
      }
      title="Open comparison"
      className={`${SELECT_CHIP} shrink-0 cursor-pointer gap-1.5 transition-colors hover:bg-surface-50`}
    >
      {comparisonModel === 'a' ? (
        // Model A keeps its glyph and bare count.
        <>
          <Columns3 className="h-3.5 w-3.5" />
          {comparedCount}
        </>
      ) : (
        // B and C name the chip like every other chip in the row and count their
        // own selections. No glyph: the word carries it, and every neighbouring
        // chip is text alone.
        <span className="whitespace-nowrap">{resolveChipLabel('Compare', comparedCount)}</span>
      )}
    </button>
  ) : null;

  const chips = (
    <>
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

      {/* Models B and C put compare second on mobile, right after All Filters — it
          is an entry point rather than a filter, so it sits where a thumb lands
          rather than at the end of a scrolling row. Model A keeps it last. */}
      {(!isMobile || compareChipLeads) && compareChip}

      {showPriceDropdown ? (
        <FilterDropdown label="Price" selectedCount={priceFilterCount} sizing={sizing}>
          <h3 className="mb-3 text-[18px] font-bold leading-[22.5px] text-ink">Price per ticket</h3>
          <PriceFilterList
            maxPrice={maxPrice}
            onMaxPriceChange={onMaxPriceChange!}
            minDealScore={minDealScore}
            onMinDealScoreChange={onMinDealScoreChange!}
          />
        </FilterDropdown>
      ) : (
        <button
          type="button"
          onClick={onOpenFilters}
          className={`${SELECT_CHIP} ${sizing} cursor-pointer transition-colors ${
            priceFilterCount > 0
              ? '!border-[#086E88] !bg-[#DAFAFB] !text-[#086E88]'
              : 'hover:bg-surface-50'
          }`}
        >
          <span className="whitespace-nowrap">{resolveChipLabel('Price', priceFilterCount)}</span>
          <SelectChevron />
        </button>
      )}

      {!onQuantityFilterChange ? (
        <StaticChip label="2 Tickets" sizing={sizing} />
      ) : isMobile ? (
        <ChipSelect
          value={qty}
          options={QUANTITY_OPTIONS}
          onChange={onQuantityFilterChange}
          ariaLabel="Ticket quantity"
          label={`${qty} ${qty === 1 ? 'Ticket' : 'Tickets'}`}
          className={`relative ${SELECT_CHIP} ${sizing} cursor-pointer focus-visible:ring-1 focus-visible:ring-[#D63384]`}
        />
      ) : (
        /**
         * The one chip that shows its value rather than a count. Quantity always
         * holds one, so "Tickets (1)" would hide the only thing worth reading;
         * the default — 2 — is the absence of a choice, so it reads as plain
         * rather than selected.
         */
        <FilterDropdown
          label={`${qty} ${qty === 1 ? 'Ticket' : 'Tickets'}`}
          selectedCount={0}
          sizing={`${sizing} ${qty !== 2 ? '!border-[#086E88] !bg-[#DAFAFB] !text-[#086E88]' : ''}`}
        >
          <h3 className="mb-3 text-[18px] font-bold leading-[22.5px] text-ink">Number of Tickets</h3>
          <QuantityFilterList quantity={qty} onQuantityChange={onQuantityFilterChange} />
        </FilterDropdown>
      )}

      {!isMobile && onTogglePerk && (
        <FilterDropdown
          label="Perks"
          selectedCount={perkFilter.size}
          sizing={sizing}
        >
          <h3 className="mb-3 text-[18px] font-bold leading-[22.5px] text-ink">Features</h3>
          <PerkFilterList perks={availablePerks} selected={perkFilter} onToggle={onTogglePerk} />
        </FilterDropdown>
      )}

      {isMobile ? (
        <button
          type="button"
          onClick={onOpenZones}
          className={`${SELECT_CHIP} ${sizing} cursor-pointer transition-colors ${
            zoneFilter.size > 0
              ? '!border-[#086E88] !bg-[#DAFAFB] !text-[#086E88]'
              : 'hover:bg-surface-50'
          }`}
        >
          <span className="whitespace-nowrap">{zoneChipLabel}</span>
          <SelectChevron />
        </button>
      ) : onToggleZone ? (
        <FilterDropdown label="Zones" selectedCount={selectedZoneLabels.length} sizing={sizing}>
          <h3 className="mb-3 text-[18px] font-bold leading-[22.5px] text-ink">Filter by Zone</h3>
          <ZoneFilterList zones={availableZones} selected={zoneFilter} onToggle={onToggleZone} />
        </FilterDropdown>
      ) : null}

      {isMobile && !compareChipLeads && compareChip}
    </>
  );

  if (isMobile) {
    /**
     * Full-bleed, so the row's scroll viewport reaches the real viewport edge:
     * `-mx-3` cancels the parent's `px-3` and `px-3` puts the inset back as
     * scrollable padding. Without it the row clips 12px early and slices the
     * last chip mid-border, which reads as a broken chip rather than as more
     * chips to scroll to. Same idiom as the sort row in `FilterSheet`.
     *
     * No edge arrows here by design — mobile scrolls by touch.
     */
    return (
      <div
        className={`no-scrollbar -mx-3 flex h-8 items-center gap-2 overflow-x-auto px-3 ${className ?? ''}`}
      >
        {chips}
      </div>
    );
  }

  return <ScrollRow className={className}>{chips}</ScrollRow>;
}
