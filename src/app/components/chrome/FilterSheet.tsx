import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { Perk, SortBy } from '../../seatMap/model/types';
import { PerkFilterList, ZoneFilterList } from './FilterLists';
import type { Zone } from '../../seatMap/model/zones';

type SheetPhase = 'closed' | 'entering' | 'open' | 'exiting';

interface FilterSheetProps {
  isOpen: boolean;
  sortBy: SortBy;
  onSortByChange: (sortBy: SortBy) => void;
  quantityFilter: number;
  onQuantityFilterChange: (qty: number) => void;
  onClose: () => void;
  /** Which perks the venue actually has listings for. */
  availablePerks: Perk[];
  perkFilter: Set<Perk>;
  onTogglePerk: (perk: Perk) => void;
  availableZones: Zone[];
  zoneFilter: Set<string>;
  onToggleZone: (zoneId: string) => void;
  /** Clears perks, zones and quantity together — the sheet's Reset. */
  onClearFilters: () => void;
  /** Live count on the CTA, so a buyer can see when they've narrowed too far. */
  resultCount: number;
  /**
   * `zones` is the dedicated Zones sheet the Zones chip opens on mobile; `all`
   * is All Filters. One component rather than two, because the phase machine,
   * the backdrop and the CTA bar are the whole of the chrome either way.
   */
  mode?: 'all' | 'zones';
}

const DEFAULT_SORT: SortBy = 'price';
const DEFAULT_QUANTITY = 2;

const SORT_OPTIONS: Array<{ value: SortBy; label: string }> = [
  { value: 'price', label: 'Lowest Price' },
  { value: 'dealScore', label: 'Deal Score' },
];

/**
 * Production's filter pill: 32px tall, 4px radius, Small/Regular label.
 * Selected is teal — teal/100 fill on a teal/600 border and label.
 */
const PILL_BASE =
  'flex h-8 items-center justify-center rounded-[4px] border px-3 text-small font-normal transition-colors';
const PILL_OFF = 'border-line bg-white text-ink hover:bg-surface-50';
const PILL_ON = 'border-[#086E88] bg-[#DAFAFB] text-[#086E88]';

/** Titles/Title SM — 18/22.5 Bold. Production's section heading. */
function SectionTitle({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return (
    <div className="flex flex-col">
      <h3 className="text-[18px] font-bold leading-[22.5px] text-ink">{children}</h3>
      {hint && <p className="text-small font-normal text-ink-muted">{hint}</p>}
    </div>
  );
}

/**
 * Mobile "All Filters" sheet. Sort lives here rather than in the listings header
 * — mobile has no room for a header row above a 190px map.
 *
 * Chrome, spacing and color follow the production Sort Menu / mweb frame:
 * 56px header and CTA bar, 12px side padding, 24px between sections, 12px from a
 * section title to its controls, 8px between pills.
 *
 * Mirrors ComparisonView's 4-phase enter/exit machine and reuses its sheet /
 * backdrop animations, so both mobile surfaces move identically. Rendered
 * `fixed` at the app root to escape the map container's overflow clipping.
 */
export function FilterSheet({
  isOpen,
  sortBy,
  onSortByChange,
  quantityFilter,
  onQuantityFilterChange,
  onClose,
  availablePerks,
  perkFilter,
  onTogglePerk,
  availableZones,
  zoneFilter,
  onToggleZone,
  onClearFilters,
  resultCount,
  mode = 'all',
}: FilterSheetProps) {
  const [phase, setPhase] = useState<SheetPhase>('closed');

  useEffect(() => {
    if (isOpen) {
      setPhase('entering');
    } else {
      setPhase((prev) => {
        if (prev === 'open') return 'exiting';
        if (prev === 'entering') return 'closed'; // interrupted mid-enter: instant close
        return prev;
      });
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (phase === 'closed') return null;

  const isExiting = phase === 'exiting';

  const handleAnimationEnd = (e: React.AnimationEvent) => {
    if (e.target !== e.currentTarget) return; // block bubbled events from inner content
    if (phase === 'entering') setPhase('open');
    if (phase === 'exiting') setPhase('closed');
  };

  const handleReset = () => {
    onSortByChange(DEFAULT_SORT);
    onClearFilters();
  };

  const title = mode === 'zones' ? 'Zones' : 'All Filters';

  return (
    <div className="fixed inset-0 z-[70] flex items-end">
      <button
        type="button"
        aria-label="Close filters"
        onClick={onClose}
        className={`compare-backdrop--${isExiting ? 'exiting' : 'entering'} absolute inset-0 cursor-default bg-[#04092C99]`}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`compare-sheet--${phase} relative flex max-h-[85vh] w-full min-h-0 flex-col overflow-hidden rounded-t-lg bg-white`}
        onAnimationEnd={handleAnimationEnd}
      >
        {/* Header — 56px, Title SM, bare close glyph */}
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-line-thin px-3">
          <h2
            className={`text-[18px] font-bold leading-[22.5px] text-ink ${
              mode === 'zones' ? 'flex-1 text-center' : ''
            }`}
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close filters"
            className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center text-ink"
          >
            <X className="h-5 w-5" strokeWidth={2} />
          </button>
        </div>

        <div className="no-scrollbar flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-3 py-4">
          {mode === 'zones' ? (
            <ZoneFilterList zones={availableZones} selected={zoneFilter} onToggle={onToggleZone} />
          ) : (
            <>
          <section className="flex flex-col gap-3">
            <SectionTitle>Sort by</SectionTitle>
            <div
              role="radiogroup"
              aria-label="Sort listings"
              className="no-scrollbar -mx-3 flex gap-2 overflow-x-auto px-3"
            >
              {SORT_OPTIONS.map((option) => {
                const isActive = option.value === sortBy;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={isActive}
                    onClick={() => onSortByChange(option.value)}
                    className={`${PILL_BASE} shrink-0 cursor-pointer ${isActive ? PILL_ON : PILL_OFF}`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="flex flex-col gap-3">
            <SectionTitle>Number of Tickets</SectionTitle>
            <div className="grid grid-cols-4 gap-2">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => {
                const isActive = n === quantityFilter;
                return (
                  <button
                    key={n}
                    type="button"
                    aria-label={`${n} ${n === 1 ? 'ticket' : 'tickets'}`}
                    aria-pressed={isActive}
                    onClick={() => onQuantityFilterChange(n)}
                    className={`${PILL_BASE} w-full cursor-pointer ${isActive ? PILL_ON : PILL_OFF}`}
                  >
                    {n === 8 ? '8+' : n}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Price is visual only — the prototype has no data behind it. */}
          <section className="flex flex-col gap-3">
            <SectionTitle>Price per ticket</SectionTitle>
            <div className="flex items-center gap-2">
              <span className="flex h-8 flex-1 items-center justify-center rounded-[4px] border border-line bg-white text-small font-normal text-ink">
                $28
              </span>
              <span aria-hidden className="text-small font-normal text-ink">
                –
              </span>
              <span className="flex h-8 flex-1 items-center justify-center rounded-[4px] border border-line bg-white text-small font-normal text-ink">
                $1,350+
              </span>
            </div>
          </section>

          <section className="flex flex-col gap-3">
            <SectionTitle>Premium Perks</SectionTitle>
            <PerkFilterList perks={availablePerks} selected={perkFilter} onToggle={onTogglePerk} />
          </section>
              <section className="flex flex-col gap-3">
                <SectionTitle>Zones</SectionTitle>
                <ZoneFilterList zones={availableZones} selected={zoneFilter} onToggle={onToggleZone} />
              </section>
            </>
          )}
        </div>
        {/* CTA bar — 56px, Reset on gray/100, primary on ui/primary/main */}
        <div className="flex h-14 shrink-0 items-center gap-2 border-t border-line-thin px-3">
          <button
            type="button"
            onClick={handleReset}
            className="h-10 flex-1 cursor-pointer rounded-[4px] bg-line-thin text-body font-medium text-ink transition-colors hover:bg-[#E5E5F0]"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-10 flex-1 cursor-pointer rounded-[4px] bg-[#CE3197] text-body font-medium text-white transition-colors hover:bg-[#B72A86] active:bg-[#A02475]"
          >
            View {resultCount} {resultCount === 1 ? 'Result' : 'Results'}
          </button>
        </div>
      </div>
    </div>
  );
}
