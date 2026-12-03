import { CompareTableSurface, type CompareTableSurfaceProps } from './CompareTableSurface';

/**
 * Mobile: a sheet that comes nearly to the top of the viewport. The table needs
 * the height — ten attribute rows plus a column head and a CTA stack.
 */
export function CompareTableSheet(props: CompareTableSurfaceProps) {
  return (
    <CompareTableSurface
      {...props}
      align="items-end"
      phasePrefix="compare-sheet"
      geometryClass="w-full h-[92dvh] rounded-t-lg"
      showHandle
    />
  );
}
