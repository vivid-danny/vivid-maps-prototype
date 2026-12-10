import { Users } from 'lucide-react';
import type { Listing, EventInfo, LayoutMode } from '../../seatMap/model/types';
import { TicketDetailHeader } from './TicketDetailHeader';
import { TicketDetailInfo } from './TicketDetailInfo';
import { TicketDetailCheckout } from './TicketDetailCheckout';
import { TicketDetailEventInfo } from './TicketDetailEventInfo';
import { TicketDetailDelivery } from './TicketDetailDelivery';
import { TicketDetailPerks } from './TicketDetailPerks';
import { DetailRow, DetailSection } from './DetailPrimitives';

interface TicketDetailProps {
  listing: Listing;
  eventInfo: EventInfo;
  layoutMode: LayoutMode;
  initialQuantity: number;
  onBack: () => void;
  /** Returns to the list with this listing's section selected. */
  onSeeAllInSection?: () => void;
  /** The save-to-compare affordance. Hidden under `off`, which has no comparison. */
  showCompare?: boolean;
  isCompared: boolean;
  isComparisonFull: boolean;
  onToggleCompare: () => void;
  className?: string;
}

export function TicketDetail({
  listing,
  eventInfo,
  layoutMode,
  initialQuantity,
  onBack,
  onSeeAllInSection,
  showCompare = true,
  isCompared,
  isComparisonFull,
  onToggleCompare,
  className = '',
}: TicketDetailProps) {
  const isMobile = layoutMode === 'mobile';

  return (
    <div className={`flex flex-col min-h-0 bg-white ${className}`}>
      <div className="scroll-gutter flex-1 overflow-y-auto">
        <TicketDetailHeader
          seatViewUrl={listing.seatViewUrl}
          sectionLabel={listing.sectionLabel}
          layoutMode={layoutMode}
          onBack={onBack}
          showCompare={showCompare}
          isCompared={isCompared}
          isComparisonFull={isComparisonFull}
          onToggleCompare={onToggleCompare}
        />
        <TicketDetailInfo
          listing={listing}
          onSeeAllInSection={onSeeAllInSection}
          layoutMode={layoutMode}
        />
        {!isMobile && (
          <TicketDetailCheckout
            quantityAvailable={listing.quantityAvailable}
            initialQuantity={initialQuantity}
            className="px-4 pt-4"
          />
        )}
        <TicketDetailEventInfo eventInfo={eventInfo} divider={isMobile} />
        <TicketDetailDelivery delivery={listing.delivery} />
        <TicketDetailPerks listing={listing} perks={listing.perks} />
        {listing.quantityAvailable > 1 && (
          <DetailSection label="Seated Together" collapsible>
            <DetailRow
              icon={<Users className="h-[22px] w-[22px]" strokeWidth={1.75} />}
              title="Seated Together"
              description={
                listing.rowNumber !== null && !listing.isSectionUnmapped
                  ? `Experience it live — together in Row ${listing.rowNumber}.`
                  : 'Experience it live — together.'
              }
            />
          </DetailSection>
        )}
        {listing.isSectionUnmapped && (
          <DetailSection label="Notes" collapsible>
            <p className="text-caption font-normal text-ink-secondary">
              {"We don't recognize the row(s) listed for this ticket, so we're displaying it in the last row of this section."}
            </p>
          </DetailSection>
        )}
      </div>
      {isMobile && (
        <TicketDetailCheckout
          quantityAvailable={listing.quantityAvailable}
          initialQuantity={initialQuantity}
          className="shrink-0 border-t border-line-thin bg-white px-4 py-4"
        />
      )}
    </div>
  );
}
