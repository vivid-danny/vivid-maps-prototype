import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Perk } from '../../seatMap/model/types';
import type { Zone } from '../../seatMap/model/zones';
import { PERK_LABELS } from '../../seatMap/behavior/utils';
import { PERK_DESCRIPTIONS, PERK_ICONS } from '../ticketDetail/TicketDetailPerks';

/**
 * The perk and zone rows, shared by the desktop dropdowns and the mobile
 * sheets. One definition each — a buyer who picks a perk on desktop and checks
 * it again on mobile should be looking at the same row.
 */

/**
 * Production's filter pill: 32px tall, 4px radius, Small/Regular label.
 * Selected is teal — teal/100 fill on a teal/600 border and label.
 */
export const PILL_BASE =
  'flex h-8 items-center justify-center rounded-[4px] border px-3 text-small font-normal transition-colors';
export const PILL_OFF = 'border-line bg-white text-ink hover:bg-surface-50';
export const PILL_ON = 'border-[#086E88] bg-[#DAFAFB] text-[#086E88]';

/** The price ceilings a buyer can pick, in cents. Exclusive — see `matchesListingFilters`. */
export const PRICE_BANDS: Array<{ value: number; label: string }> = [
  { value: 5_000, label: 'Under $50' },
  { value: 10_000, label: 'Under $100' },
  { value: 20_000, label: 'Under $200' },
];

/**
 * Deal-score floors. The two thresholds are the ones the map already draws on:
 * 6.0 and 7.0 are the thresholds `getDealColor` already paints on — 7.0+ is
 * exactly the green pins — and the scale runs to 10, so the ladder carries on to
 * a floor of 10.0, which admits only a perfect score. Each description names the
 * word `DealScorePill` prints at that floor, so the menu and the cards agree.
 */
export const DEAL_TIERS: Array<{ value: number; label: string; description: string }> = [
  { value: 6, label: '6.0 or better', description: 'Rated Good or better.' },
  { value: 7, label: '7.0 or better', description: 'Rated Very Good or better.' },
  { value: 8, label: '8.0 or better', description: 'Rated Great or better.' },
  { value: 9, label: '9.0 or better', description: 'Rated Fantastic.' },
  { value: 10, label: '10.0 only', description: 'A perfect score, and nothing below it.' },
];

/**
 * Two radio groups in the perk dropdown's row layout. Both accept exactly one
 * answer — a band is a ceiling, and two ceilings at once mean only the lower
 * one — so each offers an explicit "Any" instead of asking the buyer to
 * un-check their way back to no filter.
 */
export function PriceFilterList({
  maxPrice,
  onMaxPriceChange,
  minDealScore,
  onMinDealScoreChange,
}: {
  maxPrice: number | null;
  onMaxPriceChange: (maxPrice: number | null) => void;
  minDealScore: number;
  onMinDealScoreChange: (minDealScore: number) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div role="radiogroup" aria-label="Price per ticket" className="flex flex-col gap-3">
        <RadioRow
          label="Any price"
          checked={maxPrice === null}
          onChange={() => onMaxPriceChange(null)}
        />
        {PRICE_BANDS.map((band) => (
          <RadioRow
            key={band.value}
            label={band.label}
            checked={band.value === maxPrice}
            onChange={() => onMaxPriceChange(band.value)}
          />
        ))}
      </div>

      <div role="radiogroup" aria-label="Deal score" className="flex flex-col gap-3">
        <h4 className="text-small font-medium text-ink-muted">Deal score</h4>
        <RadioRow
          label="Any deal score"
          checked={minDealScore === 0}
          onChange={() => onMinDealScoreChange(0)}
        />
        {DEAL_TIERS.map((tier) => (
          <RadioRow
            key={tier.value}
            label={tier.label}
            description={tier.description}
            checked={tier.value === minDealScore}
            onChange={() => onMinDealScoreChange(tier.value)}
          />
        ))}
      </div>
    </div>
  );
}

/** 1–8 tickets, 8 standing in for "8 or more" as the native select always did. */
export function QuantityFilterList({
  quantity,
  onQuantityChange,
}: {
  quantity: number;
  onQuantityChange: (quantity: number) => void;
}) {
  return (
    <div role="radiogroup" aria-label="Ticket quantity" className="grid grid-cols-4 gap-2">
      {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => {
        const isActive = n === quantity;
        return (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={isActive}
            aria-label={`${n} ${n === 1 ? 'ticket' : 'tickets'}`}
            onClick={() => onQuantityChange(n)}
            className={`${PILL_BASE} w-full cursor-pointer ${isActive ? PILL_ON : PILL_OFF}`}
          >
            {n === 8 ? '8+' : n}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Production's filter checkbox row: a 20px box with a 4px radius, gray/200 when
 * empty and ui/primary/main when checked, then a medium-weight label over a
 * Small/Regular description aligned to the label.
 */
export function CheckboxRow({
  label,
  description,
  icon,
  checked = false,
  onChange,
}: {
  label: string;
  description?: string;
  icon?: ReactNode;
  checked?: boolean;
  onChange?: (checked: boolean) => void;
}) {
  return (
    <ChoiceRow
      control="checkbox"
      label={label}
      description={description}
      icon={icon}
      checked={checked}
      onChange={onChange}
    />
  );
}

/**
 * The same row with a radio mark: a 20px circle, filled with a 10px dot in
 * ui/primary/main when chosen. Shape carries the rule — a square box offers
 * "any of these", a circle offers "one of these" — so a control that accepts
 * one answer never looks like it accepts several.
 */
export function RadioRow({
  label,
  description,
  icon,
  checked = false,
  onChange,
}: {
  label: string;
  description?: string;
  icon?: ReactNode;
  checked?: boolean;
  onChange?: (checked: boolean) => void;
}) {
  return (
    <ChoiceRow
      control="radio"
      label={label}
      description={description}
      icon={icon}
      checked={checked}
      onChange={onChange}
    />
  );
}

function ChoiceRow({
  control,
  label,
  description,
  icon,
  checked,
  onChange,
}: {
  control: 'checkbox' | 'radio';
  label: string;
  description?: string;
  icon?: ReactNode;
  checked: boolean;
  onChange?: (checked: boolean) => void;
}) {
  const isRadio = control === 'radio';
  return (
    <button
      type="button"
      role={control}
      aria-checked={checked}
      onClick={() => onChange?.(!checked)}
      className={`flex w-full gap-2 text-left ${onChange ? 'cursor-pointer' : 'cursor-default'}`}
    >
      <span
        aria-hidden
        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border ${
          isRadio ? 'rounded-full' : 'rounded-[4px]'
        } ${
          checked
            ? isRadio
              ? 'border-[#CE3197] bg-white'
              : 'border-[#CE3197] bg-[#CE3197]'
            : 'border-line bg-white'
        }`}
      >
        {checked &&
          (isRadio ? (
            <span className="h-2.5 w-2.5 rounded-full bg-[#CE3197]" />
          ) : (
            <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} />
          ))}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="flex items-center gap-1.5 text-body font-medium leading-6 text-ink">
          {icon}
          {label}
        </span>
        {description && (
          <span className="text-small font-normal text-ink-muted">{description}</span>
        )}
      </span>
    </button>
  );
}

export function PerkFilterList({
  perks,
  selected,
  onToggle,
}: {
  perks: Perk[];
  selected: Set<Perk>;
  onToggle: (perk: Perk) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      {perks.map((perk) => {
        const Icon = PERK_ICONS[perk];
        return (
          <CheckboxRow
            key={perk}
            label={PERK_LABELS[perk]}
            description={PERK_DESCRIPTIONS[perk]}
            icon={<Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />}
            checked={selected.has(perk)}
            onChange={() => onToggle(perk)}
          />
        );
      })}
    </div>
  );
}

/**
 * Production's zone pill: a full-width row with a color dot and the zone name.
 * The dot's color comes from the zone table, never from whatever the map is
 * currently painting — under the branded and deal themes the map isn't painting
 * by zone at all, and the menu should still say which zone is which.
 */
export function ZoneFilterList({
  zones,
  selected,
  onToggle,
}: {
  zones: Zone[];
  selected: Set<string>;
  onToggle: (zoneId: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      {zones.map((zone) => {
        const isSelected = selected.has(zone.id);
        return (
          <button
            key={zone.id}
            type="button"
            role="checkbox"
            aria-checked={isSelected}
            onClick={() => onToggle(zone.id)}
            className={`flex h-11 w-full cursor-pointer items-center gap-3 rounded-[4px] border px-3 text-left text-small font-normal transition-colors ${
              isSelected
                ? 'border-[#086E88] bg-[#DAFAFB] text-[#086E88]'
                : 'border-line bg-white text-ink hover:bg-surface-50'
            }`}
          >
            <span
              aria-hidden
              className="h-5 w-5 shrink-0 rounded-full"
              style={{ backgroundColor: zone.color }}
            />
            <span className="truncate">{zone.label}</span>
          </button>
        );
      })}
    </div>
  );
}
