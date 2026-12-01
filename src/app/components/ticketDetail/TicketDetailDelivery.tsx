import { Smartphone, Download } from 'lucide-react';
import type { DeliveryInfo } from '../../seatMap/model/types';
import { DetailRow, DetailSection } from './DetailPrimitives';

interface TicketDetailDeliveryProps {
  delivery: DeliveryInfo;
}

export function TicketDetailDelivery({ delivery }: TicketDetailDeliveryProps) {
  const Icon = delivery.method === 'instant_download' ? Download : Smartphone;

  return (
    <DetailSection label="Delivery">
      <DetailRow
        icon={<Icon className="h-[22px] w-[22px]" strokeWidth={1.75} />}
        title={delivery.label}
        description={delivery.description}
      />
    </DetailSection>
  );
}
