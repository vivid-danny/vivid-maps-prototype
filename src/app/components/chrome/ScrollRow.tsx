import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * A horizontally scrolling row with an arrow at each overflowing edge.
 *
 * The filter row holds between three and five chips depending on the
 * comparison model, and under model B they no longer fit the sidebar. Letting
 * each chip keep its own width and scrolling the row is the only treatment
 * that never shortens a label — a buyer who has selected "Club Reserved"
 * should read "Club Reserved", not "Club Reser…" or "Zones (1)".
 */

interface ScrollAffordance {
  canScrollLeft: boolean;
  canScrollRight: boolean;
}

interface ScrollMetrics {
  scrollLeft: number;
  scrollWidth: number;
  clientWidth: number;
}

/**
 * A pixel of slack at both ends. Sub-pixel layout leaves `scrollLeft` a
 * fraction short of the true end and can make `scrollWidth` exceed
 * `clientWidth` on a row that visibly fits; either would strand an arrow that
 * scrolls nothing.
 */
const EDGE_EPSILON = 1;

export function resolveScrollAffordance({
  scrollLeft,
  scrollWidth,
  clientWidth,
}: ScrollMetrics): ScrollAffordance {
  const maxScroll = scrollWidth - clientWidth;
  if (maxScroll <= EDGE_EPSILON) return { canScrollLeft: false, canScrollRight: false };
  return {
    canScrollLeft: scrollLeft > EDGE_EPSILON,
    canScrollRight: scrollLeft < maxScroll - EDGE_EPSILON,
  };
}

/**
 * Overlaid rather than laid out beside the chips: in a 40%-width sidebar a
 * permanent pair of arrows would cost the row ~56px it doesn't have. Each one
 * appears only while its direction can move, over a white fade that tells the
 * buyer the row continues underneath it.
 */
function ScrollArrow({
  direction,
  onClick,
}: {
  direction: 'left' | 'right';
  onClick: () => void;
}) {
  const isLeft = direction === 'left';
  const Chevron = isLeft ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      aria-label={`Scroll filters ${direction}`}
      onClick={onClick}
      className={`absolute inset-y-0 z-10 flex w-9 cursor-pointer items-center text-ink ${
        isLeft ? 'left-0 justify-start bg-gradient-to-r' : 'right-0 justify-end bg-gradient-to-l'
      } from-white from-60% to-transparent`}
    >
      <Chevron className="h-4 w-4" strokeWidth={2} />
    </button>
  );
}

export function ScrollRow({ children, className }: { children: ReactNode; className?: string }) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const [{ canScrollLeft, canScrollRight }, setAffordance] = useState<ScrollAffordance>({
    canScrollLeft: false,
    canScrollRight: false,
  });

  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;

    const measure = () => {
      const next = resolveScrollAffordance(scroller);
      // Scroll fires continuously; only a change in what's offered is a render.
      setAffordance((prev) =>
        prev.canScrollLeft === next.canScrollLeft && prev.canScrollRight === next.canScrollRight
          ? prev
          : next,
      );
    };

    measure();
    scroller.addEventListener('scroll', measure, { passive: true });
    // Two things change whether the row overflows: the viewport, and the chips
    // themselves — a selected zone name or a rising match count makes one
    // wider. Watching the scroller catches the first, the content row the
    // second.
    const observer = new ResizeObserver(measure);
    observer.observe(scroller);
    if (contentRef.current) observer.observe(contentRef.current);

    return () => {
      scroller.removeEventListener('scroll', measure);
      observer.disconnect();
    };
  }, []);

  const scrollByPage = useCallback((direction: 1 | -1) => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    scroller.scrollBy({ left: direction * Math.max(120, scroller.clientWidth * 0.6), behavior: 'smooth' });
  }, []);

  return (
    <div className={`relative flex h-8 items-center ${className ?? ''}`}>
      <div ref={scrollerRef} className="no-scrollbar flex h-8 flex-1 overflow-x-auto">
        <div ref={contentRef} className="flex h-8 min-w-full items-center gap-2">
          {children}
        </div>
      </div>
      {canScrollLeft && <ScrollArrow direction="left" onClick={() => scrollByPage(-1)} />}
      {canScrollRight && <ScrollArrow direction="right" onClick={() => scrollByPage(1)} />}
    </div>
  );
}
