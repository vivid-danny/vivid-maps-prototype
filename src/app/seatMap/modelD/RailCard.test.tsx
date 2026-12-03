import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Listing } from '../model/types';
import { RailCard } from './RailCard';

function createListing(overrides: Partial<Listing> = {}): Listing {
  return {
    listingId: overrides.listingId ?? 'listing-1',
    sectionId: overrides.sectionId ?? '214',
    sectionLabel: overrides.sectionLabel ?? '214',
    rowId: overrides.rowId ?? null,
    rowNumber: overrides.rowNumber ?? null,
    seatIds: overrides.seatIds ?? [],
    price: overrides.price ?? 10000,
    seatViewUrl: overrides.seatViewUrl ?? 'seat-view.png',
    perks: overrides.perks ?? [],
    dealScore: overrides.dealScore ?? 5.5,
    viewScore: overrides.viewScore ?? 5,
    isObstructed: overrides.isObstructed ?? false,
    sectionInventory: overrides.sectionInventory ?? 'medium',
    quantityAvailable: overrides.quantityAvailable ?? 2,
    feePerTicket: overrides.feePerTicket ?? 1000,
    delivery: overrides.delivery ?? {
      method: 'mobile_transfer',
      label: 'Mobile Transfer',
      description: 'Transferred to your phone',
    },
    isUnmapped: overrides.isUnmapped,
    isSectionUnmapped: overrides.isSectionUnmapped,
  };
}

function props(listing: Listing) {
  return {
    listing,
    accentColor: '#4C85D0',
    isSelected: false,
    onClick: () => {},
    onClose: () => {},
  };
}

describe('RailCard', () => {
  it('names the section, row and seats, and the price per ticket', () => {
    const markup = renderToStaticMarkup(
      <RailCard
        {...props(createListing({ rowNumber: 4, seatIds: ['214:4:s20', '214:4:s21'], price: 81000 }))}
      />,
    );
    expect(markup).toContain('Section 214');
    expect(markup).toContain('Row 4');
    expect(markup).toContain('Seats 20-21');
    expect(markup).toContain('$810');
  });

  /** The compact card is its own object, not the list row: the seat view runs
   *  the full width across the top rather than sitting in a 100px lane. */
  it('runs the seat view full width across the top of the card', () => {
    const markup = renderToStaticMarkup(<RailCard {...props(createListing())} />);
    expect(markup).toContain('w-full');
    expect(markup).not.toContain('w-[100px]');
  });

  it('badges an unobstructed view and seats together over the photo', () => {
    const markup = renderToStaticMarkup(
      <RailCard {...props(createListing({ isObstructed: false, quantityAvailable: 3 }))} />,
    );
    expect(markup).toContain('Unobstructed View');
    expect(markup).toContain('Seated Together');
  });

  it('does not claim an unobstructed view for an obstructed listing', () => {
    const markup = renderToStaticMarkup(
      <RailCard {...props(createListing({ isObstructed: true }))} />,
    );
    expect(markup).not.toContain('Unobstructed View');
    expect(markup).toContain('Obstructed View');
  });

  it('does not claim seats together for a single ticket', () => {
    const markup = renderToStaticMarkup(
      <RailCard {...props(createListing({ quantityAvailable: 1 }))} />,
    );
    expect(markup).not.toContain('Seated Together');
  });

  it('names the section without a row when the listing is rowless', () => {
    const markup = renderToStaticMarkup(
      <RailCard {...props(createListing({ rowNumber: null, isSectionUnmapped: true }))} />,
    );
    expect(markup).toContain('Section 214');
    expect(markup).not.toContain('Row null');
  });

  /** The carousel has no handle, so the card carries the way back to the list. */
  it('offers a close control that returns to the list', () => {
    const markup = renderToStaticMarkup(<RailCard {...props(createListing())} />);
    expect(markup).toContain('Back to all tickets');
  });

  it('keeps close as its own button, not nested inside the card button', () => {
    const markup = renderToStaticMarkup(<RailCard {...props(createListing())} />);
    const closeIndex = markup.indexOf('Back to all tickets');
    const cardButtonEnd = markup.indexOf('</button>');
    // The card button must close before the close button opens.
    expect(cardButtonEnd).toBeLessThan(closeIndex);
  });
});
