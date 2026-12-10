import { useCallback, useEffect, useState } from 'react';
import { SeatMapRoot } from './seatMap/components/SeatMapRoot';
import { ZoneInventoryRoot } from './zoneInventory/ZoneInventoryRoot';
import { Agentation } from 'agentation';
import { PATH_BY_COMPARISON_MODEL, resolveCurrentRoute, type Route } from './routes';
import type { ComparisonModel } from './seatMap/model/comparisonModel';

/**
 * Prototypes share one entry point and are addressed by path: `/model-a`,
 * `/model-b`, `/model-c` and `/off` select the comparison model, `/zones` is the
 * separate zone-inventory prototype. See `routes.ts` for why the model lives in
 * the URL rather than in config.
 */
export default function App() {
  const [route, setRoute] = useState<Route>(resolveCurrentRoute);

  // Keep the back button honest — the panel toggle pushes history entries.
  useEffect(() => {
    const handlePopState = () => setRoute(resolveCurrentRoute());
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleComparisonModelChange = useCallback((model: ComparisonModel) => {
    const path = PATH_BY_COMPARISON_MODEL[model];
    window.history.pushState(null, '', `${path}${window.location.search}`);
    setRoute(resolveCurrentRoute());
  }, []);

  return (
    <>
      {route.prototype === 'zones' ? (
        <ZoneInventoryRoot />
      ) : (
        <SeatMapRoot
          comparisonModel={route.comparisonModel}
          onComparisonModelChange={handleComparisonModelChange}
        />
      )}
      {import.meta.env.DEV ? <Agentation /> : null}
    </>
  );
}
