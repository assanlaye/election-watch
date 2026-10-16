import { useWindowDimensions } from "react-native";

/** Width at which we treat the device as tablet / large. */
export const TABLET_MIN = 700;

/** Max content column width on tablet. */
export const CONTENT_MAX = 720;

/** Max floating tab bar width on tablet. */
export const NAV_MAX = 520;

export function useIsTablet() {
  const { width } = useWindowDimensions();
  return width >= TABLET_MIN;
}

export function useContentMaxWidth() {
  const { width } = useWindowDimensions();
  return Math.min(width, CONTENT_MAX);
}
