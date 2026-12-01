import { Accessibility, Armchair, BadgeCheck, Crown, Sparkles, UtensilsCrossed } from 'lucide-react';
import type { Listing, Perk } from '../../seatMap/model/types';
import { PERK_LABELS } from '../../seatMap/behavior/utils';
import { DetailRow, DetailSection } from './DetailPrimitives';

interface TicketDetailPerksProps {
  listing: Listing;
  perks: Perk[];
}

const PERK_DESCRIPTIONS: Record<Exclude<Perk, 'aisle'>, string> = {
  front_of_section: 'Front row of the section with unobstructed views.',
  ada_accessible: 'ADA accessible seating with companion seats available.',
  food_and_drink: 'Includes complimentary food and beverages.',
  super_seller: 'Sold by a trusted, high-volume seller.',
  vip: 'VIP experience with premium amenities and exclusive access.',
};

const PERK_ICONS: Record<Perk, typeof Armchair> = {
  aisle: Armchair,
  front_of_section: Sparkles,
  ada_accessible: Accessibility,
  food_and_drink: UtensilsCrossed,
  super_seller: BadgeCheck,
  vip: Crown,
};

function getPerkDescription(perk: Perk, listing: Listing): string {
  if (perk === 'aisle') {
    const ticketCount = listing.quantityAvailable;
    return `Aisle seats are only guaranteed if you buy all ${ticketCount} ${ticketCount === 1 ? 'seat' : 'seats'} on the map.`;
  }

  return PERK_DESCRIPTIONS[perk];
}

export function TicketDetailPerks({ listing, perks }: TicketDetailPerksProps) {
  if (perks.length === 0) return null;

  return (
    <DetailSection label="Seat Features" collapsible>
      {perks.map((perk) => {
        const Icon = PERK_ICONS[perk];
        return (
          <DetailRow
            key={perk}
            icon={<Icon className="h-[22px] w-[22px]" strokeWidth={1.75} />}
            title={PERK_LABELS[perk]}
            description={getPerkDescription(perk, listing)}
          />
        );
      })}
    </DetailSection>
  );
}
