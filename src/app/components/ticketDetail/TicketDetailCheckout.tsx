import { useState } from 'react';
import { SelectChevron } from '../chrome/Icon';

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

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div className="relative flex h-12 flex-1 items-center justify-between rounded-[4px] border border-line bg-white px-3 text-small text-ink has-[:focus-visible]:ring-1 has-[:focus-visible]:ring-[#CE3197]">
        <span className="truncate">
          {quantity} {quantity === 1 ? 'ticket' : 'tickets'}
        </span>
        <SelectChevron />
        <select
          aria-label="Ticket quantity"
          value={quantity}
          onChange={(e) => setQuantity(Number(e.target.value))}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        >
          {Array.from({ length: quantityAvailable }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {n} {n === 1 ? 'ticket' : 'tickets'}
            </option>
          ))}
        </select>
      </div>
      <button
        type="button"
        className="h-12 flex-1 cursor-pointer rounded-[4px] bg-[#CE3197] text-body font-medium text-white transition-colors hover:bg-[#B72A86] active:bg-[#A02475]"
      >
        Checkout
      </button>
    </div>
  );
}
