import { Fragment } from 'react';

/**
 * The row's second line: "Row GA | 4 tickets". The parts carry equal weight and
 * are separated by a muted pipe — nothing here outranks anything else, so the
 * line stays quiet under the section title.
 *
 * Parts that are unknown are dropped entirely rather than rendered as a
 * placeholder — rows in particular are often missing, and an empty "Row" reads
 * as a claim we can't make.
 */
export function MetaLine({ parts }: { parts: Array<{ text: string } | null> }) {
  const shown = parts.filter((part): part is { text: string } => part !== null);

  return (
    <p className="truncate text-caption text-ink">
      {shown.map((part, index) => (
        <Fragment key={part.text}>
          {index > 0 && <span className="text-[#A0A2B3]"> | </span>}
          <span>{part.text}</span>
        </Fragment>
      ))}
    </p>
  );
}
