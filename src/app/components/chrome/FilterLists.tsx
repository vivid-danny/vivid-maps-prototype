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
 * Production's filter checkbox row: a 20px box with a 4px radius, gray/200 when
 * empty and ui/primary/main when checked, then a bold label over a Small/Regular
 * description aligned to the label.
 */
export function CheckboxRow({
  label,
  description,
  icon,
  checked = false,
  onChange,
}: {
  label: string;
  description: string;
  icon?: ReactNode;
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
        <span className="flex items-center gap-1.5 text-body font-bold leading-6 text-ink">
          {icon}
          {label}
        </span>
        <span className="text-small font-normal text-ink-muted">{description}</span>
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
