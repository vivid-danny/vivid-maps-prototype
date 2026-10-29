import { useEffect, useState } from 'react';
import type { SeatColors } from '../model/types';
import type { SeatMapConfig } from '../config/types';
import { COMPARISON_MODELS } from '../config/types';
import { THEMES, THEME_IDS } from '../config/themes';
import type { ThemeId } from '../config/themes';

const STORAGE_KEY = 'seat-map-prototype-config';
const VALID_THEME_IDS: readonly string[] = THEME_IDS;
const VALID_COMPARISON_MODELS: readonly string[] = COMPARISON_MODELS;

function readStoredConfig(): Partial<SeatMapConfig> | null {
  if (typeof window === 'undefined') return null;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

interface UseSeatMapConfigParams {
  initialConfig: SeatMapConfig;
  resetConfig: SeatMapConfig;
}

export function useSeatMapConfig({ initialConfig, resetConfig: resetConfigValue }: UseSeatMapConfigParams) {
  const [config, setConfig] = useState<SeatMapConfig>(() => {
    const stored = readStoredConfig();
    if (!stored) return initialConfig;

    // Migration: discard pinDensity if it's not the current object shape
    if (stored.pinDensity !== undefined && typeof stored.pinDensity !== 'object') {
      delete stored.pinDensity;
    } else if (stored.pinDensity) {
      const pinDensity = stored.pinDensity as Partial<SeatMapConfig['pinDensity']> & { seats?: number };
      if (typeof pinDensity.sections !== 'number' || typeof pinDensity.rows !== 'number') {
        delete stored.pinDensity;
      } else if (typeof pinDensity.seatsBackground !== 'number') {
        stored.pinDensity = {
          sections: pinDensity.sections,
          rows: pinDensity.rows,
          seatsBackground: typeof pinDensity.seats === 'number'
            ? pinDensity.seats
            : initialConfig.pinDensity.seatsBackground,
        };
      }
    }

    // Theme migration
    if (!stored.theme || !VALID_THEME_IDS.includes(stored.theme as ThemeId)) {
      stored.theme = 'branded';
    }

    // Comparison model migration — a stale/renamed value would survive the
    // `...stored` spread and leave the ToggleGroup with nothing highlighted.
    if (!stored.comparisonModel || !VALID_COMPARISON_MODELS.includes(stored.comparisonModel)) {
      stored.comparisonModel = initialConfig.comparisonModel;
    }

    // Migration: listing card size is now fixed to the standard spec
    delete (stored as Record<string, unknown>).listingCardSize;

    // Migration: flat overlay fields → nested overlays object
    if (!stored.overlays || typeof stored.overlays !== 'object') {
      delete (stored as Record<string, unknown>).mutedOverlay;
      delete (stored as Record<string, unknown>).selectedOverlay;
      delete (stored as Record<string, unknown>).zoneHoverOverlay;
      delete (stored as Record<string, unknown>).selectedOutlineColor;
    }

    // ThemeOverrides migration
    if (!stored.themeOverrides || typeof stored.themeOverrides !== 'object') {
      stored.themeOverrides = stored.seatColors
        ? { branded: { ...initialConfig.seatColors, ...stored.seatColors } }
        : {};
    }

    // Derive seatColors from theme + overrides (ignore any stale stored seatColors)
    const theme = stored.theme as ThemeId;
    const seatColors = (stored.themeOverrides as Record<string, SeatColors>)[theme] ?? THEMES[theme];

    return {
      ...initialConfig,
      ...stored,
      seatColors,
    };
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  }, [config]);

  const updateConfig = (updates: Partial<SeatMapConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...updates };

      if (updates.theme !== undefined && updates.theme !== prev.theme) {
        // Theme switch: load colors from overrides (if customized) or theme defaults
        next.seatColors = next.themeOverrides?.[updates.theme] ?? THEMES[updates.theme];
      } else if (updates.seatColors) {
        // Color picker change: merge into seatColors AND save to themeOverrides
        next.seatColors = { ...prev.seatColors, ...updates.seatColors };
        next.themeOverrides = {
          ...prev.themeOverrides,
          [prev.theme]: next.seatColors,
        };
      }

      return next;
    });
  };

  const updateSeatColor = (key: keyof SeatColors, value: string) => {
    setConfig((prev) => {
      const newSeatColors = { ...prev.seatColors, [key]: value };
      return {
        ...prev,
        seatColors: newSeatColors,
        themeOverrides: {
          ...prev.themeOverrides,
          [prev.theme]: newSeatColors,
        },
      };
    });
  };

  const resetConfig = () => {
    setConfig(resetConfigValue);
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  };

  return {
    config,
    setConfig,
    updateConfig,
    updateSeatColor,
    resetConfig,
  };
}
