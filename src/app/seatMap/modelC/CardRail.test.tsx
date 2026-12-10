import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Listing } from '../model/types';
import { CardRail, type CardRailProps } from './CardRail';

function railProps(listings: Listing[]): CardRailProps {
  return {
    listings,
    zoneColorBySectionId: new Map(),
    selectedListingId: null,
    onCenterListing: () => {},
    onExpand: () => {},
    hasActiveFilters: false,
    onClearFilters: () => {},
    onRaiseDrawer: () => {},
    comparedListingIds: new Set<string>(),
    isComparisonFull: false,
    onToggleCompare: () => {},
  };
}

/**
 * Review Focus 5: filters can empty the rail. A blank strip floating over the
 * map with no way back up is the failure mode — the buyer has lost the list and
 * has nothing to press.
 */
describe('CardRail', () => {
  it('offers a way back up when filters have emptied the rail', () => {
    const markup = renderToStaticMarkup(
      <CardRail {...railProps([])} hasActiveFilters onClearFilters={() => {}} />,
    );
    expect(markup).toContain('No tickets match these filters');
    expect(markup).toContain('Clear filters');
  });

  it('offers the list when the rail is empty for any other reason', () => {
    const markup = renderToStaticMarkup(<CardRail {...railProps([])} hasActiveFilters={false} />);
    expect(markup).toContain('Back to list');
  });
});
