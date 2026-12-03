import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { EventInfo, Listing } from '../model/types';
import { DetailSheet, resolveRelease, SHEET_SNAP } from './DetailSheet';

const EVENT: EventInfo = {
  eventName: 'Test Event',
  eventDate: 'Sat, Jun 6 · 7:00 PM',
  venueName: 'Test Arena',
  venueAddress: '1 Main St',
};

function listing(overrides: Partial<Listing> = {}): Listing {
  return {
    listingId: 'l-1',
    sectionId: '214',
    sectionLabel: '214',
    rowId: '19',
    rowNumber: 19,
    seatIds: ['214:19:s5', '214:19:s6'],
    price: 12500,
    seatViewUrl: '/seat-view.jpg',
    perks: [],
    dealScore: 8,
    viewScore: 7,
    isObstructed: false,
    sectionInventory: 'medium',
    quantityAvailable: 2,
    feePerTicket: 1500,
    delivery: { method: 'instant_download', label: 'Instant Download', description: 'Ready now.' },
    ...overrides,
  } as Listing;
}

function props(overrides: Partial<React.ComponentProps<typeof DetailSheet>> = {}) {
  return {
    listing: listing(),
    eventInfo: EVENT,
    quantity: 2,
    onQuantityChange: () => {},
    isSaved: false,
    isAtCapacity: false,
    onToggleSave: () => {},
    onClose: () => {},
    onSnapChange: () => {},
    onAnimationComplete: () => {},
    ...overrides,
  };
}

describe('DetailSheet', () => {
  it('composes the shared detail sections without the photo header or checkout block', () => {
    const html = renderToStaticMarkup(<DetailSheet {...props()} />);
    expect(html).toContain('Section 214');
    expect(html).toContain('Save to compare');
    expect(html).toContain('Checkout');
    expect(html).toContain('Delivery');
    expect(html).toContain('Test Arena');
    // TicketDetailHeader's back and compare chips are replaced by the header row.
    expect(html).not.toContain('Back');
    expect(html).toContain('aria-label="Close"');
  });

  it('prints the section heading once, with the under-photo block price only', () => {
    const html = renderToStaticMarkup(
      <DetailSheet {...props({ onSeeAllInSection: () => {} })} />,
    );
    expect(html.match(/>Section 214</g)).toHaveLength(1);
    expect(html).toContain('Fees Incl.');
    expect(html).toContain('See all tickets in this section');
  });

  it('shows Seated Together only when more than one ticket is available', () => {
    expect(renderToStaticMarkup(<DetailSheet {...props()} />)).toContain('Seated Together');
    const single = renderToStaticMarkup(
      <DetailSheet {...props({ listing: listing({ quantityAvailable: 1 }) })} />,
    );
    expect(single).not.toContain('Seated Together');
  });

  it('shows the Notes section only for an unmapped section', () => {
    expect(renderToStaticMarkup(<DetailSheet {...props()} />)).not.toContain('Notes');
    const html = renderToStaticMarkup(
      <DetailSheet {...props({ listing: listing({ isSectionUnmapped: true }) })} />,
    );
    expect(html).toContain('Notes');
    expect(html).toContain("We don&#x27;t recognize the row(s) listed for this ticket");
  });

  it('opens at the peek snap point', () => {
    expect(SHEET_SNAP.peek).toBeLessThan(SHEET_SNAP.expanded);
  });
});

describe('resolveRelease', () => {
  const peekY = 300;

  it('settles on the nearest stop when released slowly', () => {
    expect(resolveRelease({ y: 100, velocityY: 0, peekY })).toBe('expanded');
    expect(resolveRelease({ y: 200, velocityY: 0, peekY })).toBe('peek');
    expect(resolveRelease({ y: 310, velocityY: 0, peekY })).toBe('peek');
  });

  it('dismisses only once pulled 120px below peek', () => {
    expect(resolveRelease({ y: 400, velocityY: 0, peekY })).toBe('peek');
    expect(resolveRelease({ y: 420, velocityY: 0, peekY })).toBe('peek');
    expect(resolveRelease({ y: 421, velocityY: 0, peekY })).toBe('close');
  });

  it('lets a fast flick win regardless of position', () => {
    expect(resolveRelease({ y: 250, velocityY: -800, peekY })).toBe('expanded');
    expect(resolveRelease({ y: 50, velocityY: 800, peekY })).toBe('peek');
    expect(resolveRelease({ y: 305, velocityY: 800, peekY })).toBe('close');
    expect(resolveRelease({ y: 340, velocityY: -800, peekY })).toBe('peek');
  });
});
