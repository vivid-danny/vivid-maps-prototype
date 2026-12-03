import { Columns3, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { Icon, SelectChevron } from './Icon';
import { FilterDropdown, resolveChipLabel } from './FilterDropdown';
import { ChipSelect, type SelectOption } from './Select';

/** The quantity chip always shows its value rather than a count, so it carries
 *  its own label; these are just the options behind it. */
const QUANTITY_OPTIONS: ReadonlyArray<SelectOption<number>> = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({
  value: n,
  label: `${n} ${n === 1 ? 'Ticket' : 'Tickets'}`,
}));
import { ScrollRow } from './ScrollRow';
import { PerkFilterList, PriceFilterList, QuantityFilterList, ZoneFilterList } from './FilterLists';
import type { Perk } from '../../seatMap/model/types';
import type { Zone } from '../../seatMap/model/zones';
import type { ComparisonModel } from '../../seatMap/decisionTree/types';
import { showsCompareChip } from '../../seatMap/behavior/comparison';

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
   * Which comparison prototype is live. The two triggers are mutually exclusive
   * by construction — model A's compare chip and model B's "Find my seats"
   * button hang off this one branch, and `off` shows neither.
   */
  comparisonModel?: ComparisonModel;
  isDecisionPanelOpen?: boolean;
  onToggleDecisionPanel?: () => void;
  /**
   * True while a model-B answer is narrowing the list. The trigger has to say so
   * on its own: with the panel closed — which is the normal state on mobile once
   * the sheet is dismissed — it is the only thing on screen reporting that the
   * list the buyer is looking at is a filtered one.
   */
  /**
   * Perk and zone filters. They belong to the shared row rather than to any one
   * comparison model — a buyer who knows they want an aisle seat in Club
   * Reserved should be able to say so under A, B and off alike.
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
  isDecisionActive?: boolean;
  /** How many listings survived the answer, shown on the active trigger. */
  decisionMatchCount?: number;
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
 * edge arrows once they stop fitting, which is the normal case under model B.
 * Mobile scrolls by touch, so it gets no arrows.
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
  isDecisionPanelOpen = false,
  onToggleDecisionPanel,
  isDecisionActive = false,
  decisionMatchCount = 0,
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
  const showDecisionTrigger = comparisonModel === 'b' && !!onToggleDecisionPanel;
  /** Models C and D lead the mobile row with compare, second after All Filters. */
  const compareChipLeads = isMobile && (comparisonModel === 'c' || comparisonModel === 'd');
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
      {comparisonModel === 'c' ? (
        // Model C names the chip like every other chip in the row; model A keeps
        // its glyph and bare count.
        <span className="whitespace-nowrap">{resolveChipLabel('Compare', comparedCount)}</span>
      ) : comparisonModel === 'd' ? (
        // Model D's chip is always present, so it names itself and counts its own
        // selections — the rule every other chip in this row follows — and keeps
        // the glyph, since at zero the word alone would read as a filter.
        <>
          <Columns3 className="h-3.5 w-3.5" />
          <span className="whitespace-nowrap">{resolveChipLabel('Compare', comparedCount)}</span>
        </>
      ) : (
        <>
          <Columns3 className="h-3.5 w-3.5" />
          {comparedCount}
        </>
      )}
    </button>
  ) : null;

  /**
   * Model B's entry point, and its state readout. Three states, in the order a
   * buyer meets them:
   *
   * - Idle: a plain chip with the shimmer sweeping, saying "there is help here".
   * - Open: solid pink, like any pressed toggle in this row.
   * - Narrowing: pink border on a pink tint with the surviving count — the chip
   *   reports a filter is on, the way a selected filter chip does, so a buyer
   *   who dismissed the panel still knows why the list is short.
   *
   * The shimmer stops the moment either of the latter two is true. It exists to
   * offer help; once the help has been taken it would be motion for its own sake.
   */
  const decisionTrigger = showDecisionTrigger ? (
    <button
      type="button"
      onClick={onToggleDecisionPanel}
      aria-expanded={isDecisionPanelOpen}
      aria-label={
        isDecisionActive
          ? `Find my seats — ${decisionMatchCount} matching ${decisionMatchCount === 1 ? 'listing' : 'listings'}`
          : 'Find my seats'
      }
      className={`relative flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 overflow-hidden rounded border px-3 text-small transition-colors duration-200 ${
        isDecisionPanelOpen
          ? 'border-[#CE3197] bg-[#CE3197] font-normal text-white'
          : isDecisionActive
            ? 'border-[#CE3197] bg-[#FEF9FD] font-medium text-[#CE3197]'
            : 'border-line bg-white font-normal text-ink hover:border-[#CE3197]'
      }`}
    >
      {!isDecisionPanelOpen && !isDecisionActive && (
        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-y-0"
          animate={{ x: ['-100%', '150%'] }}
          transition={{ duration: 0.8, ease: 'easeInOut', repeat: Infinity, repeatDelay: 4 }}
          style={{
            width: '80%',
            background:
              'linear-gradient(45deg, rgba(4,9,44,0) 0%, rgba(206,49,151,0.08) 25%, rgba(255,255,255,0.75) 50%, rgba(206,49,151,0.08) 75%, rgba(4,9,44,0) 100%)',
          }}
        />
      )}
      <Sparkles
        className={`size-3.5 shrink-0 ${
          isDecisionPanelOpen ? 'text-white' : 'text-[#CE3197]'
        }`}
      />
      <span className="whitespace-nowrap">Find my seats</span>
      {isDecisionActive && (
        <span
          aria-hidden
          className={`ml-0.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-caption font-bold tabular-nums ${
            isDecisionPanelOpen ? 'bg-white/20 text-white' : 'bg-[#CE3197] text-white'
          }`}
        >
          {decisionMatchCount}
        </span>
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

      {/* Models C and D put compare second on mobile, right after All Filters — it
          is an entry point rather than a filter, so it sits where a thumb lands
          rather than at the end of a scrolling row. Model A keeps it last. */}
      {(!isMobile || compareChipLeads) && compareChip}

      {decisionTrigger}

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
