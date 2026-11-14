import { useEffect, useState } from "react";
import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/**
 * Apple layout constants (points), matching iOS safe-area geometry:
 * - Notch (iPhone X–14 non-Pro): status / safe-top = 47
 * - Dynamic Island (14 Pro+): safe-top = 59 (island bottom ~54 + ~5pt gap)
 *
 * Status-bar visibility is paint-only. Chrome always clears this unsafe top —
 * same approach as WhatsApp / Facebook. Prefer live insets; these are fallbacks
 * only when insets collapse (hidden status bar / broken PWA measurement).
 */
const NOTCH_SAFE_TOP = 47;
const DYNAMIC_ISLAND_SAFE_TOP = 59;

/** Logical portrait heights used by Dynamic Island Pro / Pro Max models. */
const DYNAMIC_ISLAND_LONG_SIDES = new Set([852, 874, 932, 956]);

function iosFallbackSafeTop(): number {
  if (typeof window === "undefined") return NOTCH_SAFE_TOP;

  const long = Math.round(Math.max(window.screen.height, window.screen.width));
  const short = Math.round(Math.min(window.screen.height, window.screen.width));

  if (DYNAMIC_ISLAND_LONG_SIDES.has(long)) return DYNAMIC_ISLAND_SAFE_TOP;

  // Catch future Pro sizes: tall phone, not classic Plus (926) / XR Max (896).
  if (long >= 852 && long !== 896 && long !== 926 && short >= 390) {
    return DYNAMIC_ISLAND_SAFE_TOP;
  }

  if (long >= 812) return NOTCH_SAFE_TOP;
  return 20; // pre-notch status bar
}

function isStandaloneWeb(): boolean {
  if (typeof window === "undefined") return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    nav.standalone === true ||
    window.matchMedia?.("(display-mode: standalone)").matches === true
  );
}

/**
 * Top inset for app chrome (headers, toolbars).
 * Live `useSafeAreaInsets` / CSS `env(safe-area-inset-top)` first;
 * device-class fallback (47 vs 59) only when those report 0.
 */
export function useChromeSafeTop(): number {
  const insets = useSafeAreaInsets();
  const [webEnvTop, setWebEnvTop] = useState(0);

  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;

    const measure = () => {
      const el = document.createElement("div");
      el.style.cssText =
        "position:fixed;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-top, 0px);";
      document.body.appendChild(el);
      const value = parseFloat(getComputedStyle(el).paddingTop) || 0;
      document.body.removeChild(el);
      setWebEnvTop(value);
    };

    measure();
    window.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("resize", measure);
    };
  }, []);

  const top = Math.max(insets.top, webEnvTop);
  if (top > 0) return top;

  if (Platform.OS === "ios") return iosFallbackSafeTop();

  if (Platform.OS === "web" && isStandaloneWeb()) {
    return iosFallbackSafeTop();
  }

  return 0;
}
