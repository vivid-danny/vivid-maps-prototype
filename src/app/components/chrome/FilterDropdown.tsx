import {
  cloneElement,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { ReactElement, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { SelectChevron } from './Icon';

/**
 * A popover, deliberately shaped like every other popover: a trigger element, a
 * separately-rendered anchored panel, and open state owned by the caller. The
 * shape is the point — `@ui-sdk/react` ships this exact API, and it was declined
 * for now only because it needs React 19 and is still beta. Keeping the seam
 * here means that swap stays a change to this file rather than to its callers.
 */
interface PopoverContextValue {
  open: boolean;
  setOpen: (open: boolean) => void;
  triggerRef: React.RefObject<HTMLElement | null>;
  panelId: string;
}

const PopoverContext = createContext<PopoverContextValue | null>(null);

function usePopover(component: string): PopoverContextValue {
  const context = useContext(PopoverContext);
  if (!context) throw new Error(`<${component}> must be rendered inside <Popover>`);
  return context;
}

export function Popover({
  open,
  onOpenChange,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  const triggerRef = useRef<HTMLElement | null>(null);
  const panelId = useId();

  return (
    <PopoverContext.Provider value={{ open, setOpen: onOpenChange, triggerRef, panelId }}>
      {children}
    </PopoverContext.Provider>
  );
}

/**
 * Renders its single child element as the trigger. The child keeps its own
 * look; this adds the ref, the toggle and the ARIA that pairs it with the
 * panel, directly on the element the buyer clicks rather than on a wrapper.
 */
export function PopoverTrigger({ children }: { children: ReactElement }) {
  const { open, setOpen, triggerRef, panelId } = usePopover('PopoverTrigger');

  return cloneElement(children as ReactElement<Record<string, unknown>>, {
    ref: triggerRef,
    onClick: () => setOpen(!open),
    'aria-expanded': open,
    'aria-haspopup': 'dialog',
    'aria-controls': open ? panelId : undefined,
  });
}

/**
 * Portalled to the body and positioned from the trigger's own rect. Both are
 * forced, not chosen: the listings sidebar is `rounded-lg overflow-hidden`, and
 * production's panel overlaps the map, so anything absolutely positioned inside
 * the filter row would be clipped at the sidebar's edge.
 *
 * Always opens downward. The filter row sits near the top of the sidebar and
 * the tallest panel clears the viewport, so flipping is a case that can't arise.
 */
export function PopoverContent({
  children,
  label,
  className,
}: {
  children: ReactNode;
  label: string;
  className?: string;
}) {
  const { open, setOpen, triggerRef, panelId } = usePopover('PopoverContent');
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    if (!open) {
      setPosition(null);
      return;
    }
    const measure = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (rect) setPosition({ top: rect.bottom + 4, left: rect.left });
    };
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [open, triggerRef]);

  /**
   * The panel lives on `document.body`, so Tab from the trigger would walk into
   * the rest of the page rather than into the panel. Move focus in on open and
   * put it back on the trigger on close, or the panel's checkboxes are reachable
   * only by tabbing the whole document.
   */
  useEffect(() => {
    if (!open || !position) return;
    const trigger = triggerRef.current as HTMLElement | null;
    const first = panelRef.current?.querySelector<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    );
    first?.focus();
    return () => trigger?.focus();
  }, [open, position, triggerRef]);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      // The trigger toggles itself; closing here too would reopen on the way back.
      if (panelRef.current?.contains(target)) return;
      if (triggerRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, setOpen, triggerRef]);

  if (!open || !position) return null;

  return createPortal(
    <div
      ref={panelRef}
      id={panelId}
      role="dialog"
      aria-label={label}
      style={{ top: position.top, left: position.left }}
      className={`fixed z-[60] max-h-[480px] w-[320px] overflow-y-auto rounded-lg border border-line bg-white p-4 shadow-[0_8px_24px_rgba(4,9,44,0.14)] ${className ?? ''}`}
    >
      {children}
    </div>,
    document.body,
  );
}

/**
 * A selected option's own name is the better label — "Club Reserved" says more
 * than "Zones (1)". Only the mobile row can hold it: there chips are `shrink-0`
 * on a scrolling row, while desktop sizes them to share the row's width —
 * `flex-1` equally, or `grow` once the compare chip or "Find my seats" has taken
 * its space. Both truncate "Club Reserved", and "Club Reser…" says less than the
 * count beside the filter's own name. So desktop counts.
 *
 * The sizing class is the signal; nothing here measures text.
 */
export function resolveChipLabel(
  label: string,
  selectedLabels: string[],
  sizing: string | undefined,
): string {
  if (selectedLabels.length === 0) return label;
  if (selectedLabels.length === 1 && sizing === 'shrink-0') return selectedLabels[0];
  return `${label} (${selectedLabels.length})`;
}

/**
 * The chip the filter row actually uses. Owns its open state and the label
 * rule: nothing selected reads as the filter's name, one selection reads as
 * that option, more reads as a count. The caller passes the labels of what's
 * selected, so this never has to look options up.
 */
export function FilterDropdown({
  label,
  selectedLabels,
  sizing,
  children,
}: {
  label: string;
  selectedLabels: string[];
  sizing?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const isActive = selectedLabels.length > 0;
  const chipLabel = resolveChipLabel(label, selectedLabels, sizing);

  const handleOpenChange = useCallback((next: boolean) => setOpen(next), []);

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger>
        <button
          type="button"
          className={`flex min-h-8 min-w-0 cursor-pointer items-center justify-center gap-1 rounded border px-3 py-1 text-small font-normal transition-colors ${
            isActive
              ? 'border-[#086E88] bg-[#DAFAFB] text-[#086E88]'
              : 'border-line bg-white text-ink hover:bg-surface-50'
          } ${sizing ?? ''}`}
        >
          <span className="truncate">{chipLabel}</span>
          <SelectChevron />
        </button>
      </PopoverTrigger>

      <PopoverContent label={label}>{children}</PopoverContent>
    </Popover>
  );
}
