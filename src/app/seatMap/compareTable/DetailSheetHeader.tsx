import { useMemo } from 'react';
import { X } from 'lucide-react';
import { ChipSelect, type SelectOption } from '../../components/chrome/Select';
import { listingSeatLabel } from '../behavior/seatNumbers';
import type { Listing } from '../model/types';

interface DetailSheetHeaderProps {
  listing: Listing;
  quantity: number;
  onQuantityChange: (quantity: number) => void;
  onClose: () => void;
}

const QUANTITY_OPTIONS: ReadonlyArray<SelectOption<number>> = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({
  value: n,
  label: `${n} ${n === 1 ? 'Ticket' : 'Tickets'}`,
}));

/**
 * The row above the seat-view photo in model C's detail sheet: close, where the
 * seats are, and how many. An unknown part is dropped, never placeheld, so an
 * unmapped listing has no "Row" text rather than "Row —".
 */
export function DetailSheetHeader({ listing, quantity, onQuantityChange, onClose }: DetailSheetHeaderProps) {
  const detail = useMemo(
    () =>
      [listing.rowNumber != null ? `Row ${listing.rowNumber}` : null, listingSeatLabel(listing)]
        .filter(Boolean)
        .join(' · '),
    [listing],
  );

  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink transition-colors hover:bg-surface-50"
      >
        <X aria-hidden className="h-5 w-5" />
      </button>
      <div className="min-w-0 flex-1">
        <div className="truncate text-body font-bold text-ink">Section {listing.sectionLabel}</div>
        {detail && <div className="truncate text-caption text-ink-muted">{detail}</div>}
      </div>
      <ChipSelect
        value={quantity}
        options={QUANTITY_OPTIONS}
        onChange={onQuantityChange}
        ariaLabel="Ticket quantity"
        label={`${quantity} ${quantity === 1 ? 'Ticket' : 'Tickets'}`}
        className="relative flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded border border-line bg-white px-3 text-small text-ink focus-visible:ring-1 focus-visible:ring-[#CE3197]"
      />
    </div>
  );
}
