import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { Map as MaplibreMap } from 'maplibre-gl';
import { RotateCcw } from 'lucide-react';
import { ListingsPanel } from '../../components/ListingsPanel';
import { SiteHeader } from '../../components/chrome/SiteHeader';
import { EventDetails } from '../../components/chrome/EventDetails';
import { FilterChips } from '../../components/chrome/FilterChips';
import { FilterSheet } from '../../components/chrome/FilterSheet';
import { Icon } from '../../components/chrome/Icon';
import { TicketDetail } from '../../components/ticketDetail/TicketDetail';
import { ComparisonView } from '../../components/comparison/ComparisonView';
import { CompareShell } from '../compareTable/CompareShell';
import { ComparisonTable } from '../compareTable/ComparisonTable';
import { DetailSheet } from '../compareTable/DetailSheet';
import { SaveSnackbar } from '../compareTable/SaveSnackbar';
import { useSaveSnackbar } from '../compareTable/useSaveSnackbar';
import { CompareTableModal } from '../modelD/CompareTableModal';
import { CompareTableSheet } from '../modelD/CompareTableSheet';
import { ListingsDrawer } from '../modelD/ListingsDrawer';
import { CardRail } from '../modelD/CardRail';
import { ExpandingCard } from '../modelD/ExpandingCard';
import { useListingsDrawer } from '../modelD/useListingsDrawer';
import { sheetTop } from '../modelD/sheetTop';
import { railListings } from '../modelD/railListings';
import { createDefaultSeatMapConfig } from '../config/defaults';
import { getDealColor, getZoneColor, THEMES } from '../config/themes';
import { useSeatMapConfig } from '../state/useSeatMapConfig';
import { MAP_REGISTRY } from '../mock/mapRegistry';
import { clearUrlParams, INITIAL_URL_PARAMS, syncToUrl } from '../state/useUrlParams';
import { useSeatMapController } from '../state/useSeatMapController';
import { useVenueManifest } from '../maplibre/useVenueManifest';
import { ROW_ZOOM_MIN, SEAT_ZOOM_MIN } from '../maplibre/constants';
import { fitVenue } from '../maplibre/fitVenue';
import { useSeatMapPrototypeViewState } from '../state/useSeatMapPrototypeViewState';
import { useComparison } from '../state/useComparison';
import { closesComparisonWhenEmpty } from '../behavior/comparison';
import { useLayoutMode } from '../state/useLayoutMode';
import { PrototypeControls } from './PrototypeControls';
import { useDecisionTree } from '../decisionTree/useDecisionTree';
import { DecisionPanel } from '../decisionTree/DecisionPanel';
import { DecisionSheet } from '../decisionTree/DecisionSheet';
import { rankIndexByListingId, rankListings } from '../decisionTree/ranking';
import type { ComparisonModel } from '../decisionTree/types';
import { EMPTY_SELECTION } from '../model/types';
import type { Listing, Perk, SeatColors, SelectionState, SortBy } from '../model/types';

type DetailPhase = 'closed' | 'entering' | 'open' | 'exiting';

const MOBILE_MAP_HEIGHT = '35dvh';

const LazyMapLibreVenue = lazy(async () => {
  const mod = await import('../../components/MapLibreVenue');
  return { default: mod.MapLibreVenue };
});

interface SeatMapRootProps {
  /** Which comparison prototype is live. Comes from the URL — see `routes.ts`. */
  comparisonModel: ComparisonModel;
  onComparisonModelChange: (model: ComparisonModel) => void;
}

export function SeatMapRoot({ comparisonModel, onComparisonModelChange }: SeatMapRootProps) {
  const mapDef = MAP_REGISTRY[0]!;
  const isModelA = comparisonModel === 'a';
  const isModelC = comparisonModel === 'c';
  const isModelD = comparisonModel === 'd';

  const mapInstanceRef = useRef<MaplibreMap | null>(null);
  const isResettingRef = useRef(false);

  const venueModel = useMemo(() => mapDef.createModel(), []); // eslint-disable-line react-hooks/exhaustive-deps
  const { seatableIds, sectionCenters } = useVenueManifest(mapDef.assets.manifestUrl);
  const model = venueModel;
  const defaultConfig = useMemo(() => createDefaultSeatMapConfig(), []);
  const startupConfig = useMemo(() => ({
    ...createDefaultSeatMapConfig(),
    ...(INITIAL_URL_PARAMS.initialDisplay ? { initialDisplay: INITIAL_URL_PARAMS.initialDisplay } : {}),
    ...(INITIAL_URL_PARAMS.zoomedDisplay ? { zoomedDisplay: INITIAL_URL_PARAMS.zoomedDisplay } : {}),
    ...(INITIAL_URL_PARAMS.theme ? { theme: INITIAL_URL_PARAMS.theme, seatColors: THEMES[INITIAL_URL_PARAMS.theme] } : {}),
    ...(INITIAL_URL_PARAMS.showConnectors !== undefined ? { showConnectors: INITIAL_URL_PARAMS.showConnectors } : {}),
  }), []);
  const { config, updateConfig, resetConfig: rawResetConfig } = useSeatMapConfig({
    initialConfig: startupConfig,
    resetConfig: defaultConfig,
  });
  const [currentScale, setCurrentScale] = useState(ROW_ZOOM_MIN - 1);
  // Sort lives here, not in ListingsPanel: on mobile the filter sheet owns it.
  const [sortBy, setSortBy] = useState<SortBy>('price');
  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);
  const [isZoneSheetOpen, setIsZoneSheetOpen] = useState(false);
  const [displayZoom, setDisplayZoom] = useState(ROW_ZOOM_MIN - 1);
  const [controlsResetVersion, setControlsResetVersion] = useState(0);

  const resetConfig = useCallback(() => {
    rawResetConfig();
  }, [rawResetConfig]);

  // Sync URL params live
  useEffect(() => {
    syncToUrl({
      initialDisplay: config.initialDisplay,
      zoomedDisplay: config.zoomedDisplay,
      theme: config.theme,
      showConnectors: config.showConnectors,
    });
  }, [config.initialDisplay, config.zoomedDisplay, config.theme, config.showConnectors]);

  const handleMapReady = useCallback((map: MaplibreMap) => {
    mapInstanceRef.current = map;
  }, []);

  // Only propagate zoom to React state when crossing ROW_ZOOM_MIN — avoids
  // re-rendering SeatMapRoot (and all children) on every scroll/pinch frame.
  // Suppressed during reset animation to prevent intermediate zoom levels from
  // briefly flipping displayMode back to rows/seats and flashing extra pins.
  const handleZoomChange = useCallback((zoom: number) => {
    if (isResettingRef.current) return;
    setDisplayZoom(zoom);
    setCurrentScale(prev => {
      if ((prev >= ROW_ZOOM_MIN) !== (zoom >= ROW_ZOOM_MIN)) return zoom;
      return prev; // same zone — bail out, no re-render
    });
  }, []);

  const layoutMode = useLayoutMode();
  const prefersReducedMotion = useReducedMotion();
  const isMobile = layoutMode === 'mobile';

  // The sheet is mobile-only; resizing to desktop would otherwise leave it
  // latched open and it would reappear on the way back.
  useEffect(() => {
    if (!isMobile) {
      setIsFilterSheetOpen(false);
      setIsZoneSheetOpen(false);
    }
  }, [isMobile]);

  const navigateFn = useCallback((sel: SelectionState, zoom?: number) => {
    const map = mapInstanceRef.current;
    if (!map || !sel.sectionId) return;

    const entry = sectionCenters.get(sel.sectionId);
    if (!entry) return;

    // When initial and zoomed display are the same, pan only — no zoom change.
    const panOnly = config.initialDisplay === config.zoomedDisplay;

    if (sel.rowId) {
      const center = entry.rows[sel.rowId]?.center ?? entry.center;
      const defaultZoom = isMobile ? ROW_ZOOM_MIN : SEAT_ZOOM_MIN;
      const rawZoom = zoom ?? defaultZoom;
      const targetZoom = panOnly ? map.getZoom() : (isMobile ? Math.min(rawZoom, ROW_ZOOM_MIN) : rawZoom);
      map.easeTo({ center, zoom: targetZoom, duration: 500, essential: true });
    } else {
      const baseZoom = isMobile ? ROW_ZOOM_MIN : ROW_ZOOM_MIN + 2;
      const rawZoom = zoom ?? Math.max(baseZoom, map.getZoom());
      const targetZoom = panOnly ? map.getZoom() : (isMobile ? Math.min(rawZoom, ROW_ZOOM_MIN) : rawZoom);
      map.easeTo({ center: entry.center, zoom: targetZoom, duration: 500, essential: true });
    }
  }, [sectionCenters, config.initialDisplay, config.zoomedDisplay, isMobile]);

  const controller = useSeatMapController({
    model,
    config,
    layoutMode,
    currentScale,
  });

  const decision = useDecisionTree(comparisonModel === 'b');
  const drawer = useListingsDrawer({ enabled: isModelD && isMobile });

  const viewState = useSeatMapPrototypeViewState({
    model,
    layoutMode,
    controller,
    currentScale,
    setCurrentScale,
    navigateFn,
    decisionPredicates: decision.predicates,
  });
  // Model C reconciles against the unfiltered set so a saved column survives the
  // buyer narrowing filters; A, B and D drop a compared listing that filters out.
  // `closesComparisonWhenEmpty` is true for every model but D, so C keeps the
  // behaviour it shipped with.
  const comparison = useComparison(
    isModelC ? model.listings : viewState.listings,
    closesComparisonWhenEmpty(comparisonModel),
  );
  const { snackbar, notifySaved, dismiss: dismissSnackbar } = useSaveSnackbar();

  /**
   * An active question supplies the ordering, so the panel's sort control steps
   * aside. Ranking is computed over the narrowed set and handed down as an index
   * — the panel narrows further by map selection, and the Best Match badges have
   * to stay relative to what the buyer actually sees.
   */
  const { question: decisionQuestion, followUp: decisionFollowUp } = decision;
  const decisionRankIndex = useMemo(() => {
    if (!decisionQuestion) return null;
    return rankIndexByListingId(
      rankListings(viewState.listings, decisionQuestion, decisionFollowUp),
    );
  }, [viewState.listings, decisionQuestion, decisionFollowUp]);

  const decisionPanelProps = {
    rankIndex: decisionRankIndex,
    recommendedCount: decision.recommendedCount,
    rerankKey: decisionQuestion ? `${decisionQuestion.id}:${decisionFollowUp?.id ?? 'none'}` : null,
    loadingLabel: decision.isLoading ? 'Finding the best matches for you…' : null,
  };
  const { resetViewState } = viewState;
  const hasActiveSelection = !!(
    viewState.selection.sectionId
    || viewState.selection.rowId
    || viewState.selection.listingId
    || viewState.selection.seatIds.length > 0
  );

  const handleResetAll = useCallback(() => {
    resetConfig();
    resetViewState();
    comparison.clearComparison();
    clearUrlParams();
    setControlsResetVersion((prev) => prev + 1);
  }, [resetConfig, resetViewState, comparison.clearComparison]);

  /**
   * The row's accent bar only earns its place when the map is painting the same
   * zone colors — under the branded or deal theme it would be a color with no
   * referent, so the rows go bare instead.
   */
  /**
   * A Best Match answer is itself a set of filters, so the two surfaces must not
   * both claim to own the narrowing. Touching an explicit filter dismisses the
   * answer and releases the sort lock, and the buyer's perk and zone selections
   * survive — they are what the buyer just asked for.
   *
   * Wrapping the callbacks rather than watching filter state in an effect is
   * what makes "changing a filter resets, opening a menu doesn't" true, and it
   * keeps clearFilters from firing a second reset on its way through.
   */
  const supersedeDecision = useCallback(<A extends unknown[]>(fn: (...args: A) => void) => (
    (...args: A) => {
      decision.reset();
      fn(...args);
    }
  ), [decision]);

  const togglePerk = useCallback(
    (perk: Perk) => supersedeDecision(viewState.togglePerk)(perk),
    [supersedeDecision, viewState.togglePerk],
  );
  const toggleZone = useCallback(
    (zoneId: string) => supersedeDecision(viewState.toggleZone)(zoneId),
    [supersedeDecision, viewState.toggleZone],
  );
  const clearFilters = useCallback(
    () => supersedeDecision(viewState.clearFilters)(),
    [supersedeDecision, viewState.clearFilters],
  );
  // Quantity and price are explicit filters too, so they supersede an answer on
  // the same rule — the buyer's own narrowing outranks the one they were offered.
  const setQuantityFilter = useCallback(
    (quantity: number) => supersedeDecision(viewState.setQuantityFilter)(quantity),
    [supersedeDecision, viewState.setQuantityFilter],
  );
  const setMaxPrice = useCallback(
    (maxPrice: number | null) => supersedeDecision(viewState.setMaxPrice)(maxPrice),
    [supersedeDecision, viewState.setMaxPrice],
  );
  const setMinDealScore = useCallback(
    (minDealScore: number) => supersedeDecision(viewState.setMinDealScore)(minDealScore),
    [supersedeDecision, viewState.setMinDealScore],
  );

  const zoneColorBySectionId = useMemo(() => {
    const map = new Map<string, string>();
    if (config.theme !== 'zone') return map;
    for (const section of model.sections) {
      if (section.zone) map.set(section.sectionId, getZoneColor(section.zone));
    }
    return map;
  }, [config.theme, model.sections]);

  // For zone/deal themes: build per-section SeatColors with overridden available/connector
  const seatColorsBySection = useMemo(() => {
    if (config.theme !== 'zone' && config.theme !== 'deal') return null;
    const map = new Map<string, SeatColors>();
    for (const section of model.sections) {
      if (config.theme === 'zone' && section.zone) {
        const zoneColor = getZoneColor(section.zone);
        map.set(section.sectionId, {
          ...config.seatColors,
          available: zoneColor,
          connector: zoneColor,
        });
      } else if (config.theme === 'deal') {
        const sectionListings = model.listingsBySection.get(section.sectionId);
        if (sectionListings && sectionListings.length > 0) {
          const cheapest = sectionListings.reduce((a, b) => a.price <= b.price ? a : b);
          const dealColor = getDealColor(cheapest.dealScore);
          map.set(section.sectionId, {
            ...config.seatColors,
            available: dealColor,
            connector: dealColor,
          });
        }
      }
    }
    return map;
  }, [config.theme, config.seatColors, model.sections, model.listingsBySection]);

  // For deal theme: build per-listing color overrides (listingId → deal color)
  const dealColorOverrides = useMemo(() => {
    if (config.theme !== 'deal') return null;
    const map = new Map<string, string>();
    for (const listing of model.listings) {
      map.set(listing.listingId, getDealColor(listing.dealScore));
    }
    return map;
  }, [config.theme, model.listings]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.shiftKey && e.key === 'H') {
        viewState.setShowControls((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [viewState.setShowControls]);

  useEffect(() => {
    mapInstanceRef.current?.resize();
  }, [isMobile]);

  /**
   * MapLibre needs telling when its container changed width — the decision panel
   * pushes the whole row, so the canvas is narrower than it thinks it is.
   *
   * `resize()` keeps the center and zoom, which crops a venue that was already
   * filling the width. Re-fit when the buyer hasn't drilled in; leave their view
   * alone when they have, since the panel is meant to narrow the list, not move
   * the map out from under them.
   */
  const handleDecisionPanelSettled = useCallback(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    map.resize();
    if (!hasActiveSelection) fitVenue(map, { padding: isMobile ? 0 : 40, duration: 300 });
  }, [hasActiveSelection, isMobile]);

  // --- Detail panel slide transition ---
  // Model C keeps saved listings the filters exclude, but the shared view state clears any
  // selection that is not in the filtered list, so such a listing cannot be opened through
  // `selection`. The root holds it here instead and shows its detail directly.
  const [pinnedListing, setPinnedListing] = useState<Listing | null>(null);
  // The pin wins over a selection that is already open, so choosing a filtered-out column
  // from inside another listing's detail switches to it. Leaving `selection` alone is what
  // keeps the `[viewState.selection]` effect from clearing the pin.
  const hasPin = isModelC && !!pinnedListing;
  const selectedListing = hasPin ? pinnedListing : viewState.selectedListing;
  const isDetailOpen = hasPin || (!!viewState.selectedListing && viewState.viewMode === 'detail');
  const [detailPhase, setDetailPhase] = useState<DetailPhase>('closed');
  const lastListingRef = useRef<Listing | null>(null);
  const sheetClosingRef = useRef(false);
  // Read inside the phase effect without making it re-run (and replay the enter) on a breakpoint change.
  const isMobileRef = useRef(isMobile);
  isMobileRef.current = isMobile;

  if (selectedListing) {
    lastListingRef.current = selectedListing;
  }

  useEffect(() => {
    if (isDetailOpen) {
      sheetClosingRef.current = false;
      setDetailPhase('entering');
    } else {
      setDetailPhase((prev) => {
        // Model C: a close the sheet did not start itself (map tap, "see all in
        // section") has no slide-out coming to report completion, so end it here.
        if (isModelC && isMobileRef.current && !sheetClosingRef.current) return 'closed';
        if (prev === 'open') return 'exiting';
        if (prev === 'entering') return 'closed'; // interrupted mid-enter: instant close
        return prev;
      });
    }
  }, [isDetailOpen, isModelC]);

  // Models A and B advance the phase off the panel's CSS `animationend`. Model C uses
  // the same phase lifecycle but not the CSS animation: DetailSheet is driven by motion
  // values, so it reports completion through `onAnimationComplete` instead.
  const handleDetailAnimationEnd = (e: React.AnimationEvent) => {
    if (e.target !== e.currentTarget) return; // block bubbled events from inner content
    if (detailPhase === 'entering') setDetailPhase('open');
    if (detailPhase === 'exiting') setDetailPhase('closed');
  };

  // Model C: where the sheet last settled, so the page behind only recedes at expanded.
  const [sheetSnap, setSheetSnap] = useState<'peek' | 'expanded'>('peek');
  // Model C fades the page back with a transition (`--sheet` carries it, `--sheet-expanded`
  // the recede); A and B keep the keyframed phase classes.
  const detailUnderlayClass = isModelC
    ? `detail-underlay--sheet${sheetSnap === 'expanded' && detailPhase !== 'exiting' ? ' detail-underlay--sheet-expanded' : ''}`
    : `detail-underlay--${detailPhase}`;

  const handleSheetAnimationComplete = () => {
    if (detailPhase === 'entering') setDetailPhase('open');
    if (detailPhase === 'exiting') setDetailPhase('closed');
    // Only when the sheet finishes opening or closing; a peek/expanded drag must not
    // resize the canvas.
    mapInstanceRef.current?.resize();
  };

  useEffect(() => {
    if (detailPhase === 'closed') setSheetSnap('peek');
  }, [detailPhase]);

  const showDetailOverlay = detailPhase !== 'closed';
  const detailListing = selectedListing || lastListingRef.current;

  // Model C's sheet quantity: seeded from the filter, but changing it does not refilter.
  const [sheetQuantity, setSheetQuantity] = useState(viewState.quantityFilter);
  useEffect(() => {
    if (isModelC) setSheetQuantity(viewState.quantityFilter);
  }, [isModelC, detailListing?.listingId, viewState.quantityFilter]);

  // --- Comparison ---
  const detailListingId = detailListing?.listingId ?? null;
  const { handleToggleCompare, closeComparison } = comparison;
  const { handleSelectFromPanel } = viewState;

  /**
   * Model D, mobile: tapping a price pin collapses the drawer to the card rail
   * with that listing centered, instead of raising the full-screen detail page.
   *
   * This wraps the map's own callback rather than watching selection in an
   * effect, because an effect could not tell a pin tap from a row tap in the
   * list — and those must do different things. Same reason model B resets its
   * question on the filter callbacks. `EMPTY_SELECTION` (a tap on empty canvas)
   * is a deselect, not a focus, so it leaves the detent alone.
   */
  // The drawer's top is the bottom edge of the visible map, so the two share one
  // source of truth. Non-D mobile keeps the fixed band below the map.
  const mobileMapHeight = isModelD
    ? sheetTop(drawer.detent, MOBILE_MAP_HEIGHT, drawer.expandedListingId !== null)
    : MOBILE_MAP_HEIGHT;

  // Freeze what the rail shows at the moment the drawer reaches `cards`. Keyed on
  // the detent alone: re-running on selection would reintroduce the narrowing
  // this exists to prevent.
  const captureRailSelection = drawer.captureRailSelection;
  useEffect(() => {
    if (!(isModelD && isMobile)) return;
    if (drawer.detent === 'cards') captureRailSelection(viewState.selection);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawer.detent, isModelD, isMobile, captureRailSelection]);

  // The rail is a sibling of the vertical list, so it needs the same section/row
  // narrowing and sort the list applies — see `railListings`.
  const modelDRailListings = useMemo(
    () =>
      isModelD && isMobile
        ? railListings(viewState.listings, drawer.railSelection ?? EMPTY_SELECTION, sortBy)
        : [],
    [isModelD, isMobile, viewState.listings, drawer.railSelection, sortBy],
  );

  const modelDExpandedListing = useMemo(
    () =>
      drawer.expandedListingId
        ? viewState.listings.find((l) => l.listingId === drawer.expandedListingId) ?? null
        : null,
    [drawer.expandedListingId, viewState.listings],
  );

  const handleMapSelect = useCallback(
    (selection: SelectionState) => {
      const focusesRail = isModelD && isMobile && !!selection.sectionId;
      if (focusesRail) drawer.focusFromMap();
      viewState.handleSelect(selection);
      // `handleSelect` sets viewMode 'detail' whenever the selection resolves a
      // listing — which a pin does at seat zoom. Under model D that page must
      // not open: the rail is the answer. Suppressing only the overlay is not
      // enough, because its own animationend handler is what advances the phase
      // machine; without it the page stays dimmed at `detail-underlay--entering`
      // and the overlay springs up the moment the drawer leaves `cards`.
      if (focusesRail) viewState.setViewMode('listings');
    },
    [isModelD, isMobile, drawer, viewState],
  );

  /**
   * The rail reporting which card came to rest in the center.
   *
   * Goes through `handleSelect` so the camera pans to the card — `setSelection`
   * alone only repaints the pin, and panning is what makes a rail over the map
   * worth having. `viewMode` goes straight back to `listings` for the same
   * reason `handleMapSelect` does it.
   */
  const handleRailCenter = useCallback(
    (listing: Listing) => {
      viewState.handleSelect({
        sectionId: listing.sectionId,
        rowId: listing.rowId,
        listingId: listing.listingId,
        seatIds: listing.seatIds,
      });
      viewState.setViewMode('listings');
    },
    [viewState],
  );

  const { isCompared, isComparisonFull, comparedCount } = comparison;

  const handleToggleCompareFromDetail = useCallback(() => {
    if (!detailListingId) return;
    // Toast only when this toggle adds; removing, or a full comparison, raises nothing.
    if (isModelC && !isCompared(detailListingId) && !isComparisonFull) {
      notifySaved(comparedCount + 1);
    }
    handleToggleCompare(detailListingId);
  }, [detailListingId, handleToggleCompare, isModelC, isCompared, isComparisonFull, comparedCount, notifySaved]);

  // The detail's "See all tickets in this section" link: back to the list, with
  // the whole section selected rather than the single listing.
  const handleSeeAllInSection = useCallback(() => {
    const sectionId = detailListing?.sectionId;
    viewState.handleBackToListings();
    if (sectionId) {
      viewState.setSelection({ sectionId, rowId: null, listingId: null, seatIds: [] });
    }
  }, [detailListing?.sectionId, viewState]);

  // Jump from the comparison view into a listing's detail page.
  const handleViewFromComparison = useCallback((listing: Listing) => {
    closeComparison();
    // A saved listing the filters exclude is not selectable (see `pinnedListing`).
    if (isModelC && !viewState.listings.some((l) => l.listingId === listing.listingId)) {
      setPinnedListing(listing);
      return;
    }
    // handleSelectFromPanel toggles back to the list when the listing is already
    // open — skip it so "View" never closes the detail you're looking at.
    if (viewState.selection.listingId === listing.listingId && viewState.viewMode === 'detail') return;
    handleSelectFromPanel(listing);
  }, [closeComparison, handleSelectFromPanel, isModelC, viewState.listings, viewState.selection.listingId, viewState.viewMode]);

  // Any selection change, or leaving the detail, drops the pinned listing.
  const { handleBackToListings } = viewState;
  const handleBackFromDetail = useCallback(() => {
    setPinnedListing(null);
    handleBackToListings();
  }, [handleBackToListings]);
  useEffect(() => {
    setPinnedListing(null);
  }, [viewState.selection]);

  // Freeze panel selection during detail entry to prevent flash
  const panelSelectionRef = useRef<SelectionState>(viewState.selection);
  if (!isDetailOpen) {
    panelSelectionRef.current = viewState.selection;
  }
  const panelSelection = isDetailOpen
    ? { ...panelSelectionRef.current, listingId: viewState.selection.listingId }
    : viewState.selection;

  const mapFallback = (
    <div
      className="size-full"
      style={{ backgroundColor: config.mapBackground }}
      aria-label="Loading venue map"
    />
  );

  /**
   * The mobile filter row, built once and mounted in one of two places.
   *
   * A, B and off keep it directly above the listings panel, where it has always
   * been. Model C lifts it to just under the event header, above the map: C's
   * detail arrives as a sheet over the bottom of the page, so a filter row down
   * there is covered the moment a listing is opened. Above the map it survives
   * the sheet.
   *
   * One constant rather than two call sites — the prop list is long enough that
   * a second copy would drift the next time a filter is added.
   */
  const mobileFilterChips = isMobile ? (
    <div className="shrink-0 flex flex-col gap-3 px-3 pt-3 pb-3">
      <FilterChips
        variant="mobile"
        quantityFilter={viewState.quantityFilter}
        onQuantityFilterChange={setQuantityFilter}
        onOpenFilters={() => setIsFilterSheetOpen(true)}
        isFiltersOpen={isFilterSheetOpen}
        comparedCount={comparison.comparedCount}
        onOpenComparison={comparison.openComparison}
        comparisonModel={comparisonModel}
        isDecisionPanelOpen={decision.isPanelOpen}
        onToggleDecisionPanel={decision.togglePanel}
        isDecisionActive={decision.hasActiveQuestion}
        decisionMatchCount={viewState.listings.length}
        availablePerks={viewState.availablePerks}
        perkFilter={viewState.perkFilter}
        onTogglePerk={togglePerk}
        availableZones={viewState.availableZones}
        zoneFilter={viewState.zoneFilter}
        onToggleZone={toggleZone}
        maxPrice={viewState.maxPrice}
        onMaxPriceChange={setMaxPrice}
        minDealScore={viewState.minDealScore}
        onMinDealScoreChange={setMinDealScore}
        priceFilterCount={viewState.priceFilterCount}
        onOpenZones={() => setIsZoneSheetOpen(true)}
      />
    </div>
  ) : null;

  return (
    <div className="size-full flex flex-col">
      {!isMobile && <SiteHeader />}

      <div className="flex-1 min-h-0 flex">
        <PrototypeControls
          showControls={viewState.showControls}
          currentScale={displayZoom}
          displayMode={controller.displayMode}
          config={config}
          resetVersion={controlsResetVersion}
          comparisonModel={comparisonModel}
          onComparisonModelChange={onComparisonModelChange}
          onConfigChange={updateConfig}
          onResetConfig={handleResetAll}
        />

        <div className="flex-1 min-w-0 flex relative">
        <div
          className={`flex ${
            isMobile
              ? `flex-col bg-white w-full h-full overflow-hidden relative ${detailUnderlayClass}`
              : 'flex-row w-full h-full overflow-hidden'
          }`}
        >
          {/* Desktop: model B's decision panel — a sibling of the sidebar, so the
              ticket detail overlay inside that sidebar never covers it. */}
          {!isMobile && comparisonModel === 'b' && (
            <DecisionPanel
              isOpen={decision.isPanelOpen}
              selection={decision.selection}
              onLevel0Select={decision.selectLevel0}
              onLevel1Select={decision.selectLevel1}
              onBackToLevel0={decision.backToLevel0}
              onTransitionSettled={handleDecisionPanelSettled}
            />
          )}

          {/* Desktop: sidebar panel (listings + detail overlay) */}
          {!isMobile && (
            <div className="h-full shrink-0 p-4" style={{ width: '40%', maxWidth: '40rem' }}>
              <div className="w-full h-full rounded-lg overflow-hidden relative flex flex-col gap-4 bg-white p-4">
                {/* Everything the detail covers sits in one layer so it can
                    recede as a single page rather than as loose parts. */}
                <div className={`flex-1 min-h-0 flex flex-col gap-4 detail-underlay--${detailPhase}`}>
                  <div className="shrink-0 flex flex-col gap-4">
                    <EventDetails eventInfo={model.eventInfo} variant="desktop" />
                    <FilterChips
                      quantityFilter={viewState.quantityFilter}
                      onQuantityFilterChange={setQuantityFilter}
                      comparedCount={comparison.comparedCount}
                      onOpenComparison={comparison.openComparison}
                      comparisonModel={comparisonModel}
                      isDecisionPanelOpen={decision.isPanelOpen}
                      onToggleDecisionPanel={decision.togglePanel}
                      isDecisionActive={decision.hasActiveQuestion}
                      decisionMatchCount={viewState.listings.length}
                      availablePerks={viewState.availablePerks}
                      perkFilter={viewState.perkFilter}
                      onTogglePerk={togglePerk}
                      availableZones={viewState.availableZones}
                      zoneFilter={viewState.zoneFilter}
                      onToggleZone={toggleZone}
                      maxPrice={viewState.maxPrice}
                      onMaxPriceChange={setMaxPrice}
                      minDealScore={viewState.minDealScore}
                      onMinDealScoreChange={setMinDealScore}
                      priceFilterCount={viewState.priceFilterCount}
                    />
                  </div>
                  <ListingsPanel
                    className="flex-1 min-h-0 w-full"
                    {...decisionPanelProps}
                    listings={viewState.listings}
                    zoneColorBySectionId={zoneColorBySectionId}
                    selection={panelSelection}
                    hoverState={viewState.hoverState}
                    sortBy={sortBy}
                    onSortByChange={setSortBy}
                    onSelectListing={viewState.handleSelectFromPanel}
                    onHoverListing={viewState.handleHoverFromPanel}
                  hasActiveFilters={viewState.hasActiveFilters}
                  onClearFilters={clearFilters}
                    disableHover={isMobile}
                  />
                </div>
                {showDetailOverlay && detailListing && (
                  <div
                    className={`absolute inset-0 detail-panel--${detailPhase}`}
                    onAnimationEnd={handleDetailAnimationEnd}
                  >
                    <div
                      key={detailListing.listingId}
                      className="w-full h-full"
                    >
                      <TicketDetail
                        className="w-full h-full"
                        listing={detailListing}
                        eventInfo={model.eventInfo}
                        layoutMode={layoutMode}
                        initialQuantity={viewState.quantityFilter}
                        onBack={handleBackFromDetail}
                        showCompare={isModelA || isModelC || isModelD}
                        isCompared={!!detailListingId && comparison.isCompared(detailListingId)}
                        comparedCount={comparison.comparedCount}
                        isComparisonFull={comparison.isComparisonFull}
                        onSeeAllInSection={handleSeeAllInSection}
                        onToggleCompare={handleToggleCompareFromDetail}
                        onViewComparisons={comparison.openComparison}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Mobile: event info header, and — under model C only — the filter row,
              lifted above the map so the detail sheet can't cover it. */}
          {isMobile && (
            <div className="shrink-0">
              <EventDetails eventInfo={model.eventInfo} variant="mobile" />
              {isModelC && mobileFilterChips}
            </div>
          )}

          {/* Model D, mobile: the filter row lives here — under the event header
              and above the map — rather than inside the drawer. Carried in the
              drawer it slid off the bottom of the screen at the `cards` detent,
              so collapsing the list to look at the map cost the buyer their
              filters. Every other model keeps its chips in the listings region,
              where they already never scroll away. */}
          {isMobile && isModelD && (
            <div className="shrink-0 border-b border-line-thin bg-white px-3 pb-3 pt-1">
                <FilterChips
                  variant="mobile"
                  quantityFilter={viewState.quantityFilter}
                  onQuantityFilterChange={setQuantityFilter}
                  onOpenFilters={() => setIsFilterSheetOpen(true)}
                  isFiltersOpen={isFilterSheetOpen}
                  comparedCount={comparison.comparedCount}
                  onOpenComparison={comparison.openComparison}
                  comparisonModel={comparisonModel}
                  isDecisionPanelOpen={decision.isPanelOpen}
                  onToggleDecisionPanel={decision.togglePanel}
                  isDecisionActive={decision.hasActiveQuestion}
                  decisionMatchCount={viewState.listings.length}
                  availablePerks={viewState.availablePerks}
                  perkFilter={viewState.perkFilter}
                  onTogglePerk={togglePerk}
                  availableZones={viewState.availableZones}
                  zoneFilter={viewState.zoneFilter}
                  onToggleZone={toggleZone}
                  maxPrice={viewState.maxPrice}
                  onMaxPriceChange={setMaxPrice}
                  minDealScore={viewState.minDealScore}
                  onMinDealScoreChange={setMinDealScore}
                  priceFilterCount={viewState.priceFilterCount}
                  onOpenZones={() => setIsZoneSheetOpen(true)}
                />
            </div>
          )}

          {isMobile && isModelD ? (
            /* Model D's map and drawer share one positioned region, and that
               region starts below the filter row. The drawer is `absolute` to
               it, so `sheetTop`'s `0px` at the `full` detent means "just under
               the chips" rather than "the top of the page" — which is what used
               to cover the chip row with the listings panel. */
            <div className="relative flex min-h-0 flex-1 flex-col">
          {/* Map area.
              Model D's drawer floats over the map rather than sitting below it,
              so the map takes the whole remaining area and the drawer's detent
              decides how much of it stays uncovered. Every other model keeps the
              fixed 35dvh band with the listings region beneath it. */}
          <motion.div
            className={`flex items-center justify-center ${
              !isMobile ? 'flex-1 min-w-0 h-full' : 'shrink-0 w-full'
            }`}
            // Model D's container tracks the drawer rather than filling the page
            // behind it: the drawer's top *is* the bottom of what the buyer can
            // see, so making that the container's height keeps the venue centred
            // in the visible area instead of behind the sheet. `onSettled` calls
            // `map.resize()` once the drag lands, which preserves the centre
            // point across the new size.
            style={isMobile ? { height: mobileMapHeight } : undefined}
            animate={isMobile && isModelD ? { height: mobileMapHeight } : undefined}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { type: 'tween', duration: 0.26, ease: [0.4, 0, 0.2, 1] }
            }
          >
            <div className="relative w-full h-full">
              <Suspense fallback={mapFallback}>
                <LazyMapLibreVenue
                  seatColors={config.seatColors}
                  model={venueModel}
                  theme={config.theme}
                  displayMode={controller.displayMode}
                  seatableIds={seatableIds}
                  sectionCenters={sectionCenters}
                  assets={mapDef.assets}
                  selection={viewState.selection}
                  selectedListing={viewState.selectedListing}
                  hoverState={viewState.hoverState}
                  onSelect={handleMapSelect}
                  onHover={viewState.handleHoverFromMap}
                  isMobile={isMobile}
                  zoomedDisplay={config.zoomedDisplay}
                  showConnectors={config.showConnectors}
                  pinDensity={config.pinDensity}
                  venueFill={config.venueFill}
                  venueStroke={config.venueStroke}
                  sectionStroke={config.sectionStroke}
                  mapBackground={config.mapBackground}
                  sectionBase={config.sectionBase}
                  rowStrokeColor={config.rowStrokeColor}
                  rowFillColor={config.rowFillColor}
                  overlays={config.overlays}
                  onZoomChange={handleZoomChange}
                  onMapReady={handleMapReady}
                  filteredListingsBySection={viewState.listingsBySection}
                  filteredPinsBySection={viewState.pinsBySection}
                  comparedListingIds={comparison.comparedIds}
                />
              </Suspense>
              {isMobile && (
                <div
                  aria-hidden
                  className="absolute right-3 bottom-3 z-[40] flex h-8 w-8 items-center justify-center rounded border border-line-thin bg-white"
                >
                  <Icon name="info" />
                </div>
              )}
              <div className="absolute top-4 left-4 z-[40] flex items-center gap-2">
                {!isMobile && (
                  <div className="flex items-center">
                    <button
                      onClick={() => mapInstanceRef.current?.zoomIn()}
                      className="flex items-center justify-center w-8 h-8 bg-white hover:bg-gray-50 active:bg-gray-100 border-y border-l border-line-thin rounded-l cursor-pointer transition-colors duration-100"
                      aria-label="Zoom in"
                    >
                      <Icon name="plus" />
                    </button>
                    <button
                      onClick={() => mapInstanceRef.current?.zoomOut()}
                      className="flex items-center justify-center w-8 h-8 bg-white hover:bg-gray-50 active:bg-gray-100 border border-line-thin rounded-r cursor-pointer transition-colors duration-100"
                      aria-label="Zoom out"
                    >
                      <Icon name="minus" />
                    </button>
                  </div>
                )}
                <button
                  onClick={() => {
                    const map = mapInstanceRef.current;
                    viewState.clearSelectionState();
                    setCurrentScale(ROW_ZOOM_MIN - 1);
                    if (map) {
                      isResettingRef.current = true;
                      fitVenue(map, { padding: isMobile ? 0 : 40, duration: 600 });
                      map.once('idle', () => {
                        isResettingRef.current = false;
                        setCurrentScale(map.getZoom());
                      });
                    }
                  }}
                  className="flex items-center justify-center w-8 h-8 bg-white hover:bg-gray-50 active:bg-gray-100 border border-line-thin rounded cursor-pointer transition-all duration-150"
                  style={{
                    opacity: hasActiveSelection ? 1 : 0,
                    pointerEvents: hasActiveSelection ? 'auto' : 'none',
                  }}
                  aria-label="Reset map"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-ink" />
                </button>
              </div>
            </div>
          </motion.div>
            <ListingsDrawer
              drawer={drawer}
              mapHeight={MOBILE_MAP_HEIGHT}
              onSettled={() => mapInstanceRef.current?.resize()}
              listingsPanel={
                    <ListingsPanel
                      className="w-full h-full bg-white"
                      {...decisionPanelProps}
                      listings={viewState.listings}
                      zoneColorBySectionId={zoneColorBySectionId}
                      selection={panelSelection}
                      hoverState={viewState.hoverState}
                      sortBy={sortBy}
                      onSortByChange={setSortBy}
                      showHeader={false}
                      onSelectListing={viewState.handleSelectFromPanel}
                      onHoverListing={viewState.handleHoverFromPanel}
                      hasActiveFilters={viewState.hasActiveFilters}
                      onClearFilters={clearFilters}
                      disableHover={isMobile}
                      onPolePosition={viewState.handlePolePosition}
                    />
              }
              rail={
                <CardRail
                  listings={modelDRailListings}
                  zoneColorBySectionId={zoneColorBySectionId}
                  selectedListingId={viewState.selection.listingId}
                  onCenterListing={handleRailCenter}
                  onExpand={drawer.expand}
                  hasActiveFilters={viewState.hasActiveFilters}
                  onClearFilters={clearFilters}
                  onRaiseDrawer={() => drawer.setDetent('default')}
                />
              }
              expanded={
                modelDExpandedListing ? (
                  <ExpandingCard
                    key={modelDExpandedListing.listingId}
                    listing={modelDExpandedListing}
                    eventInfo={model.eventInfo}
                    initialQuantity={viewState.quantityFilter}
                    isCompared={comparison.isCompared(modelDExpandedListing.listingId)}
                    isComparisonFull={comparison.isComparisonFull}
                    onToggleCompare={() => handleToggleCompare(modelDExpandedListing.listingId)}
                    onCollapse={drawer.collapse}
                    onSeeAllInSection={handleSeeAllInSection}
                  />
                ) : null
              }
            />
            </div>
          ) : (
            <>
          {/* Map area.
              Model D's drawer floats over the map rather than sitting below it,
              so the map takes the whole remaining area and the drawer's detent
              decides how much of it stays uncovered. Every other model keeps the
              fixed 35dvh band with the listings region beneath it. */}
          <motion.div
            className={`flex items-center justify-center ${
              !isMobile ? 'flex-1 min-w-0 h-full' : 'shrink-0 w-full'
            }`}
            // Model D's container tracks the drawer rather than filling the page
            // behind it: the drawer's top *is* the bottom of what the buyer can
            // see, so making that the container's height keeps the venue centred
            // in the visible area instead of behind the sheet. `onSettled` calls
            // `map.resize()` once the drag lands, which preserves the centre
            // point across the new size.
            style={isMobile ? { height: mobileMapHeight } : undefined}
            animate={isMobile && isModelD ? { height: mobileMapHeight } : undefined}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { type: 'tween', duration: 0.26, ease: [0.4, 0, 0.2, 1] }
            }
          >
            <div className="relative w-full h-full">
              <Suspense fallback={mapFallback}>
                <LazyMapLibreVenue
                  seatColors={config.seatColors}
                  model={venueModel}
                  theme={config.theme}
                  displayMode={controller.displayMode}
                  seatableIds={seatableIds}
                  sectionCenters={sectionCenters}
                  assets={mapDef.assets}
                  selection={viewState.selection}
                  selectedListing={viewState.selectedListing}
                  hoverState={viewState.hoverState}
                  onSelect={handleMapSelect}
                  onHover={viewState.handleHoverFromMap}
                  isMobile={isMobile}
                  zoomedDisplay={config.zoomedDisplay}
                  showConnectors={config.showConnectors}
                  pinDensity={config.pinDensity}
                  venueFill={config.venueFill}
                  venueStroke={config.venueStroke}
                  sectionStroke={config.sectionStroke}
                  mapBackground={config.mapBackground}
                  sectionBase={config.sectionBase}
                  rowStrokeColor={config.rowStrokeColor}
                  rowFillColor={config.rowFillColor}
                  overlays={config.overlays}
                  onZoomChange={handleZoomChange}
                  onMapReady={handleMapReady}
                  filteredListingsBySection={viewState.listingsBySection}
                  filteredPinsBySection={viewState.pinsBySection}
                  comparedListingIds={comparison.comparedIds}
                />
              </Suspense>
              {isMobile && (
                <div
                  aria-hidden
                  className="absolute right-3 bottom-3 z-[40] flex h-8 w-8 items-center justify-center rounded border border-line-thin bg-white"
                >
                  <Icon name="info" />
                </div>
              )}
              <div className="absolute top-4 left-4 z-[40] flex items-center gap-2">
                {!isMobile && (
                  <div className="flex items-center">
                    <button
                      onClick={() => mapInstanceRef.current?.zoomIn()}
                      className="flex items-center justify-center w-8 h-8 bg-white hover:bg-gray-50 active:bg-gray-100 border-y border-l border-line-thin rounded-l cursor-pointer transition-colors duration-100"
                      aria-label="Zoom in"
                    >
                      <Icon name="plus" />
                    </button>
                    <button
                      onClick={() => mapInstanceRef.current?.zoomOut()}
                      className="flex items-center justify-center w-8 h-8 bg-white hover:bg-gray-50 active:bg-gray-100 border border-line-thin rounded-r cursor-pointer transition-colors duration-100"
                      aria-label="Zoom out"
                    >
                      <Icon name="minus" />
                    </button>
                  </div>
                )}
                <button
                  onClick={() => {
                    const map = mapInstanceRef.current;
                    viewState.clearSelectionState();
                    setCurrentScale(ROW_ZOOM_MIN - 1);
                    if (map) {
                      isResettingRef.current = true;
                      fitVenue(map, { padding: isMobile ? 0 : 40, duration: 600 });
                      map.once('idle', () => {
                        isResettingRef.current = false;
                        setCurrentScale(map.getZoom());
                      });
                    }
                  }}
                  className="flex items-center justify-center w-8 h-8 bg-white hover:bg-gray-50 active:bg-gray-100 border border-line-thin rounded cursor-pointer transition-all duration-150"
                  style={{
                    opacity: hasActiveSelection ? 1 : 0,
                    pointerEvents: hasActiveSelection ? 'auto' : 'none',
                  }}
                  aria-label="Reset map"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-ink" />
                </button>
              </div>
            </div>
          </motion.div>
            </>
          )}

          {/* Mobile: filters + listings panel.
              Model D replaces the fixed split with a draggable drawer; every
              other model keeps the original layout untouched. */}
          {isMobile && !isModelD && (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-white">
              {/* Model C mounts this above the map instead — see `mobileFilterChips`. */}
              {!isModelC && mobileFilterChips}
              <div className={`flex-1 min-h-0 relative overflow-hidden px-3 ${isModelC ? 'pt-3' : ''}`}>
                <ListingsPanel
                  className="w-full h-full bg-white"
                  {...decisionPanelProps}
                  listings={viewState.listings}
                  zoneColorBySectionId={zoneColorBySectionId}
                  selection={panelSelection}
                  hoverState={viewState.hoverState}
                  sortBy={sortBy}
                  onSortByChange={setSortBy}
                  showHeader={false}
                  onSelectListing={viewState.handleSelectFromPanel}
                  onHoverListing={viewState.handleHoverFromPanel}
                  hasActiveFilters={viewState.hasActiveFilters}
                  onClearFilters={clearFilters}
                  disableHover={isMobile}
                  onPolePosition={viewState.handlePolePosition}
                />
              </div>
            </div>
          )}


        </div>

        {/* Mobile: detail overlay — covers full viewport (map + listings). It is a
            sibling of the page rather than a child, so the page can scale back
            underneath it without dragging the detail along. */}
        {/* Gated on the detent, not on viewMode alone: `handleSelect` sets
            viewMode 'detail' once a pin resolves a listing, and under model D a
            pin tap must land in the card rail instead of raising this page. A row
            tap in the vertical list only happens at `full` or `default`. */}
        {isMobile && showDetailOverlay && detailListing && (!isModelD || drawer.detent !== 'cards') && (isModelC ? (
            // The sheet sizes itself from the viewport, so its parent only has to be
            // positioned and clip overflow. Pointer events pass through to the map above
            // the sheet at peek; the sheet opts back in.
            <div className="pointer-events-none absolute inset-0 z-[60] overflow-hidden [&>*]:pointer-events-auto">
              <DetailSheet
                key={detailListing.listingId}
                listing={detailListing}
                eventInfo={model.eventInfo}
                quantity={sheetQuantity}
                onQuantityChange={setSheetQuantity}
                isSaved={!!detailListingId && comparison.isCompared(detailListingId)}
                isAtCapacity={comparison.isComparisonFull}
                onToggleSave={handleToggleCompareFromDetail}
                // Starts the close but must not unmount: the sheet animates out after
                // calling this, and `onAnimationComplete` is what ends the phase.
                onClose={() => {
                  sheetClosingRef.current = true;
                  handleBackFromDetail();
                }}
                onSeeAllInSection={handleSeeAllInSection}
                onSnapChange={setSheetSnap}
                onAnimationComplete={handleSheetAnimationComplete}
              />
            </div>
          ) : (
            <div
              className={`absolute inset-0 z-[60] detail-panel--${detailPhase}`}
              onAnimationEnd={handleDetailAnimationEnd}
            >
              <div
                key={detailListing.listingId}
                className="w-full h-full"
              >
                <TicketDetail
                  className="w-full h-full"
                  listing={detailListing}
                  eventInfo={model.eventInfo}
                  layoutMode={layoutMode}
                  initialQuantity={viewState.quantityFilter}
                  onBack={handleBackFromDetail}
                  showCompare={isModelA || isModelC || isModelD}
                  isCompared={!!detailListingId && comparison.isCompared(detailListingId)}
                  comparedCount={comparison.comparedCount}
                  isComparisonFull={comparison.isComparisonFull}
                  onSeeAllInSection={handleSeeAllInSection}
                  onToggleCompare={handleToggleCompareFromDetail}
                  onViewComparisons={comparison.openComparison}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {isMobile && comparisonModel === 'b' && (
        <DecisionSheet
          isOpen={decision.isPanelOpen}
          selection={decision.selection}
          matchCount={viewState.listings.length}
          hasActiveQuestion={decision.hasActiveQuestion}
          onLevel0Select={decision.selectLevel0}
          onLevel1Select={decision.selectLevel1}
          onBackToLevel0={decision.backToLevel0}
          onClose={decision.hideShell}
        />
      )}

      {isMobile && (
        <>
        <FilterSheet
          isOpen={isFilterSheetOpen}
          sortBy={sortBy}
          onSortByChange={setSortBy}
          quantityFilter={viewState.quantityFilter}
          onQuantityFilterChange={setQuantityFilter}
          onClose={() => setIsFilterSheetOpen(false)}
          availablePerks={viewState.availablePerks}
          perkFilter={viewState.perkFilter}
          onTogglePerk={togglePerk}
          availableZones={viewState.availableZones}
          zoneFilter={viewState.zoneFilter}
          onToggleZone={toggleZone}
          maxPrice={viewState.maxPrice}
          onMaxPriceChange={setMaxPrice}
          minDealScore={viewState.minDealScore}
          onMinDealScoreChange={setMinDealScore}
          onClearFilters={clearFilters}
          resultCount={viewState.listings.length}
        />
        <FilterSheet
          mode="zones"
          isOpen={isZoneSheetOpen}
          sortBy={sortBy}
          onSortByChange={setSortBy}
          quantityFilter={viewState.quantityFilter}
          onQuantityFilterChange={setQuantityFilter}
          onClose={() => setIsZoneSheetOpen(false)}
          availablePerks={viewState.availablePerks}
          perkFilter={viewState.perkFilter}
          onTogglePerk={togglePerk}
          availableZones={viewState.availableZones}
          zoneFilter={viewState.zoneFilter}
          onToggleZone={toggleZone}
          maxPrice={viewState.maxPrice}
          onMaxPriceChange={setMaxPrice}
          minDealScore={viewState.minDealScore}
          onMinDealScoreChange={setMinDealScore}
          onClearFilters={clearFilters}
          resultCount={viewState.listings.length}
        />
        </>
      )}

      <ComparisonView
        isOpen={isModelA && comparison.isComparisonOpen}
        listings={comparison.comparedListings}
        allListings={model.listings}
        eventName={model.eventInfo.eventName}
        zoneColorBySectionId={zoneColorBySectionId}
        layoutMode={layoutMode}
        onClose={comparison.closeComparison}
        onRemove={comparison.handleRemoveFromComparison}
        onView={handleViewFromComparison}
      />

      <CompareShell
        isOpen={isModelC && comparison.isComparisonOpen}
        layoutMode={layoutMode}
        savedCount={comparison.comparedCount}
        onClearAll={comparison.clearComparison}
        onClose={comparison.closeComparison}
      >
        <ComparisonTable
          listings={comparison.comparedListings}
          eventDate={model.eventInfo.eventDate}
          sectionCenters={sectionCenters}
          zoneColorBySectionId={zoneColorBySectionId}
          layoutMode={layoutMode}
          onSelectListing={handleViewFromComparison}
        />
      </CompareShell>

      {/* z-[70] sits under the z-[80] compare surface, so a toast raised while the
          table is open would be hidden; saving happens from the detail anyway. */}
      {isModelC && !comparison.isComparisonOpen && (
        <SaveSnackbar
          snackbar={snackbar}
          onAction={() => {
            dismissSnackbar();
            comparison.openComparison();
          }}
          onDismiss={dismissSnackbar}
          className={isMobile ? 'bottom-24' : 'bottom-6'}
        />
      )}

      {/* Model D's comparison is a table rather than a stack of rows: a centered
          modal on desktop, a near-full-height sheet on mobile. Model A's panel
          above is untouched — the two models must stay comparable. */}
      {isModelD &&
        (isMobile ? (
          <CompareTableSheet
            isOpen={comparison.isComparisonOpen}
            listings={comparison.comparedListings}
            zoneColorBySectionId={zoneColorBySectionId}
            layoutMode={layoutMode}
            onClose={comparison.closeComparison}
            onClearAll={comparison.clearComparedListings}
            onRemove={comparison.handleRemoveFromComparison}
            onView={handleViewFromComparison}
          />
        ) : (
          <CompareTableModal
            isOpen={comparison.isComparisonOpen}
            listings={comparison.comparedListings}
            zoneColorBySectionId={zoneColorBySectionId}
            layoutMode={layoutMode}
            onClose={comparison.closeComparison}
            onClearAll={comparison.clearComparedListings}
            onRemove={comparison.handleRemoveFromComparison}
            onView={handleViewFromComparison}
          />
        ))}
    </div>
  );
}
