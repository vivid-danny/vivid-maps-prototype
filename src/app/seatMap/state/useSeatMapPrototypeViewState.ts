import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { HoverState, LayoutMode, Listing, Perk, PinData, SeatMapModel, SelectionState, ViewMode } from '../model/types';
import { EMPTY_HOVER, EMPTY_SELECTION } from '../model/types';
import type { SeatMapController } from './useSeatMapController';
import { clearHover, getToggledSelection, matchesListingFilters, resolvePoleHover } from '../behavior/rules';
import { PERK_LABELS } from '../behavior/utils';
import { getAvailableZones } from '../model/zones';
import { ROW_ZOOM_MIN } from '../maplibre/constants';
import { deriveVisualSeatAssignments } from '../maplibre/deriveVisualSeatAssignments';

interface UseSeatMapPrototypeViewStateParams {
  model: SeatMapModel;
  layoutMode: LayoutMode;
  controller: SeatMapController;
  currentScale: number;
  setCurrentScale: Dispatch<SetStateAction<number>>;
  navigateFn: (sel: SelectionState, zoom?: number) => void;
  /**
   * Extra narrowing from the comparison model, applied alongside the quantity
   * filter. Model B's decision tree answers arrive here rather than downstream
   * so the venue map filters in step with the list — same path, one definition
   * of what's on offer.
   */
  decisionPredicates?: Array<(listing: Listing) => boolean>;
}

const NO_PREDICATES: Array<(listing: Listing) => boolean> = [];

const DEFAULT_QUANTITY = 2;

export function useSeatMapPrototypeViewState({
  model,
  layoutMode,
  controller,
  currentScale,
  setCurrentScale,
  navigateFn,
  decisionPredicates = NO_PREDICATES,
}: UseSeatMapPrototypeViewStateParams) {
  const [selection, setSelection] = useState<SelectionState>(EMPTY_SELECTION);
  const [hoverState, setHoverState] = useState<HoverState>(EMPTY_HOVER);
  const [showControls, setShowControls] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('listings');
  const [quantityFilter, setQuantityFilter] = useState<number>(DEFAULT_QUANTITY);
  const [perkFilter, setPerkFilter] = useState<Set<Perk>>(() => new Set());
  const [zoneFilter, setZoneFilter] = useState<Set<string>>(() => new Set());
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [minDealScore, setMinDealScore] = useState(0);

  /**
   * What the menus offer, derived from the venue rather than declared. These
   * read the unfiltered listings on purpose: a menu that shrank as the buyer
   * narrowed would hide the option they want to switch to.
   */
  const availablePerks = useMemo(() => {
    const present = new Set<Perk>();
    for (const listing of model.listings) {
      for (const perk of listing.perks) present.add(perk);
    }
    return (Object.keys(PERK_LABELS) as Perk[]).filter((perk) => present.has(perk));
  }, [model.listings]);

  const availableZones = useMemo(() => getAvailableZones(model.listings), [model.listings]);

  /**
   * One definition of "available to this buyer", used by the list, the seat
   * assignments, the pins and the map paint alike. Everything narrowing flows
   * through here — nothing downstream re-derives it.
   */
  const matchesFilters = useCallback(
    (listing: Listing) =>
      matchesListingFilters(listing, {
        quantity: quantityFilter,
        perks: perkFilter,
        zones: zoneFilter,
        maxPrice,
        minDealScore,
      }) && decisionPredicates.every((predicate) => predicate(listing)),
    [quantityFilter, perkFilter, zoneFilter, maxPrice, minDealScore, decisionPredicates],
  );

  // Replaced, never mutated — the memo chain downstream keys off set identity.
  const togglePerk = useCallback((perk: Perk) => {
    setPerkFilter((prev) => {
      const next = new Set(prev);
      if (!next.delete(perk)) next.add(perk);
      return next;
    });
  }, []);

  const toggleZone = useCallback((zoneId: string) => {
    setZoneFilter((prev) => {
      const next = new Set(prev);
      if (!next.delete(zoneId)) next.add(zoneId);
      return next;
    });
  }, []);

  const clearFilters = useCallback(() => {
    setPerkFilter(new Set());
    setZoneFilter(new Set());
    setQuantityFilter(DEFAULT_QUANTITY);
    setMaxPrice(null);
    setMinDealScore(0);
  }, []);

  /**
   * How many of each dropdown's own options are on. The chips report their own
   * count and nothing else, so a buyer reads every chip in the row the same way.
   * Quantity counts as applied only away from its default — it always holds a
   * value, so "2 Tickets" is the absence of a choice, not a choice.
   */
  const priceFilterCount = (maxPrice !== null ? 1 : 0) + (minDealScore > 0 ? 1 : 0);
  const quantityFilterCount = quantityFilter === DEFAULT_QUANTITY ? 0 : 1;

  const hasActiveFilters =
    perkFilter.size > 0 || zoneFilter.size > 0 || priceFilterCount > 0 || quantityFilterCount > 0;

  const listings = useMemo(
    () => model.listings.filter(matchesFilters),
    [model.listings, matchesFilters],
  );

  const listingsBySection = useMemo(() => {
    const map = new Map<string, Listing[]>();
    for (const l of listings) {
      const arr = map.get(l.sectionId);
      if (arr) arr.push(l);
      else map.set(l.sectionId, [l]);
    }
    return map;
  }, [listings]);

  const visualSeatAssignments = useMemo(() => {
    return deriveVisualSeatAssignments({
      ...model,
      listings,
      listingsBySection,
    });
  }, [model, listings, listingsBySection]);

  const selectedListing = useMemo(() => {
    if (!selection.listingId) return null;
    return listings.find((l) => l.listingId === selection.listingId) || null;
  }, [listings, selection.listingId]);

  const pinsBySection = useMemo(() => {
    const map = new Map<string, PinData[]>();
    for (const [sectionId, pins] of model.pinsBySection) {
      const filtered = pins.filter((p) => matchesFilters(p.listing));
      if (filtered.length > 0) map.set(sectionId, filtered);
    }
    return map;
  }, [model.pinsBySection, matchesFilters]);

  // Clear selected listing if it gets filtered out by quantity change
  useEffect(() => {
    if (selection.listingId && !listings.some(l => l.listingId === selection.listingId)) {
      setSelection(prev => ({ ...prev, listingId: null, seatIds: [] }));
      setViewMode('listings');
    }
  }, [listings, selection.listingId]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setSelection(EMPTY_SELECTION);
      setCurrentScale(ROW_ZOOM_MIN - 1);
    }, 50);

    return () => clearTimeout(timeout);
  }, [layoutMode, setCurrentScale]);

  const navigateToSelection = useCallback((sel: SelectionState) => {
    if (!sel.sectionId) return;
    navigateFn(sel);
  }, [navigateFn]);

  const handleSelect = useCallback((newSelection: SelectionState) => {
    let nextSelection = getToggledSelection(selection, newSelection);

    if (nextSelection === EMPTY_SELECTION) {
      setSelection(EMPTY_SELECTION);
      setViewMode('listings');
    } else {
      // Resolve listingId from seatIds when the map click doesn't know it
      if (!nextSelection.listingId && nextSelection.seatIds.length > 0) {
        const matchSeatId = nextSelection.seatIds.find((seatId) =>
          visualSeatAssignments.visualSeatListingBySeatId.has(seatId),
        );
        const match = matchSeatId
          ? visualSeatAssignments.visualSeatListingBySeatId.get(matchSeatId) ?? null
          : listings.find((l) =>
            nextSelection.seatIds.some((id) => l.seatIds.includes(id))
          ) ?? null;
        if (match) {
          nextSelection = {
            ...nextSelection,
            listingId: match.listingId,
            rowId: visualSeatAssignments.visualRowIdByListingId.get(match.listingId) ?? match.rowId,
            seatIds: visualSeatAssignments.visualSeatIdsByListingId.get(match.listingId) ?? match.seatIds,
          };
        }
      }
      setSelection(nextSelection);
      navigateToSelection(nextSelection);
      setViewMode(nextSelection.listingId ? 'detail' : 'listings');
    }
  }, [selection, navigateToSelection, listings]);

  const handleSelectFromPanel = useCallback((listing: Listing) => {
    // If already viewing this listing's detail, go back to listings
    if (viewMode === 'detail' && selection.listingId === listing.listingId) {
      setViewMode('listings');
      // Check if this listing is in a zone row — return to zone row selection
      const sectionData = model.sectionDataById.get(listing.sectionId);
      const row = listing.rowId ? sectionData?.rows.find(r => r.rowId === listing.rowId) : undefined;
      if (row?.isZoneRow) {
        setSelection({ sectionId: listing.sectionId, rowId: listing.rowId, listingId: null, seatIds: [] });
      } else {
        setSelection({ ...EMPTY_SELECTION, sectionId: selection.sectionId });
      }
      return;
    }

    const newSelection: SelectionState = {
      sectionId: listing.sectionId,
      rowId: visualSeatAssignments.visualRowIdByListingId.get(listing.listingId) ?? listing.rowId,
      listingId: listing.listingId,
      seatIds: visualSeatAssignments.visualSeatIdsByListingId.get(listing.listingId) ?? listing.seatIds,
    };

    setSelection(newSelection);
    setViewMode('detail');
    if (layoutMode !== 'mobile') {
      navigateToSelection(newSelection);
    }
  }, [viewMode, selection, model.sectionDataById, layoutMode, navigateToSelection, visualSeatAssignments]);

  const handleBackToListings = useCallback(() => {
    setViewMode('listings');
    // If current selection is in a zone row, return to row-level selection
    if (selection.rowId && selection.sectionId) {
      const sectionData = model.sectionDataById.get(selection.sectionId);
      const row = sectionData?.rows.find(r => r.rowId === selection.rowId);
      if (row?.isZoneRow) {
        setSelection({ sectionId: selection.sectionId, rowId: selection.rowId, listingId: null, seatIds: [] });
        navigateFn({ sectionId: selection.sectionId, rowId: null, listingId: null, seatIds: [] }, 16);
        return;
      }
    }
    setSelection({ ...EMPTY_SELECTION, sectionId: selection.sectionId, rowId: selection.rowId });
    navigateFn({ sectionId: selection.sectionId, rowId: selection.rowId, listingId: null, seatIds: [] }, 16);
  }, [selection, model.sectionDataById, navigateFn]);

  const handleHoverFromPanel = useCallback((listing: Listing | null) => {
    if (layoutMode === 'mobile') return;
    if (listing) {
      setHoverState({
        listingId: listing.listingId,
        sectionId: listing.sectionId,
        rowId: listing.rowId ?? null,
        source: 'pointer',
      });
    } else {
      setHoverState(clearHover());
    }
  }, [layoutMode]);

  const handleHoverFromMap = useCallback((hover: HoverState) => {
    if (layoutMode === 'mobile') return;
    setHoverState({ ...hover, source: 'pointer' });
  }, [layoutMode]);

  const handlePolePosition = useCallback((listing: Listing | null) => {
    setHoverState((prev) => resolvePoleHover(prev, listing, layoutMode));
  }, [layoutMode]);

  const clearSelectionState = useCallback(() => {
    setSelection(EMPTY_SELECTION);
    setHoverState(EMPTY_HOVER);
    setViewMode('listings');
  }, []);

  const resetViewState = useCallback(() => {
    clearSelectionState();
    clearFilters();
  }, [clearSelectionState, clearFilters]);

  return {
    selection,
    hoverState,
    currentScale,
    showControls,
    viewMode,
    setViewMode,
    listings,
    selectedListing,
    listingsBySection,
    pinsBySection,
    quantityFilter,
    setQuantityFilter,
    perkFilter,
    zoneFilter,
    maxPrice,
    setMaxPrice,
    minDealScore,
    setMinDealScore,
    priceFilterCount,
    quantityFilterCount,
    togglePerk,
    toggleZone,
    clearFilters,
    hasActiveFilters,
    availablePerks,
    availableZones,
    setShowControls,
    setSelection,
    clearSelectionState,
    resetViewState,
    handleSelect,
    handleSelectFromPanel,
    handleBackToListings,
    handleHoverFromPanel,
    handleHoverFromMap,
    handlePolePosition,
  };
}
