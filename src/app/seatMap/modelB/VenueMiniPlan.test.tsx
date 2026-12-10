import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { VenueMiniPlan } from './VenueMiniPlan';
import type { SectionManifestEntry } from '../maplibre/useVenueManifest';

function centers(ids: string[]): Map<string, SectionManifestEntry> {
  return new Map(
    ids.map((id, index) => [
      id,
      { center: [index * 0.01, index * 0.02 - 0.05] as [number, number], rows: {} },
    ]),
  );
}

describe('VenueMiniPlan', () => {
  it('lights the named section in its zone color', () => {
    const html = renderToStaticMarkup(
      <VenueMiniPlan sectionId="2" sectionCenters={centers(['1', '2'])} highlightColor="#CE3197" />,
    );
    expect(html).toContain('#CE3197');
  });

  it('renders a section with no zone without a zone color', () => {
    const html = renderToStaticMarkup(
      <VenueMiniPlan sectionId="996" sectionCenters={centers(['1', '996'])} highlightColor={null} />,
    );
    expect(html).toContain('<svg');
    expect(html).toContain('#04092C');
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('NaN');
  });

  it('renders with an empty manifest', () => {
    const html = renderToStaticMarkup(
      <VenueMiniPlan sectionId="2" sectionCenters={new Map()} highlightColor={null} />,
    );
    expect(html).toContain('<svg');
  });

  it('does not divide by zero for a single section', () => {
    const html = renderToStaticMarkup(
      <VenueMiniPlan sectionId="1" sectionCenters={centers(['1'])} highlightColor="#123456" />,
    );
    expect(html).not.toContain('NaN');
    expect(html).not.toContain('Infinity');
  });
});
