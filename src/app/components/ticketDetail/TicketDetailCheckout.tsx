import { useMemo, useState } from 'react';
import { ChipSelect, type SelectOption } from '../chrome/Select';

interface TicketDetailCheckoutProps {
  quantityAvailable: number;
  initialQuantity: number;
  className?: string;
}

/**
 * Production's CTA row: a 48px quantity dropdown and a 48px Checkout button
 * splitting the width with an 8px gap. The native select is laid transparently
 * over the styled control, as every other select in the prototype does.
 */
export function TicketDetailCheckout({
  quantityAvailable,
  initialQuantity,
  className = '',
}: TicketDetailCheckoutProps) {
  const [quantity, setQuantity] = useState(Math.min(initialQuantity, quantityAvailable));

  /** Lower-case "ticket(s)" here — this is body copy beside Checkout, not a
   *  filter chip, and production sets it that way. */
  const quantityOptions = useMemo<ReadonlyArray<SelectOption<number>>>(
    () =>
      Array.from({ length: quantityAvailable }, (_, i) => i + 1).map((n) => ({
        value: n,
        label: `${n} ${n === 1 ? 'ticket' : 'tickets'}`,
      })),
    [quantityAvailable],
  );

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <ChipSelect
        value={quantity}
        options={quantityOptions}
        onChange={setQuantity}
        ariaLabel="Ticket quantity"
        className="relative flex h-12 flex-1 cursor-pointer items-center justify-between rounded-[4px] border border-line bg-white px-3 text-small text-ink focus-visible:ring-1 focus-visible:ring-[#CE3197]"
      />
      <button
        type="button"
        className="h-12 flex-1 cursor-pointer rounded-[4px] bg-[#CE3197] text-body font-medium text-white transition-colors hover:bg-[#B72A86] active:bg-[#A02475]"
      >
        Checkout
      </button>
    </div>
  );
}
