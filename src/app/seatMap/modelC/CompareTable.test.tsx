import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Listing } from '../model/types';
import { COMPARE_ROW_KEYS, COMPARE_ROW_LABELS } from './compareRows';
import { CompareTable, type CompareTableProps } from './CompareTable';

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

function baseProps(listings: Listing[]): CompareTableProps {
  return {
    listings,
    zoneColorBySectionId: new Map(),
    layoutMode: 'desktop',
    onRemove: () => {},
    onView: () => {},
  };
}

describe('CompareTable', () => {
  it.each([
    ['desktop' as const, 120],
    ['mobile' as const, 112],
  ])('insets %s snap positions past the pinned label column', (layoutMode, labelWidth) => {
    const markup = renderToStaticMarkup(
      <CompareTable {...baseProps([createListing()])} layoutMode={layoutMode} />,
    );
    // Without this, `scroll-snap-align: start` parks a listing column at
    // scrollLeft 0 — behind the pinned labels.
    expect(markup).toContain(`scroll-padding-left:${labelWidth}px`);
  });

  it('renders one label cell per row key, once', () => {
    const markup = renderToStaticMarkup(<CompareTable {...baseProps([createListing()])} />);
    for (const label of Object.values(COMPARE_ROW_LABELS)) {
      expect(markup.split(label).length - 1).toBe(1);
    }
  });

  it('renders the same number of value cells for every column', () => {
    const markup = renderToStaticMarkup(
      <CompareTable
        {...baseProps([
          createListing({ listingId: 'a' }),
          createListing({ listingId: 'b', perks: [], sectionId: '996' }),
        ])}
      />,
    );
    expect(markup.split('data-compare-cell').length - 1).toBe(COMPARE_ROW_KEYS.length * 2);
  });

  it('renders an em-dash for an absent value rather than an empty cell', () => {
    const markup = renderToStaticMarkup(
      <CompareTable {...baseProps([createListing({ perks: [], sectionId: '996' })])} />,
    );
    expect(markup).toContain('—');
    expect(markup).not.toContain('undefined');
  });

  it('names the section without a row when the listing is rowless', () => {
    const markup = renderToStaticMarkup(
      <CompareTable {...baseProps([createListing({ rowNumber: null, isSectionUnmapped: true })])} />,
    );
    expect(markup).toContain('Section 214');
    expect(markup).not.toContain('Row null');
  });

  it('offers checkout and view-details per column', () => {
    const markup = renderToStaticMarkup(
      <CompareTable
        {...baseProps([createListing({ listingId: 'a' }), createListing({ listingId: 'b' })])}
      />,
    );
    expect(markup.split('Checkout').length - 1).toBe(2);
    expect(markup.split('View Details').length - 1).toBe(2);
    expect(markup).not.toContain('View on map');
  });
});
