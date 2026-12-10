import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { EventInfo, Listing } from '../model/types';
import { ExpandingCard, type ExpandingCardProps } from './ExpandingCard';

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

const EVENT_INFO: EventInfo = {
  eventName: 'Baltimore Orioles vs. New York Yankees',
  eventDate: 'Sat, Jul 5, 2025 at 4:05pm',
  venueName: 'Oriole Park at Camden Yards',
  venueAddress: 'Baltimore, MD',
};

function cardProps(listing: Listing): ExpandingCardProps {
  return {
    listing,
    eventInfo: EVENT_INFO,
    initialQuantity: 2,
    isCompared: false,
    isComparisonFull: false,
    onToggleCompare: () => {},
    onCollapse: () => {},
  };
}

describe('ExpandingCard', () => {
  /** Review Focus 2: a rowless / unmapped listing must not read "Row null". */
  it('names the section without a row when the listing is rowless', () => {
    const markup = renderToStaticMarkup(
      <ExpandingCard {...cardProps(createListing({ rowNumber: null, isSectionUnmapped: true }))} />,
    );
    expect(markup).toContain('Section 214');
    expect(markup).not.toContain('Row null');
  });

  /** Review Focus 4: the quantity filter can exceed what the listing has. */
  it('clamps the quantity control to what the listing actually has', () => {
    const markup = renderToStaticMarkup(
      <ExpandingCard
        {...cardProps(createListing({ quantityAvailable: 2 }))}
        initialQuantity={6}
      />,
    );
    expect(markup).toContain('2 tickets');
    expect(markup).not.toContain('6 tickets');
  });

  /** `listingSeatLabel` already prefixes "Seat"/"Seats" — the header must not repeat it. */
  it('names the seats once, not twice', () => {
    const markup = renderToStaticMarkup(
      <ExpandingCard
        {...cardProps(createListing({ rowNumber: 13, seatIds: ['214:13:s6', '214:13:s7', '214:13:s8'] }))}
      />,
    );
    expect(markup).toContain('Seats 6-8');
    expect(markup).not.toContain('Seats Seats');
  });

  /**
   * Checkout alone, full width. Compare used to sit beside it as an outline
   * variant; saving is the bookmark on the photo now, and two controls for one
   * action read as two decisions.
   */
  it('gives the sticky bar to Checkout alone', () => {
    const markup = renderToStaticMarkup(<ExpandingCard {...cardProps(createListing())} />);
    expect(markup).toContain('Checkout');
    expect(markup).not.toContain('>Compare<');
    expect(markup).toContain('Save Section 214 to compare');
  });

  it('fills the bookmark once the listing is in the comparison', () => {
    const markup = renderToStaticMarkup(
      <ExpandingCard {...cardProps(createListing())} isCompared />,
    );
    expect(markup).toContain('Remove Section 214 from compare');
    expect(markup).toContain('fill="currentColor"');
  });

  it('disables compare at capacity', () => {
    const markup = renderToStaticMarkup(
      <ExpandingCard {...cardProps(createListing())} isComparisonFull isCompared={false} />,
    );
    expect(markup).toContain('disabled');
  });

  /**
   * Only the bottom bar is sticky: the seat view and the header row scroll with
   * the rest of the page, so they must live inside the scroll container.
   */
  it('scrolls the seat view and header row with the page, pinning only the bar', () => {
    const markup = renderToStaticMarkup(<ExpandingCard {...cardProps(createListing())} />);
    const scrollerStart = markup.indexOf('overflow-y-auto');
    const photo = markup.indexOf('<img');
    const checkout = markup.indexOf('Checkout');
    expect(scrollerStart).toBeGreaterThan(-1);
    expect(photo).toBeGreaterThan(scrollerStart);
    expect(checkout).toBeGreaterThan(photo);
  });
});
