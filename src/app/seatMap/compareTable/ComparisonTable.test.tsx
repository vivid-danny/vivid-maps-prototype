import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Listing } from '../model/types';
import type { SectionManifestEntry } from '../maplibre/useVenueManifest';
import { ComparisonTable } from './ComparisonTable';
import { COMPARE_ROWS } from './rows';

const EVENT_DATE = 'Sat, Jul 5, 2025 at 4:05pm';
const SECTION_LABELS = ['101', '202', '303'];

function listing(index: number, overrides: Partial<Listing> = {}): Listing {
  const label = SECTION_LABELS[index] ?? String(400 + index);
  return {
    listingId: `l-${index}`,
    sectionId: label,
    sectionLabel: label,
    rowId: '19',
    rowNumber: 19,
    seatIds: [`${label}:19:s5`, `${label}:19:s6`],
    price: 10_000 + index * 1_000,
    seatViewUrl: `https://example.test/view-${index}.jpg`,
    perks: [],
    dealScore: 6 + index,
    viewScore: 5,
    isObstructed: false,
    sectionInventory: 'medium',
    quantityAvailable: 2,
    feePerTicket: 1_000,
    delivery: { method: 'mobile_transfer', label: 'Mobile transfer', description: '' },
    ...overrides,
  };
}

function props(count: number, overrides: Partial<Listing> = {}) {
  const listings = Array.from({ length: count }, (_, index) => listing(index, overrides));
  const sectionCenters = new Map<string, SectionManifestEntry>(
    listings.map((item, index) => [
      item.sectionId,
      { center: [index * 0.01, index * 0.02] as [number, number], rows: {} },
    ]),
  );
  return {
    listings,
    eventDate: EVENT_DATE,
    sectionCenters,
    zoneColorBySectionId: new Map<string, string>(),
    onSelectListing: () => {},
  };
}

describe('ComparisonTable', () => {
  it('keeps every attribute label in a sticky first column at five listings', () => {
    const html = renderToStaticMarkup(<ComparisonTable {...props(5)} />);
    for (const row of COMPARE_ROWS) expect(html).toContain(row.label.replace('&', '&amp;'));
    expect(html.match(/sticky/g)?.length).toBeGreaterThanOrEqual(COMPARE_ROWS.length);
  });

  it('prints each attribute label once, not once per column', () => {
    const html = renderToStaticMarkup(<ComparisonTable {...props(3)} />);
    expect(html.match(/>Seat view</g)).toHaveLength(1);
  });

  it('renders one column per listing', () => {
    const html = renderToStaticMarkup(<ComparisonTable {...props(3)} />);
    expect(html).toContain('repeat(3,');
    for (const label of SECTION_LABELS) expect(html).toContain(`>${label}<`);
  });

  it('badges the recommended column and only that one', () => {
    const html = renderToStaticMarkup(<ComparisonTable {...props(3)} />);
    expect(html.match(/Recommended/g)).toHaveLength(1);
  });

  it('shows no badge for a single saved listing', () => {
    expect(renderToStaticMarkup(<ComparisonTable {...props(1)} />)).not.toContain('Recommended');
  });

  it('prints the fees qualifier beside the price', () => {
    expect(renderToStaticMarkup(<ComparisonTable {...props(2)} />)).toContain('Fees Incl.');
  });

  it('renders a seat view with no URL without a broken image', () => {
    const html = renderToStaticMarkup(<ComparisonTable {...props(2, { seatViewUrl: '' })} />);
    expect(html).not.toContain('<img');
    expect(html).toContain('<button');
  });
});
