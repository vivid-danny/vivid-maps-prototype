import { Trash2 } from 'lucide-react';
import type { Listing } from '../../seatMap/model/types';
import { formatPrice, PERK_LABELS } from '../../seatMap/behavior/utils';

interface ComparisonCardProps {
  listing: Listing;
  onRemove: (listingId: string) => void;
  onView: (listing: Listing) => void;
}

export function ComparisonCard({ listing, onRemove, onView }: ComparisonCardProps) {
  const locationLabel = listing.rowNumber === null
    ? `Section ${listing.sectionLabel}`
    : `Section ${listing.sectionLabel}, Row ${listing.rowNumber}`;

  return (
    <div className="flex gap-3 rounded-lg border border-line bg-white p-3">
      <img
        src={listing.seatViewUrl}
        alt={`View from Section ${listing.sectionLabel}`}
        className="h-18 w-18 shrink-0 rounded-sm object-cover"
      />

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-small font-medium text-ink">{locationLabel}</p>
            <p className="text-small font-normal text-ink-secondary">
              {listing.quantityAvailable} {listing.quantityAvailable === 1 ? 'ticket' : 'tickets'}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-body font-bold text-ink">
              {formatPrice(listing.price)}
              <span className="ml-1 text-caption font-normal text-ink-secondary">ea.</span>
            </p>
            <p className="text-caption font-normal text-ink-muted">Fees Incl.</p>
          </div>
        </div>

        {listing.perks.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {listing.perks.map((perk) => (
              <span
                key={perk}
                className="rounded bg-surface-50 px-1.5 py-0.5 text-caption font-normal leading-tight text-ink-secondary"
              >
                {PERK_LABELS[perk]}
              </span>
            ))}
          </div>
        )}

        <p className="text-caption font-normal text-ink-muted">{listing.delivery.label}</p>

        <div className="mt-1 flex items-center gap-2">
          <button
            type="button"
            onClick={() => onView(listing)}
            className="flex h-8 cursor-pointer items-center rounded border border-line bg-white px-3 text-small font-normal text-ink transition-colors hover:bg-surface-50"
          >
            View
          </button>
          <button
            type="button"
            onClick={() => onRemove(listing.listingId)}
            aria-label={`Remove ${locationLabel} from comparison`}
            title="Remove from comparison"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded border border-line bg-white text-ink-secondary transition-colors hover:bg-surface-50 hover:text-ink"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
