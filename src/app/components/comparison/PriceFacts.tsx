import { BellRing } from 'lucide-react';
import type { Listing } from '../../seatMap/model/types';
import { getPriceStats } from '../../seatMap/behavior/comparison';
import { formatPrice } from '../../seatMap/behavior/utils';

interface PriceFactsProps {
  /** Every listing for the event — these are market facts, not tray-only figures. */
  listings: Listing[];
  eventName: string;
}

const QUESTION = 'text-body font-bold text-ink';
const ANSWER = 'mt-1 text-small font-normal text-ink-secondary';

/**
 * Production's lowest/average price copy, reused from the event page's Q&A block: a bold
 * question, then the figure bolded inline. Sits below the compared listings so the buyer
 * reads their picks first and the market context second.
 *
 * The answers deliberately don't restate the question or repeat the event name — both are
 * already on screen, and three repetitions of a long matchup title read as filler.
 */
export function PriceFacts({ listings, eventName }: PriceFactsProps) {
  const stats = getPriceStats(listings);
  if (!stats) return null;

  return (
    <div className="mt-3 flex flex-col gap-8 pt-8">
      <div>
        <h3 className={QUESTION}>What is the lowest price?</h3>
        <p className={ANSWER}>
          Tickets start at <span className="font-bold text-ink">{formatPrice(stats.lowest)}</span>.
        </p>
      </div>

      <div>
        <h3 className={QUESTION}>What is the average price of {eventName} tickets?</h3>
        <p className={ANSWER}>
          The average ticket is{' '}
          <span className="font-bold text-ink">{formatPrice(stats.average)}</span>.
        </p>
      </div>

      <div>
        <h3 className={QUESTION}>Want to get updates about these listings?</h3>
        <p className={ANSWER}>We'll email you when prices change on anything you're comparing.</p>
        <button
          type="button"
          className="mt-3 flex h-10 cursor-pointer items-center gap-2 self-start rounded border border-line bg-white px-4 text-small font-medium text-ink transition-colors hover:bg-surface-50"
        >
          <BellRing className="h-3.5 w-3.5" />
          Send me updates
        </button>
      </div>
    </div>
  );
}
