import { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import type { Perk, SortBy } from '../../seatMap/model/types';
import { PERK_LABELS } from '../../seatMap/behavior/utils';

type SheetPhase = 'closed' | 'entering' | 'open' | 'exiting';

interface FilterSheetProps {
  isOpen: boolean;
  sortBy: SortBy;
  onSortByChange: (sortBy: SortBy) => void;
  quantityFilter: number;
  onQuantityFilterChange: (qty: number) => void;
  onClose: () => void;
}

const DEFAULT_SORT: SortBy = 'price';
const DEFAULT_QUANTITY = 2;

const SORT_OPTIONS: Array<{ value: SortBy; label: string }> = [
  { value: 'price', label: 'Lowest Price' },
  { value: 'dealScore', label: 'Deal Score' },
];

/**
 * Production lists perks as checkbox rows — label plus a one-line description.
 * Decorative here: nothing in the prototype filters on them yet.
 */
const PERK_FILTERS: Array<{ perk: Perk; description: string }> = [
  { perk: 'front_of_section', description: 'Front row of the section with unobstructed views.' },
  { perk: 'aisle', description: 'Easy in-and-out on the end of a row.' },
  { perk: 'ada_accessible', description: 'ADA accessible seating with companion seats available.' },
  { perk: 'food_and_drink', description: 'Includes complimentary food and beverages.' },
  { perk: 'super_seller', description: 'Sold by a trusted, high-volume seller.' },
  { perk: 'vip', description: 'VIP experience with premium amenities and exclusive access.' },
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
 * Production's filter checkbox row: 20px box with a 4px radius, gray/200 when
 * empty and ui/primary/main when checked, then a bold label over a Small/Regular
 * description aligned to the label (28px in).
 */
function CheckboxRow({
  label,
  description,
  checked = false,
  onChange,
}: {
  label: string;
  description: string;
  checked?: boolean;
  onChange?: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={() => onChange?.(!checked)}
      className={`flex w-full gap-2 text-left ${onChange ? 'cursor-pointer' : 'cursor-default'}`}
    >
      <span
        aria-hidden
        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] border ${
          checked ? 'border-[#CE3197] bg-[#CE3197]' : 'border-line bg-white'
        }`}
      >
        {checked && <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} />}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="text-body font-bold leading-6 text-ink">{label}</span>
        <span className="text-small font-normal text-ink-muted">{description}</span>
      </span>
    </button>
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
    onQuantityFilterChange(DEFAULT_QUANTITY);
  };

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
        aria-label="All Filters"
        className={`compare-sheet--${phase} relative flex max-h-[85vh] w-full min-h-0 flex-col overflow-hidden rounded-t-lg bg-white`}
        onAnimationEnd={handleAnimationEnd}
      >
        {/* Header — 56px, Title SM, bare close glyph */}
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-line-thin px-3">
          <h2 className="text-[18px] font-bold leading-[22.5px] text-ink">All Filters</h2>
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

          {/* Price and perks are visual only — the prototype has no data behind them. */}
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
            <div className="flex flex-col gap-3">
              {PERK_FILTERS.map(({ perk, description }) => (
                <CheckboxRow key={perk} label={PERK_LABELS[perk]} description={description} />
              ))}
            </div>
          </section>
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
            View Results
          </button>
        </div>
      </div>
    </div>
  );
}
