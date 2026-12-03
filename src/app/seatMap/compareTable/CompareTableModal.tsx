import { CompareTableSurface, type CompareTableSurfaceProps } from './CompareTableSurface';

/**
 * Desktop: a centered modal rather than model A's right-hand panel. The table
 * wants width more than it wants the map beside it — a pinned column plus three
 * 200px columns does not fit in a 420px rail.
 */
export function CompareTableModal(props: CompareTableSurfaceProps) {
  return (
    <CompareTableSurface
      {...props}
      align="items-center justify-center p-6"
      phasePrefix="compare-modal"
      geometryClass="w-full max-w-[960px] max-h-[80dvh] rounded-lg"
      showHandle={false}
    />
  );
}
