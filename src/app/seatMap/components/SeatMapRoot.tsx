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
import { CompareShell } from '../modelB/CompareShell';
import { ComparisonTable } from '../modelB/ComparisonTable';
import { DetailSheet } from '../modelB/DetailSheet';
import { SaveSnackbar } from '../modelB/SaveSnackbar';
import { useSaveSnackbar } from '../modelB/useSaveSnackbar';
import { CompareTableModal } from '../modelC/CompareTableModal';
import { CompareTableSheet } from '../modelC/CompareTableSheet';
import { ListingsDrawer } from '../modelC/ListingsDrawer';
import { CardRail } from '../modelC/CardRail';
import { ExpandingCard } from '../modelC/ExpandingCard';
import { useListingsDrawer } from '../modelC/useListingsDrawer';
import { RAIL_STRIP_HEIGHT, sheetTop } from '../modelC/sheetTop';
import { railListings } from '../modelC/railListings';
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
import {
  closesComparisonWhenEmpty,
  saveFeedbackForToggle,
  showsSaveSnackbar,
} from '../behavior/comparison';
import { useLayoutMode } from '../state/useLayoutMode';
import { PrototypeControls } from './PrototypeControls';
import type { ComparisonModel } from '../model/comparisonModel';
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
  const isModelB = comparisonModel === 'b';
  const isModelC = comparisonModel === 'c';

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

  const drawer = useListingsDrawer({ enabled: isModelC && isMobile });

  const viewState = useSeatMapPrototypeViewState({
    model,
    layoutMode,
    controller,
    currentScale,
    setCurrentScale,
    navigateFn,
  });
  // Model B reconciles against the unfiltered set so a saved column survives the
  // buyer narrowing filters; A and C drop a compared listing that filters out.
  // `closesComparisonWhenEmpty` is true for every model but C.
  const comparison = useComparison(
    isModelB ? model.listings : viewState.listings,
    closesComparisonWhenEmpty(comparisonModel),
  );
  const { snackbar, notifySaved, dismiss: dismissSnackbar } = useSaveSnackbar();

  const { resetViewState } = viewState;
  const hasActiveSelection = !!(
    viewState.selection.sectionId
    || viewState.selection.rowId
    || viewState.selection.listingId
    || viewState.selection.seatIds.length > 0
  );

  /**
   * The reset control. A selection is the usual reason to want it, but a buyer
   * who pinched into the venue with nothing selected is just as stranded — in
   * model C's carousel mode, where the map is the whole screen, that is the
   * common case.
   */
  const canResetMap = hasActiveSelection || displayZoom >= ROW_ZOOM_MIN;

  const handleResetAll = useCallback(() => {
    resetConfig();
    resetViewState();
    comparison.clearComparison();
    clearUrlParams();
    setControlsResetVersion((prev) => prev + 1);
  }, [resetConfig, resetViewState, comparison.clearComparison]);

  const {
    togglePerk,
    toggleZone,
    clearFilters,
    setQuantityFilter,
    setMaxPrice,
    setMinDealScore,
  } = viewState;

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

  // --- Detail panel slide transition ---
  // Model B keeps saved listings the filters exclude, but the shared view state clears any
  // selection that is not in the filtered list, so such a listing cannot be opened through
  // `selection`. The root holds it here instead and shows its detail directly.
  const [pinnedListing, setPinnedListing] = useState<Listing | null>(null);
  // The pin wins over a selection that is already open, so choosing a filtered-out column
  // from inside another listing's detail switches to it. Leaving `selection` alone is what
  // keeps the `[viewState.selection]` effect from clearing the pin.
  const hasPin = isModelB && !!pinnedListing;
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
        // Model B: a close the sheet did not start itself (map tap, "see all in
        // section") has no slide-out coming to report completion, so end it here.
        if (isModelB && isMobileRef.current && !sheetClosingRef.current) return 'closed';
        if (prev === 'open') return 'exiting';
        if (prev === 'entering') return 'closed'; // interrupted mid-enter: instant close
        return prev;
      });
    }
  }, [isDetailOpen, isModelB]);

  // Model A advances the phase off the panel's CSS `animationend`. Model B uses
  // the same phase lifecycle but not the CSS animation: DetailSheet is driven by motion
  // values, so it reports completion through `onAnimationComplete` instead.
  const handleDetailAnimationEnd = (e: React.AnimationEvent) => {
    if (e.target !== e.currentTarget) return; // block bubbled events from inner content
    if (detailPhase === 'entering') setDetailPhase('open');
    if (detailPhase === 'exiting') setDetailPhase('closed');
  };

  // Model B: where the sheet last settled, so the page behind only recedes at expanded.
  const [sheetSnap, setSheetSnap] = useState<'peek' | 'expanded'>('peek');
  // Model B fades the page back with a transition (`--sheet` carries it, `--sheet-expanded`
  // the recede); A and C keep the keyframed phase classes.
  const detailUnderlayClass = isModelB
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

  // Model B's sheet quantity: seeded from the filter, but changing it does not refilter.
  const [sheetQuantity, setSheetQuantity] = useState(viewState.quantityFilter);
  useEffect(() => {
    if (isModelB) setSheetQuantity(viewState.quantityFilter);
  }, [isModelB, detailListing?.listingId, viewState.quantityFilter]);

  // --- Comparison ---
  const detailListingId = detailListing?.listingId ?? null;
  const { handleToggleCompare, closeComparison } = comparison;
  // Model C's rail asks "is this one saved?" once per visible card, so the
  // array's `includes` becomes a scan per card per render.
  const comparedIdSet = useMemo(
    () => new Set(comparison.comparedIds),
    [comparison.comparedIds],
  );
  const { handleSelectFromPanel } = viewState;

  // The drawer's top is the bottom edge of the visible map, so the two share one
  // source of truth. Every other model keeps the fixed band below the map.
  const mobileMapHeight = isModelC
    ? // At the `cards` detent the map is full-bleed and the cards float over it.
      // Sized to the drawer's top instead, the strip behind the cards is the
      // page's own white background, and the cards read as sitting in a panel —
      // the thing this detent drops its chrome to avoid. At `full`/`default` the
      // drawer's top *is* the bottom of the visible map, so the two still share
      // one source of truth there.
      drawer.detent === 'cards'
      ? '100%'
      : sheetTop(drawer.detent, MOBILE_MAP_HEIGHT, drawer.expandedListingId !== null)
    : MOBILE_MAP_HEIGHT;

  /**
   * One map adjustment per settle, never per frame.
   *
   * At the `cards` detent the canvas runs full-bleed under the floating cards,
   * so the bottom strip of it is covered. Camera padding keeps the venue centred
   * in what the buyer can actually *see* without touching the zoom they chose —
   * sizing the container to the drawer's top instead would put a white panel
   * behind the cards, and refitting the venue would throw their zoom away.
   */
  const handleDrawerSettled = useCallback(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    map.resize();
    map.setPadding({
      top: 0,
      right: 0,
      bottom: drawer.detent === 'cards' ? RAIL_STRIP_HEIGHT : 0,
      left: 0,
    });
  }, [drawer.detent]);

  /**
   * The rail and the vertical list are two renderings of one set.
   *
   * Both read the **live** selection, so dropping to the rail and raising the
   * list back up can never change which listings the buyer is looking at. The
   * rail no longer narrows anything itself — see `handleRailCenter`, which pans
   * the camera instead of writing a section selection. A frozen copy of the
   * selection used to live here; it put the two renderings permanently out of
   * step with the map.
   */
  const modelCRailListings = useMemo(
    () =>
      // `ListingsDrawer` mounts the rail only at the `cards` detent, so sorting
      // the filtered set at `full`/`default` is work nothing renders. The rail
      // remounts on arrival, by which point this has recomputed.
      isModelC && isMobile && drawer.detent === 'cards'
        ? railListings(viewState.listings, viewState.selection, sortBy)
        : [],
    [isModelC, isMobile, drawer.detent, viewState.listings, viewState.selection, sortBy],
  );

  const modelCExpandedListing = useMemo(
    () =>
      drawer.expandedListingId
        ? viewState.listings.find((l) => l.listingId === drawer.expandedListingId) ?? null
        : null,
    [drawer.expandedListingId, viewState.listings],
  );

  /**
   * Model C, mobile: tapping a price pin collapses the drawer to the card rail
   * with that listing centered, instead of raising the full-screen detail page.
   *
   * This wraps the map's own callback rather than watching selection in an
   * effect, because an effect could not tell a pin tap from a row tap in the
   * list — and those must do different things. `EMPTY_SELECTION` (a tap on empty
   * canvas) is a deselect, not a focus, so it leaves the detent alone.
   */
  const handleMapSelect = useCallback(
    (selection: SelectionState) => {
      const focusesRail = isModelC && isMobile && !!selection.sectionId;
      if (focusesRail) drawer.focusFromMap();
      viewState.handleSelect(selection);
      // `handleSelect` sets viewMode 'detail' whenever the selection resolves a
      // listing — which a pin does at seat zoom. Under model C that page must
      // not open: the rail is the answer. Suppressing only the overlay is not
      // enough, because its own animationend handler is what advances the phase
      // machine; without it the page stays dimmed at `detail-underlay--entering`
      // and the overlay springs up the moment the drawer leaves `cards`.
      if (focusesRail) viewState.setViewMode('listings');
    },
    [isModelC, isMobile, drawer, viewState],
  );

  /**
   * The rail reporting which card came to rest in the center.
   *
   * This marks the listing and pans the camera — it deliberately does **not**
   * touch `sectionId`/`rowId`, and deliberately does not go through
   * `handleSelect`. `handleSelect` toggles: centring a card in the already
   * selected section read as a second tap and cleared the selection, which
   * widened the rail, which scrolled it to a card in some other section, which
   * selected *that* — the map and the carousel walking away from each other a
   * swipe at a time, and the narrowing left behind when the drawer went back up.
   *
   * Panning with the buyer's own zoom is the other half of that: `navigateFn`
   * would zoom to row level on every settle, which flips `displayMode` mid-swipe.
   */
  const handleRailCenter = useCallback(
    (listing: Listing) => {
      // Returning `prev` unchanged matters: the rail's contents are derived from
      // the selection, so a new state object would rebuild the list, re-run the
      // scroll-into-view effect, fire another scroll, and settle again — a swipe
      // that never stops reporting itself.
      viewState.setSelection((prev) =>
        prev.listingId === listing.listingId
          ? prev
          : { ...prev, listingId: listing.listingId, seatIds: listing.seatIds },
      );
      const map = mapInstanceRef.current;
      const entry = sectionCenters.get(listing.sectionId);
      if (map && entry) {
        map.easeTo({ center: entry.center, duration: 400, essential: true });
      }
    },
    [viewState, sectionCenters],
  );

  const { isCompared, isComparisonFull, comparedCount } = comparison;

  /**
   * The one save path for every control that can add a listing to the
   * comparison — model B's detail, and all three of model C's (the rail card's
   * bookmark, `ExpandingCard`'s bookmark and the detail chip). Routing them
   * through one callback is what keeps C's three controls from drifting apart
   * on which of them confirms a save. Toast only when the toggle adds; removing,
   * or a comparison already at `MAX_COMPARISON`, raises nothing.
   */
  const toggleCompareWithFeedback = useCallback(
    (listingId: string) => {
      const feedback = saveFeedbackForToggle(comparisonModel, {
        isCompared: isCompared(listingId),
        isFull: isComparisonFull,
      });
      if (feedback === 'raise') {
        // The banner names the section, so it is resolved from the *unfiltered*
        // set: model B can save a listing the current filters exclude.
        const saved = model.listings.find((l) => l.listingId === listingId);
        notifySaved(comparedCount + 1, saved?.sectionLabel ?? null);
      }
      if (feedback === 'dismiss') dismissSnackbar();
      handleToggleCompare(listingId);
    },
    [
      comparisonModel,
      handleToggleCompare,
      isCompared,
      isComparisonFull,
      comparedCount,
      notifySaved,
      dismissSnackbar,
      model.listings,
    ],
  );

  /*
   * The toast is hidden under an open comparison surface but its dismiss timer
   * keeps running, so closing the surface inside those four seconds would replay
   * the pill's entrance as if a fresh save had happened. Model C's chip is always
   * in the filter row, so that round trip is one tap away at any moment.
   */
  const { isComparisonOpen } = comparison;
  useEffect(() => {
    if (isComparisonOpen) dismissSnackbar();
  }, [isComparisonOpen, dismissSnackbar]);

  const handleToggleCompareFromDetail = useCallback(() => {
    if (!detailListingId) return;
    toggleCompareWithFeedback(detailListingId);
  }, [detailListingId, toggleCompareWithFeedback]);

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
    if (isModelB && !viewState.listings.some((l) => l.listingId === listing.listingId)) {
      setPinnedListing(listing);
      return;
    }
    // Model C's mobile detail at the `cards` detent is `ExpandingCard`, not the
    // full-screen page — that overlay is gated on the detent. Selecting alone
    // would close the table onto a bare map, so expand the card as well.
    if (isModelC && isMobile && drawer.detent === 'cards') {
      handleRailCenter(listing);
      drawer.expand(listing.listingId);
      return;
    }
    // handleSelectFromPanel toggles back to the list when the listing is already
    // open — skip it so "View" never closes the detail you're looking at.
    if (viewState.selection.listingId === listing.listingId && viewState.viewMode === 'detail') return;
    handleSelectFromPanel(listing);
  }, [closeComparison, drawer, handleRailCenter, handleSelectFromPanel, isMobile, isModelB, isModelC, viewState.listings, viewState.selection.listingId, viewState.viewMode]);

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
   * A and off keep it directly above the listings panel, where it has always
   * been. Model B lifts it to just under the event header, above the map: its
   * detail arrives as a sheet over the bottom of the page, so a filter row down
   * there is covered the moment a listing is opened. Above the map it survives
   * the sheet. Model C mounts its own copy there too, for the same reason.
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

  /**
   * The map area, built once and mounted in one of two places: inside model C's
   * positioned map/drawer region on mobile, or directly in the row every other
   * model uses. The two were identical copies, which is how one of them came to
   * be a z-index behind the other.
   *
   * `mapControlLayer`: mobile model C raises a scrim over the whole region for an
   * expanded rail card, and the reset control has to dim with the rest of the live
   * chrome rather than float bright over a ticket-detail sheet. It therefore sits
   * on the info button's layer, below that scrim. Nothing else has a scrim to get
   * under, so everything else keeps the higher layer. Both class names are written
   * out in full — Tailwind only emits what it can see.
   */
  const mapControlLayer = isMobile && isModelC ? 'z-[35]' : 'z-[40]';

  /*
   * Model C's drawer floats over the map rather than sitting below it, so the
   * map takes the whole remaining area and the drawer's detent decides how much
   * of it stays uncovered. Every other model keeps the fixed 35dvh band with the
   * listings region beneath it.
   */
  const mapArea = (
    <motion.div
      className={`flex items-center justify-center ${
        !isMobile ? 'flex-1 min-w-0 h-full' : 'shrink-0 w-full'
      }`}
      // Model C's container tracks the drawer rather than filling the page
      // behind it: the drawer's top *is* the bottom of what the buyer can
      // see, so making that the container's height keeps the venue centred
      // in the visible area instead of behind the sheet. `onSettled` calls
      // `map.resize()` once the drag lands, which preserves the centre
      // point across the new size.
      style={isMobile ? { height: mobileMapHeight } : undefined}
      animate={isMobile && isModelC ? { height: mobileMapHeight } : undefined}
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
            className="absolute right-3 top-3 z-[35] flex h-8 w-8 items-center justify-center rounded border border-line-thin bg-white"
          >
            <Icon name="info" />
          </div>
        )}
        <div className={`absolute top-4 left-4 ${mapControlLayer} flex items-center gap-2`}>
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
              opacity: canResetMap ? 1 : 0,
              pointerEvents: canResetMap ? 'auto' : 'none',
            }}
            aria-label="Reset map"
          >
            <RotateCcw className="w-3.5 h-3.5 text-ink" />
          </button>
        </div>
      </div>
    </motion.div>
  );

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
                        showCompare={comparisonModel !== 'off'}
                        isCompared={!!detailListingId && comparison.isCompared(detailListingId)}
                        isComparisonFull={comparison.isComparisonFull}
                        onSeeAllInSection={handleSeeAllInSection}
                        onToggleCompare={handleToggleCompareFromDetail}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Mobile: event info header, and — under model B only — the filter row,
              lifted above the map so the detail sheet can't cover it. */}
          {isMobile && (
            <div className="shrink-0">
              <EventDetails eventInfo={model.eventInfo} variant="mobile" />
              {isModelB && mobileFilterChips}
            </div>
          )}

          {/* Model C, mobile: the filter row lives here — under the event header
              and above the map — rather than inside the drawer. Carried in the
              drawer it slid off the bottom of the screen at the `cards` detent,
              so collapsing the list to look at the map cost the buyer their
              filters. Every other model keeps its chips in the listings region,
              where they already never scroll away. */}
          {isMobile && isModelC && (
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

          {isMobile && isModelC ? (
            /* Model C's map and drawer share one positioned region, and that
               region starts below the filter row. The drawer is `absolute` to
               it, so `sheetTop`'s `0px` at the `full` detent means "just under
               the chips" rather than "the top of the page" — which is what used
               to cover the chip row with the listings panel. */
            <div
              className="relative flex min-h-0 flex-1 flex-col"
              // The drawer's rounded top corners sit over this, and at the
              // `default` detent the map container stops exactly at the drawer's
              // top — so whatever the corners reveal is *this* background, not
              // the map. Left at the page's white it reads as a white card
              // behind the panel and the corners disappear; painted the map's
              // own background they read as corners over the venue.
              style={{ backgroundColor: config.mapBackground }}
            >
          {mapArea}
            {/* Scrim behind an expanded card. The card takes the whole
                map/drawer region, so what is left showing is the event header
                and the filter row — live chrome butting straight up against a
                ticket-detail surface. Dimming it puts the card on its own layer
                and gives the buyer the usual tap-outside way out. */}
            {drawer.expandedListingId !== null && (
              <motion.div
                aria-hidden
                onClick={drawer.collapse}
                className="fixed inset-0 z-[39] bg-[rgba(4,9,44,0.45)]"
                initial={prefersReducedMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : { type: 'tween', duration: 0.22, ease: [0.4, 0, 0.2, 1] }
                }
              />
            )}
            <ListingsDrawer
              drawer={drawer}
              mapHeight={MOBILE_MAP_HEIGHT}
              onSettled={handleDrawerSettled}
              listingsPanel={
                    <ListingsPanel
                      className="w-full h-full bg-white"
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
                  listings={modelCRailListings}
                  zoneColorBySectionId={zoneColorBySectionId}
                  selectedListingId={viewState.selection.listingId}
                  onCenterListing={handleRailCenter}
                  onExpand={drawer.expand}
                  hasActiveFilters={viewState.hasActiveFilters}
                  onClearFilters={clearFilters}
                  onRaiseDrawer={() => drawer.setDetent('default')}
                  comparedListingIds={comparedIdSet}
                  isComparisonFull={comparison.isComparisonFull}
                  onToggleCompare={toggleCompareWithFeedback}
                />
              }
              expanded={
                modelCExpandedListing ? (
                  <ExpandingCard
                    key={modelCExpandedListing.listingId}
                    listing={modelCExpandedListing}
                    eventInfo={model.eventInfo}
                    initialQuantity={viewState.quantityFilter}
                    isCompared={comparison.isCompared(modelCExpandedListing.listingId)}
                    isComparisonFull={comparison.isComparisonFull}
                    onToggleCompare={() => toggleCompareWithFeedback(modelCExpandedListing.listingId)}
                    onCollapse={drawer.collapse}
                    onSeeAllInSection={handleSeeAllInSection}
                  />
                ) : null
              }
            />
            </div>
          ) : (
            <>
          {mapArea}
            </>
          )}

          {/* Mobile: filters + listings panel.
              Model C replaces the fixed split with a draggable drawer; every
              other model keeps the original layout untouched. */}
          {isMobile && !isModelC && (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-white">
              {/* Model B mounts this above the map instead — see `mobileFilterChips`. */}
              {!isModelB && mobileFilterChips}
              <div className={`flex-1 min-h-0 relative overflow-hidden px-3 ${isModelB ? 'pt-3' : ''}`}>
                <ListingsPanel
                  className="w-full h-full bg-white"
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
            viewMode 'detail' once a pin resolves a listing, and under model C a
            pin tap must land in the card rail instead of raising this page. A row
            tap in the vertical list only happens at `full` or `default`. */}
        {isMobile && showDetailOverlay && detailListing && (!isModelC || drawer.detent !== 'cards') && (isModelB ? (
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
                  showCompare={comparisonModel !== 'off'}
                  isCompared={!!detailListingId && comparison.isCompared(detailListingId)}
                  isComparisonFull={comparison.isComparisonFull}
                  onSeeAllInSection={handleSeeAllInSection}
                  onToggleCompare={handleToggleCompareFromDetail}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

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
        isOpen={isModelB && comparison.isComparisonOpen}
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

      {/* Models B and C both confirm a save with this banner (`showsSaveSnackbar`).
          It stays mounted whatever the comparison surface is doing — the effect
          above dismisses it when the surface opens, so there is nothing left to
          hide under z-[80], and unmounting the whole thing would cut the exit
          animation short and tear down the live region with it.

          Model C takes it edge to edge at the top, 8px clear of three edges: its
          bottom is always occupied — the drawer at `full`/`default`, the floating
          rail at `cards`, `ExpandingCard`'s Checkout bar when expanded — and full
          width over the event header (mobile) or the site header (desktop) reads
          as a page-level alert rather than as part of the chip row below it.
          Page-level rather than mounted inside C's map/drawer region, so a save
          from `ExpandingCard` is not dimmed by that card's own scrim. */}
      {showsSaveSnackbar(comparisonModel) && (
        <SaveSnackbar
          snackbar={snackbar}
          onAction={() => {
            dismissSnackbar();
            comparison.openComparison();
          }}
          placement={isModelC ? 'top-full-bleed' : 'bottom-center'}
          lifted={!isModelC && isMobile}
        />
      )}

      {/* Model C's comparison is a table rather than a stack of rows: a centered
          modal on desktop, a near-full-height sheet on mobile. Model A's panel
          above is untouched — the two models must stay comparable. */}
      {isModelC &&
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
