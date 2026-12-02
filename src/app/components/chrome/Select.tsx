import type { ReactNode } from 'react';
import {
  Select as SdkSelect,
  SelectContent,
  SelectItem,
  SelectItemText,
  SelectList,
  SelectTrigger,
} from '@ui-sdk/react/select';
import { SelectChevron } from './Icon';

/**
 * The app's select, on `@ui-sdk/react/select`.
 *
 * It replaces the pattern this repo had in six places: a styled label with a
 * fully transparent native `<select>` laid over it at `absolute inset-0
 * opacity-0`. That hack bought keyboard behavior at the cost of an OS dropdown
 * nobody could style, and a selected label duplicated between the visible
 * `<span>` and the `<option>` list — two sources of truth for one value. Here
 * the trigger renders the label, so there is one.
 *
 * Two trigger shapes, because the row they sit in means different things:
 * `SortSelect` is bare text plus the sort glyph, `ChipSelect` is a bordered
 * chip like every other filter chip. The menu below them is identical, which is
 * the point of keeping both here.
 *
 * `container` is passed on every menu for the same reason as in
 * `FilterDropdown`: the SDK renders content **in place** by default, and in
 * place means inside a `rounded-lg overflow-hidden` column that clips it.
 */

const PORTAL = () => (typeof document === 'undefined' ? null : document.body);

const MENU_CLASS =
  'z-[60] max-h-[320px] min-w-[180px] overflow-y-auto rounded-lg border border-line bg-white p-1 shadow-[0_8px_24px_rgba(4,9,44,0.14)]';

export interface SelectOption<T extends string | number> {
  value: T;
  label: string;
}

function OptionList<T extends string | number>({
  options,
}: {
  options: ReadonlyArray<SelectOption<T>>;
}) {
  return (
    <SelectList>
      {options.map((option) => (
        <SelectItem
          key={String(option.value)}
          value={option.value}
          className={(state) =>
            `flex cursor-pointer items-center rounded px-3 py-2 text-small text-ink ${
              state.selected ? 'font-bold' : 'font-normal'
            } ${state.highlighted ? 'bg-surface-50' : ''}`
          }
        >
          <SelectItemText>{option.label}</SelectItemText>
        </SelectItem>
      ))}
    </SelectList>
  );
}

/** Bare label plus the Figma sort glyph. Used in the listings headers. */
export function SortSelect<T extends string>({
  value,
  options,
  onChange,
  disabled = false,
  lockedLabel,
  ariaLabel,
}: {
  value: T;
  options: ReadonlyArray<SelectOption<T>>;
  onChange: (value: T) => void;
  disabled?: boolean;
  /** Shown instead of the selected option while `disabled` — e.g. "Best Match". */
  lockedLabel?: string;
  ariaLabel: string;
}) {
  const selected = options.find((option) => option.value === value);
  const triggerLabel = disabled && lockedLabel ? lockedLabel : (selected?.label ?? '');

  return (
    <SdkSelect value={value} onValueChange={(next) => next != null && onChange(next as T)}>
      <SelectTrigger
        aria-label={ariaLabel}
        disabled={disabled}
        className="flex shrink-0 cursor-pointer items-center gap-1 rounded text-small text-ink focus-visible:ring-1 focus-visible:ring-[#D63384] disabled:cursor-default"
      >
        <span className="whitespace-nowrap">{triggerLabel}</span>
        <span aria-hidden className="relative h-6 w-2 shrink-0">
          <img
            src="/icons/sort.svg"
            alt=""
            draggable={false}
            className="absolute left-[-1px] top-1/2 h-[10px] w-[6px] -translate-y-1/2"
          />
        </span>
      </SelectTrigger>

      <SelectContent side="bottom" align="end" sideOffset={4} container={PORTAL()} className={MENU_CLASS}>
        <OptionList options={options} />
      </SelectContent>
    </SdkSelect>
  );
}

/**
 * A bordered chip, matching the filter row. `icon` replaces the label entirely
 * for the icon-only variant production uses for mobile sort.
 */
export function ChipSelect<T extends string | number>({
  value,
  options,
  onChange,
  ariaLabel,
  className,
  icon,
  label,
}: {
  value: T;
  options: ReadonlyArray<SelectOption<T>>;
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
  /** Rendered instead of the text label — the icon-only chip. */
  icon?: ReactNode;
  /** Overrides the selected option's own label, e.g. "2 Tickets". */
  label?: string;
}) {
  const selected = options.find((option) => option.value === value);

  return (
    <SdkSelect value={value} onValueChange={(next) => next != null && onChange(next as T)}>
      <SelectTrigger
        aria-label={ariaLabel}
        className={
          className ??
          'relative flex min-h-8 min-w-0 flex-1 cursor-pointer items-center justify-center gap-1 rounded border border-line bg-white px-3 py-1 text-small text-ink focus-visible:ring-1 focus-visible:ring-[#D63384]'
        }
      >
        {icon ?? (
          <>
            <span className="truncate">{label ?? selected?.label ?? ''}</span>
            <SelectChevron />
          </>
        )}
      </SelectTrigger>

      <SelectContent side="bottom" align="start" sideOffset={4} container={PORTAL()} className={MENU_CLASS}>
        <OptionList options={options} />
      </SelectContent>
    </SdkSelect>
  );
}
