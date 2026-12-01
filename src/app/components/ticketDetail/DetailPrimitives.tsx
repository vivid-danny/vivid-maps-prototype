import { useState } from 'react';
import { ChevronUp } from 'lucide-react';

/**
 * Shared vocabulary for the detail body, matching the production ticket-details
 * frame: 16px insets, gray/100 dividers, an Overline/Bold section label, and
 * rows of a 25px icon beside a Small/Bold title over a Caption description.
 */

/** Overline/Bold — 12/700, 15px line-height, wide tracking. */
export function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <h4 className="text-caption font-bold uppercase leading-[15px] tracking-[0.1em] text-ink">
      {children}
    </h4>
  );
}

export function DetailRow({
  icon,
  title,
  description,
}: {
  icon?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
}) {
  return (
    <div className="flex gap-2">
      {icon && (
        <span aria-hidden className="flex h-[25px] w-[25px] shrink-0 items-center justify-center text-ink">
          {icon}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-small font-bold leading-[21px] text-ink">{title}</p>
        {description && (
          <p className="text-caption font-normal text-ink-secondary">{description}</p>
        )}
      </div>
    </div>
  );
}

/** A divider-topped block. Production separates every body section this way. */
export function DetailSection({
  label,
  collapsible = false,
  divider = true,
  children,
}: {
  label?: string;
  collapsible?: boolean;
  divider?: boolean;
  children: React.ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(true);

  return (
    <section className={`px-4 py-4 ${divider ? 'border-t border-line-thin' : ''}`}>
      {label &&
        (collapsible ? (
          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            aria-expanded={isOpen}
            className="flex w-full cursor-pointer items-center justify-between gap-2"
          >
            <SectionLabel>{label}</SectionLabel>
            <ChevronUp
              aria-hidden
              className={`h-5 w-5 shrink-0 text-ink transition-transform duration-200 ${
                isOpen ? '' : 'rotate-180'
              }`}
            />
          </button>
        ) : (
          <SectionLabel>{label}</SectionLabel>
        ))}
      {(!collapsible || isOpen) && (
        <div className={`flex flex-col gap-4 ${label ? 'mt-4' : ''}`}>{children}</div>
      )}
    </section>
  );
}
