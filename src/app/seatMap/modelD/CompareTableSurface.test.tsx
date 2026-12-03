import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { LayoutMode, Listing } from '../model/types';
import { CompareTableModal } from './CompareTableModal';
import { CompareTableSheet } from './CompareTableSheet';
import type { CompareTableSurfaceProps } from './CompareTableSurface';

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

function surfaceProps(
  listings: Listing[],
  { isOpen, layoutMode }: { isOpen: boolean; layoutMode: LayoutMode },
): CompareTableSurfaceProps {
  return {
    isOpen,
    listings,
    zoneColorBySectionId: new Map(),
    layoutMode,
    onClose: () => {},
    onClearAll: () => {},
    onRemove: () => {},
    onView: () => {},
  };
}

const SURFACES = [
  ['modal', CompareTableModal, 'desktop'],
  ['sheet', CompareTableSheet, 'mobile'],
] as const;

describe('compare table surfaces', () => {
  it.each(SURFACES)('renders nothing while closed (%s)', (_name, Surface, layoutMode) => {
    expect(
      renderToStaticMarkup(
        <Surface {...surfaceProps([createListing()], { isOpen: false, layoutMode })} />,
      ),
    ).toBe('');
  });

  it.each(SURFACES)('carries the header controls when open (%s)', (_name, Surface, layoutMode) => {
    const markup = renderToStaticMarkup(
      <Surface {...surfaceProps([createListing()], { isOpen: true, layoutMode })} />,
    );
    expect(markup).toContain('Compare tickets');
    expect(markup).toContain('Clear all');
  });

  /**
   * A filter change can empty the comparison while the surface is open —
   * `useComparison` reconciles its ids against the quantity-filtered set. The
   * surface must say what to do about it rather than render a bare header.
   */
  it.each(SURFACES)(
    'invites the buyer to add tickets when the set is empty (%s)',
    (_name, Surface, layoutMode) => {
      const markup = renderToStaticMarkup(
        <Surface {...surfaceProps([], { isOpen: true, layoutMode })} />,
      );
      expect(markup).toContain('Nothing to compare yet');
      expect(markup).not.toContain('$0');
    },
  );
});
