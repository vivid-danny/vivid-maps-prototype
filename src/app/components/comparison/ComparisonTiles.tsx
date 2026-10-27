import type { Listing } from '../../seatMap/model/types';

interface ComparisonTilesProps {
  listings: Listing[];
  isMobile: boolean;
  onOpen: () => void;
}

/**
 * The comparison tray — a stack of seat-view squares over the bottom-left of the
 * map. The whole group is one tap target that opens the comparison view.
 * Hidden entirely until the buyer marks a first listing.
 */
export function ComparisonTiles({ listings, isMobile, onOpen }: ComparisonTilesProps) {
  if (listings.length === 0) return null;

  const tileSize = isMobile ? 44 : 56;
  const label = `Compare ${listings.length} ${listings.length === 1 ? 'listing' : 'listings'}`;

  return (
    <div className="absolute bottom-3 left-3 z-[45]">
      <button
        type="button"
        onClick={onOpen}
        aria-label={label}
        title={label}
        className="group relative flex cursor-pointer items-center transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0"
      >
        {listings.map((listing, index) => (
          <span
            key={listing.listingId}
            className="compare-tile block overflow-hidden rounded-md ring-2 ring-white"
            style={{
              width: tileSize,
              height: tileSize,
              marginLeft: index === 0 ? 0 : -(tileSize * 0.3),
              zIndex: index,
              boxShadow: '0 4px 10px rgba(4, 9, 44, 0.25)',
            }}
          >
            <img
              src={listing.seatViewUrl}
              alt=""
              aria-hidden
              className="h-full w-full object-cover"
            />
          </span>
        ))}
        <span
          className="absolute -right-1.5 -top-1.5 z-10 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#D63384] px-1 text-caption font-bold leading-none text-white ring-2 ring-white"
        >
          {listings.length}
        </span>
      </button>
    </div>
  );
}
