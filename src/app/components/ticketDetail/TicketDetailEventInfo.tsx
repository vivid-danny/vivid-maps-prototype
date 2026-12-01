import { CalendarDays, MapPin } from 'lucide-react';
import type { EventInfo } from '../../seatMap/model/types';
import { DetailRow, DetailSection } from './DetailPrimitives';

export function TicketDetailEventInfo({ eventInfo, divider = true }: TicketDetailEventInfoProps) {
  return (
    <DetailSection divider={divider}>
      <DetailRow
        icon={<CalendarDays className="h-[22px] w-[22px]" strokeWidth={1.75} />}
        title={eventInfo.eventName}
        description={eventInfo.eventDate}
      />
      <DetailRow
        icon={<MapPin className="h-[22px] w-[22px]" strokeWidth={1.75} />}
        title={eventInfo.venueName}
        description={eventInfo.venueAddress}
      />
    </DetailSection>
  );
}

interface TicketDetailEventInfoProps {
  eventInfo: EventInfo;
  divider?: boolean;
}
