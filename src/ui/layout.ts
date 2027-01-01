import { useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// Phase 5: responsive rules shared by the tab bar and the grids. No fixed layout per device: what fits the width.

/** Landscape with room to spare: the five places move from the bottom to a rail on the left. */
export const SIDE_RAIL_MIN_WIDTH = 700;
export const RAIL_WIDTH = 88;
export const sideRail = (width: number, height: number) => width > height && width >= SIDE_RAIL_MIN_WIDTH;

export function useSideRail(): boolean {
  const { width, height } = useWindowDimensions();
  return sideRail(width, height);
}

/** The width the screens get: the window less the rail and its safe inset, when the rail is there. */
export function useContentWidth(): number {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return sideRail(width, height) ? width - RAIL_WIDTH - insets.left : width;
}

/** Cards of at least `min` points (larger text, larger cards), as many as fit with `gap` between them; at least one. */
export const GRID_CARD_MIN = 150;
export function gridColumns(available: number, fontScale = 1, min = GRID_CARD_MIN, gap = 12): number {
  const card = min * Math.max(1, Math.min(fontScale, 2));
  return Math.max(1, Math.floor((available + gap) / (card + gap)));
}
