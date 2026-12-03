import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { animate, motion, useDragControls, useMotionValue, useTransform } from 'motion/react';
import { Users } from 'lucide-react';
import type { EventInfo, Listing } from '../model/types';
import { DealScorePill } from '../../components/listingRow/DealScorePill';
import { formatPrice } from '../behavior/utils';
import { TicketDetailEventInfo } from '../../components/ticketDetail/TicketDetailEventInfo';
import { TicketDetailDelivery } from '../../components/ticketDetail/TicketDetailDelivery';
import { TicketDetailPerks } from '../../components/ticketDetail/TicketDetailPerks';
import { DetailRow, DetailSection } from '../../components/ticketDetail/DetailPrimitives';
import { DetailSheetHeader } from './DetailSheetHeader';
import { DetailStickyBar } from './DetailStickyBar';

/** Visible height of the sheet at each stop, as a fraction of the viewport. */
export const SHEET_SNAP = { peek: 0.6, expanded: 0.92 } as const;

type Snap = 'peek' | 'expanded';
type Release = Snap | 'close';

/** A release faster than this (px/s) picks the next stop in its direction, wherever it lands. */
const FLICK_VELOCITY = 500;
/** Slow releases dismiss once the sheet has been pulled this far (px) below peek. */
const DISMISS_DISTANCE = 120;
const FALLBACK_VIEWPORT_HEIGHT = 800;
const SETTLE = { duration: 0.28, ease: 'easeOut' } as const;

/**
 * Where a drag release goes. `y` is the sheet's offset from fully expanded, so 0 is
 * expanded and `peekY` is peek; larger is lower. A flick wins by direction alone
 * (down: peek, then close; up: peek, then expanded); otherwise the nearest stop does.
 */
export function resolveRelease({
  y,
  velocityY,
  peekY,
}: {
  y: number;
  velocityY: number;
  peekY: number;
}): Release {
  if (velocityY > FLICK_VELOCITY) return y < peekY ? 'peek' : 'close';
  if (velocityY < -FLICK_VELOCITY) return y > peekY ? 'peek' : 'expanded';
  if (y > peekY + DISMISS_DISTANCE) return 'close';
  return y < peekY / 2 ? 'expanded' : 'peek';
}

function readViewportHeight() {
  return typeof window === 'undefined' ? FALLBACK_VIEWPORT_HEIGHT : window.innerHeight;
}

interface DetailSheetProps {
  listing: Listing;
  eventInfo: EventInfo;
  quantity: number;
  onQuantityChange: (quantity: number) => void;
  isSaved: boolean;
  isAtCapacity: boolean;
  onToggleSave: () => void;
  onClose: () => void;
  onSeeAllInSection?: () => void;
  /** Fires as a drag starts settling on a snap point (and with `peek` on mount) — the root receding depends on it. */
  onSnapChange: (snap: Snap) => void;
  /** Fires when the open or close animation finishes, advancing `detailPhase`. */
  onAnimationComplete: () => void;
}

/**
 * Model C's mobile ticket detail: a sheet over the live map rather than a page.
 *
 * Position is a `y` translate on a fixed-height (expanded) element anchored to the
 * bottom, so the map stays visible above it and nothing re-lays out while dragging.
 * Only the handle and header row start a drag; the content below scrolls on its own
 * and the map keeps its pinch and pan. The sticky bar counter-translates across the
 * peek-to-expanded range only, so it stays at the visible bottom while the sheet sits at
 * peek and travels with the sheet everywhere else. The sheet never touches the
 * map: resizing the canvas is the root's job, off `onAnimationComplete`.
 */
export function DetailSheet({
  listing,
  eventInfo,
  quantity,
  onQuantityChange,
  isSaved,
  isAtCapacity,
  onToggleSave,
  onClose,
  onSeeAllInSection,
  onSnapChange,
  onAnimationComplete,
}: DetailSheetProps) {
  const [viewportHeight, setViewportHeight] = useState(readViewportHeight);
  const [snap, setSnap] = useState<Snap>('peek');
  const controls = useDragControls();

  const sheetHeight = viewportHeight * SHEET_SNAP.expanded;
  const peekY = viewportHeight * (SHEET_SNAP.expanded - SHEET_SNAP.peek);
  const y = useMotionValue(sheetHeight);

  // Latest values for callbacks that outlive a render (animation completions).
  const latest = useRef({ snap, sheetHeight, peekY, onSnapChange, onAnimationComplete, onClose });
  latest.current = { snap, sheetHeight, peekY, onSnapChange, onAnimationComplete, onClose };

  // Cancels the sheet's travel only across peek -> expanded, so the bar rides with the
  // sheet while it opens, closes or is dragged away. `peekY` is read through the ref so
  // a viewport change is picked up without rebuilding the transform.
  const stickyBarY = useTransform(y, (v) => -Math.min(v, latest.current.peekY));

  // How much of the sheet currently sits below the fold. The scrolling body carries it
  // as bottom padding so its last section can still reach the visible window at peek.
  const hiddenBelowFold = useTransform(y, (v) => Math.max(0, Math.min(v, latest.current.peekY)));
  const isClosing = useRef(false);

  // Open: slide up from below to peek. Strict Mode cleanup stops it; a rerun restarts it.
  useEffect(() => {
    // A fresh mount always opens at peek; the root's snap may still say expanded when
    // this sheet replaces another one (keyed per listing) without a close in between.
    latest.current.onSnapChange('peek');
    const opening = animate(y, latest.current.peekY, {
      ...SETTLE,
      onComplete: () => latest.current.onAnimationComplete(),
    });
    return () => opening.stop();
  }, [y]);

  useEffect(() => {
    const onResize = () => setViewportHeight(window.innerHeight);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Keep the resting position in step with the viewport (rotation, browser chrome).
  useEffect(() => {
    if (isClosing.current || y.isAnimating()) return;
    y.set(snap === 'expanded' ? 0 : peekY);
  }, [viewportHeight, snap, peekY, y]);

  const close = useCallback(() => {
    if (isClosing.current) return;
    isClosing.current = true;
    latest.current.onClose();
    animate(y, latest.current.sheetHeight, {
      ...SETTLE,
      onComplete: () => latest.current.onAnimationComplete(),
    });
  }, [y]);

  const settleOn = useCallback(
    (target: Snap) => {
      const changed = target !== latest.current.snap;
      setSnap(target);
      // Reported at the start of the settle, not its end, so the page behind recedes
      // (or returns) while the sheet is still moving instead of snapping afterwards.
      if (changed) latest.current.onSnapChange(target);
      animate(y, target === 'expanded' ? 0 : latest.current.peekY, SETTLE);
    },
    [y],
  );

  const startDrag = (event: ReactPointerEvent) => {
    // A tap on the close button or quantity select is a tap, not the start of a drag.
    if ((event.target as HTMLElement).closest('button, select, a, input')) return;
    controls.start(event);
  };

  return (
    <motion.div
      role="dialog"
      aria-label={`Section ${listing.sectionLabel} tickets`}
      className="absolute inset-x-0 bottom-0 z-[60] flex flex-col rounded-t-2xl bg-white shadow-[0_-4px_24px_rgba(4,9,44,0.16)]"
      style={{ height: sheetHeight, y }}
      drag="y"
      dragListener={false}
      dragControls={controls}
      dragElastic={0.05}
      dragMomentum={false}
      dragConstraints={{ top: 0, bottom: sheetHeight }}
      onDragEnd={(_, info) => {
        const target = resolveRelease({ y: y.get(), velocityY: info.velocity.y, peekY });
        if (target === 'close') close();
        else settleOn(target);
      }}
    >
      <div onPointerDown={startDrag} className="shrink-0 cursor-grab touch-none">
        <div className="flex justify-center pt-2">
          <div aria-hidden className="h-1 w-10 rounded-full bg-line" />
        </div>
        <DetailSheetHeader
          listing={listing}
          quantity={quantity}
          onQuantityChange={onQuantityChange}
          onClose={close}
        />
      </div>
      {/* The sheet is a fixed-height box translated down, so at peek its lower part
          sits below the viewport. Scrolling still has to work there — the body is
          padded by however much of the box is currently off-screen, so the last
          section can always travel up into view. The header and the sticky bar are
          outside this element, which is what keeps them pinned. */}
      <motion.div
        className="scroll-gutter min-h-0 flex-1 overflow-y-auto overscroll-contain"
        style={{ paddingBottom: hiddenBelowFold }}
      >
        <img
          src={listing.seatViewUrl}
          alt={`View from section ${listing.sectionLabel}`}
          className="aspect-[16/9] w-full object-cover"
        />
        {/* The header row already names section, row and seats, so this block is price
            only — price leading on the left, deal score answering on the right, as the
            design has it. The see-all link gets its own line rather than competing with
            the price for the left column. */}
        <div className="flex items-start justify-between gap-3 px-4 pt-4">
          <div className="min-w-0">
            <p className="text-[20px] font-bold leading-[25px] text-ink">
              {formatPrice(listing.price)}
              <span className="text-caption font-normal text-ink-muted"> ea</span>
            </p>
            <p className="text-caption font-normal text-ink-secondary">Fees Incl.</p>
          </div>
          <div className="shrink-0">
            <DealScorePill score={listing.dealScore} />
          </div>
        </div>
        {onSeeAllInSection && (
          <div className="px-4 pb-2 pt-2">
            <button
              type="button"
              onClick={onSeeAllInSection}
              className="cursor-pointer text-left text-small font-normal text-[#CE3197] hover:underline"
            >
              See all tickets in this section
            </button>
          </div>
        )}
        <TicketDetailEventInfo eventInfo={eventInfo} divider />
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
      </motion.div>
      <motion.div className="relative z-10 shrink-0" style={{ y: stickyBarY }}>
        <DetailStickyBar
          isSaved={isSaved}
          isAtCapacity={isAtCapacity}
          onToggleSave={onToggleSave}
          onCheckout={() => {}}
        />
      </motion.div>
    </motion.div>
  );
}
