import { hashString } from '../behavior/utils';
import type { DeliveryMethod, Listing } from '../model/types';

/**
 * Days before the event that tickets land, per delivery method: [earliest, latest] lead time.
 * `Listing` has no arrival field and cannot gain one (a new draw on the seeded generator would
 * shift every later listing's price), so the date is derived here from the listing id instead.
 */
export const ARRIVAL_WINDOW_DAYS: Record<DeliveryMethod, [number, number]> = {
  instant_download: [1, 3],
  mobile_transfer: [2, 6],
};

/** Reads the date portion of a display string like "Sat, Jul 5, 2025 at 4:05pm". */
export function parseEventDate(eventDate: string): Date | null {
  const datePart = eventDate.split(' at ')[0].replace(/^[A-Za-z]+,\s*/, '');
  const parsed = new Date(datePart);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** "Wed, Jul 2" — purely relative to the event date, never to the current time. */
export function arrivesByLabel(listing: Listing, eventDate: string): string {
  const event = parseEventDate(eventDate);
  if (!event) return '—';

  const [min, max] = ARRIVAL_WINDOW_DAYS[listing.delivery.method];
  const daysBefore = min + (hashString(listing.listingId) % (max - min + 1));

  const arrival = new Date(event);
  arrival.setDate(arrival.getDate() - daysBefore);
  return arrival.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}
