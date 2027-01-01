import { useWindowDimensions } from "react-native";
import { useContentWidth } from "@/src/ui/layout";
export { gridColumns } from "@/src/ui/layout";

/** Phase 5: on a wide landscape screen the library filters stay beside the games instead of in a sheet. */
export const FILTERS_BESIDE_MIN_WIDTH = 960;
export function useFiltersBeside(): boolean {
  const { width, height } = useWindowDimensions();
  const content = useContentWidth();
  return width > height && content >= FILTERS_BESIDE_MIN_WIDTH;
}
