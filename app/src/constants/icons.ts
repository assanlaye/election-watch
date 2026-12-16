/**
 * Central iconography for the student app.
 *
 * Lucide uses a 24×24 viewBox. strokeWidth 1.25 is the lightweight outline
 * weight (not the library default of 2). absoluteStrokeWidth keeps that
 * optical weight stable when icons render smaller than 24px.
 */
export const ICON_STROKE = 1.25;

/** Slightly firmer line for selected / active glyphs only. */
export const ICON_STROKE_ACTIVE = 1.5;

/** Shared Lucide props — prefer spreading these on every icon. */
export const lucideIconDefaults = {
  strokeWidth: ICON_STROKE,
  absoluteStrokeWidth: true as const,
};

export function lucideIconProps(active = false) {
  return {
    strokeWidth: active ? ICON_STROKE_ACTIVE : ICON_STROKE,
    absoluteStrokeWidth: true as const,
  };
}
