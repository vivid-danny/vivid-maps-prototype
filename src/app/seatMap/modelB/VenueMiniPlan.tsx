import type { SectionManifestEntry } from '../maplibre/useVenueManifest';

const VIEWBOX = 100;
const PADDING = 6;
const DIM_FILL = '#E4E4EE';
const INK = '#04092C';
const DIM_RADIUS = 1.6;
const LIT_RADIUS = 4.5;

interface VenueMiniPlanProps {
  sectionId: string;
  sectionCenters: Map<string, SectionManifestEntry>;
  /** Zone color for the lit section, or null for a section with no zone. */
  highlightColor: string | null;
  className?: string;
}

/**
 * A thumbnail of the venue: one dot per section center, the listing's section lit.
 * Drawn from the manifest centers already in memory rather than the section polygons.
 */
export function VenueMiniPlan({
  sectionId,
  sectionCenters,
  highlightColor,
  className,
}: VenueMiniPlanProps) {
  const entries = [...sectionCenters.entries()];
  const lngs = entries.map(([, entry]) => entry.center[0]);
  const lats = entries.map(([, entry]) => entry.center[1]);
  const minLng = Math.min(...lngs);
  const maxLat = Math.max(...lats);
  // A single section, or all sections on one line, has a zero span on one axis.
  const lngSpan = Math.max(...lngs) - minLng || 1;
  const latSpan = maxLat - Math.min(...lats) || 1;
  const inner = VIEWBOX - PADDING * 2;

  const project = ([lng, lat]: [number, number]) => ({
    x: PADDING + ((lng - minLng) / lngSpan) * inner,
    // Latitude grows upward, SVG y grows downward.
    y: PADDING + ((maxLat - lat) / latSpan) * inner,
  });

  const litEntry = sectionCenters.get(sectionId);
  const lit = litEntry ? project(litEntry.center) : null;

  return (
    <svg
      viewBox={`0 0 ${VIEWBOX} ${VIEWBOX}`}
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {entries.map(([id, entry]) => {
        if (id === sectionId) return null;
        const { x, y } = project(entry.center);
        return <circle key={id} cx={x} cy={y} r={DIM_RADIUS} fill={DIM_FILL} />;
      })}
      {lit && <circle cx={lit.x} cy={lit.y} r={LIT_RADIUS} fill={highlightColor ?? INK} />}
    </svg>
  );
}
