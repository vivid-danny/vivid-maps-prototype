import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Listing } from '../model/types';
import {
  MAX_COMPARISON,
  reconcileComparison,
  removeFromComparison,
  resolveComparedListings,
  toggleComparison,
} from '../behavior/comparison';

/**
 * Holds the listings a buyer has marked for comparison (max `MAX_COMPARISON`).
 *
 * `listings` is the quantity-filtered set from useSeatMapPrototypeViewState — a
 * compared listing that drops out of that set leaves the comparison too.
 */
export function useComparison(listings: Listing[]) {
  const [comparedIds, setComparedIds] = useState<string[]>([]);
  const [isComparisonOpen, setIsComparisonOpen] = useState(false);

  useEffect(() => {
    setComparedIds((prev) => reconcileComparison(prev, listings));
  }, [listings]);

  const comparedListings = useMemo(
    () => resolveComparedListings(comparedIds, listings),
    [comparedIds, listings],
  );

  const isCompared = useCallback(
    (listingId: string) => comparedIds.includes(listingId),
    [comparedIds],
  );

  const handleToggleCompare = useCallback((listingId: string) => {
    setComparedIds((prev) => toggleComparison(prev, listingId));
  }, []);

  const handleRemoveFromComparison = useCallback((listingId: string) => {
    setComparedIds((prev) => removeFromComparison(prev, listingId));
  }, []);

  const clearComparison = useCallback(() => {
    setComparedIds([]);
    setIsComparisonOpen(false);
  }, []);

  const openComparison = useCallback(() => setIsComparisonOpen(true), []);
  const closeComparison = useCallback(() => setIsComparisonOpen(false), []);

  // Nothing left to compare — close the modal/sheet rather than show an empty shell.
  useEffect(() => {
    if (isComparisonOpen && comparedIds.length === 0) setIsComparisonOpen(false);
  }, [isComparisonOpen, comparedIds.length]);

  return {
    comparedIds,
    comparedListings,
    comparedCount: comparedIds.length,
    isComparisonFull: comparedIds.length >= MAX_COMPARISON,
    isCompared,
    isComparisonOpen,
    handleToggleCompare,
    handleRemoveFromComparison,
    clearComparison,
    openComparison,
    closeComparison,
  };
}
