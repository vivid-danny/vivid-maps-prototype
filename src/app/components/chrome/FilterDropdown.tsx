import { useCallback, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import {
  Popover as SdkPopover,
  PopoverContent as SdkPopoverContent,
  PopoverTrigger as SdkPopoverTrigger,
} from '@ui-sdk/react/popover';
import { SelectChevron } from './Icon';

/**
 * A popover, deliberately shaped like every other popover: a trigger element, a
 * separately-rendered anchored panel, and open state owned by the caller.
 *
 * The behavior now comes from `@ui-sdk/react/popover` — anchoring, portalling,
 * dismissal, and focus in/out are its job. This file keeps the same three
 * exports and the same props it had when they were hand-rolled, which is what
 * the original seam was for: the swap is a change to this file and to nothing
 * that calls it.
 *
 * Styling is entirely ours. `@ui-sdk/core/web.css` is deliberately not imported
 * — the package ships it but nothing pulls it in, so the parts render unstyled
 * and the Tailwind classes below are the only thing dressing them.
 */

export function Popover({
  open,
  onOpenChange,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  // The SDK passes `(open, details)`; the extra argument is dropped so callers
  // keep the boolean-only callback they already had.
  const handleOpenChange = useCallback((next: boolean) => onOpenChange(next), [onOpenChange]);

  return (
    <SdkPopover open={open} onOpenChange={handleOpenChange}>
      {children}
    </SdkPopover>
  );
}

/**
 * Renders its single child element as the trigger. The child keeps its own
 * look; the SDK adds the ref, the toggle and the ARIA that pairs it with the
 * panel directly to that element via `render`, which replaces the
 * `cloneElement` this used to do by hand.
 */
export function PopoverTrigger({ children }: { children: ReactElement }) {
  return <SdkPopoverTrigger render={children} />;
}

/**
 * Positioned against the trigger by the SDK, and portalled to `document.body`
 * by us. The portal is forced, not chosen, for the same reason it was before:
 * the listings sidebar is `rounded-lg overflow-hidden` and production's panel
 * overlaps the map, so anything rendered inside the filter row is clipped at
 * the sidebar's edge.
 *
 * `container` is passed explicitly because the SDK renders content **in place**
 * by default. In place happens to look right here — `position: fixed` escapes
 * an `overflow: hidden` ancestor — but only while no ancestor has a `transform`,
 * `filter` or `will-change`. Any of those makes `fixed` resolve against that
 * ancestor instead of the viewport, and the panel would be clipped by the
 * sidebar. `motion` animates elements in this very subtree, so that is a live
 * hazard rather than a theoretical one.
 *
 * `z-[60]` is kept — the SDK positions the panel but takes no view on stacking,
 * and the panel has to clear the MapLibre canvas.
 */
export function PopoverContent({
  children,
  label,
  className,
}: {
  children: ReactNode;
  label: string;
  className?: string;
}) {
  return (
    <SdkPopoverContent
      aria-label={label}
      side="bottom"
      align="start"
      sideOffset={4}
      container={typeof document === 'undefined' ? null : document.body}
      className={`z-[60] max-h-[480px] w-[320px] overflow-y-auto rounded-lg border border-line bg-white p-4 shadow-[0_8px_24px_rgba(4,9,44,0.14)] ${className ?? ''}`}
    >
      {children}
    </SdkPopoverContent>
  );
}

/**
 * Every chip reads the same way: its own name, plus how many of its options are
 * on. A single selection could show its own name instead — the row scrolls, so
 * "Club Reserved" would fit — but then one chip in the row would describe a
 * value while the rest describe a quantity, and the buyer has to re-read the
 * row to tell which is which.
 */
export function resolveChipLabel(label: string, selectedCount: number): string {
  return selectedCount === 0 ? label : `${label} (${selectedCount})`;
}

/**
 * The chip the filter row actually uses. Owns its open state and the label
 * rule above. The caller passes the count of what's selected, so this never has
 * to look options up.
 */
export function FilterDropdown({
  label,
  selectedCount,
  sizing,
  children,
}: {
  label: string;
  /** How many of this dropdown's own options are on. */
  selectedCount: number;
  sizing?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const isActive = selectedCount > 0;
  const chipLabel = resolveChipLabel(label, selectedCount);

  const handleOpenChange = useCallback((next: boolean) => setOpen(next), []);

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger>
        <button
          type="button"
          className={`flex min-h-8 shrink-0 cursor-pointer items-center justify-center gap-1 rounded border px-3 py-1 text-small font-normal transition-colors ${
            isActive
              ? 'border-[#086E88] bg-[#DAFAFB] text-[#086E88]'
              : 'border-line bg-white text-ink hover:bg-surface-50'
          } ${sizing ?? ''}`}
        >
          <span className="whitespace-nowrap">{chipLabel}</span>
          <SelectChevron />
        </button>
      </PopoverTrigger>

      <PopoverContent label={label}>{children}</PopoverContent>
    </Popover>
  );
}
