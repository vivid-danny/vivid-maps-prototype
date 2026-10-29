import type { DisplayMode, SeatColors } from '../model/types';
import type { ThemeId } from './themes';

export const COMPARISON_MODELS = ['a', 'b'] as const;
export type ComparisonModel = (typeof COMPARISON_MODELS)[number];

export type PinDensityConfig = {
  sections: number;
  rows: number;
  seatsBackground: number;
};

export interface LevelOverlays {
  muted: string;
  selected: string;
  hover: string;
  selectedOutline: string;
  hoverInSeats?: string;              // row hover override when displayMode === 'seats'
  selectedInSeats?: string;           // row selected overlay override when displayMode === 'seats'
  selectedOutlineInSeats?: string;    // row selected outline override when displayMode === 'seats'
}

export interface SeatMapConfig {
  initialDisplay: DisplayMode;
  zoomedDisplay: DisplayMode;
  connectorWidth: number;
  showConnectors: boolean;
  comparisonModel: ComparisonModel;
  sectionStrokeWidth: number;
  venueStrokeWidth: number;
  seatColors: SeatColors;
  pinDensity: PinDensityConfig;
  theme: ThemeId;
  themeOverrides: Partial<Record<ThemeId, SeatColors>>;
  rowStrokeColor: string;
  rowFillColor: string;
  overlays: {
    section: LevelOverlays;
    row: LevelOverlays;
    seat: LevelOverlays;
  };
  venueFill: string;
  venueStroke: string;
  sectionStroke: string;
  mapBackground: string;
  sectionBase: string;
}
