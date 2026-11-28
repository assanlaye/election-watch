export const BrandColors = {
  electionNavy: "#162B5A",
  brandNavy: "#0A1E8A",
  utgGreen: "#2E9E3E",
  gold: "#F5C518",
  info: "#3B8FE8",
  alliance: "#d50000",
  coalition: "#1565c0",
  heart: "#4154D8",
} as const;

/**
 * Light / dark palettes.
 *
 * Dark mode is not a 1:1 invert of light. Surfaces use stepped elevation
 * (background → card → elevated → muted inset) so adjacent layers stay
 * distinct. Accents are slightly desaturated for contrast on dark bases.
 */
export const themeColors = {
  light: {
    background: "#f4f6f9",
    foreground: "#0f1729",
    card: "#ffffff",
    cardForeground: "#0f1729",
    /** Raised face above card (sheets, select pills, nested panels). */
    elevated: "#ffffff",
    muted: "#e6e9f0",
    mutedForeground: "#6b7285",
    border: "#d9dee8",
    primary: "#162B5A",
    primaryForeground: "#fff8e6",
    secondary: "#F5C518",
  },
  dark: {
    // True black canvas. Cards step up in neutral gray, not navy.
    background: "#000000",
    foreground: "#ffffff",
    card: "#141414",
    cardForeground: "#ffffff",
    /** Raised face above card (sheets, select pills, nested panels). */
    elevated: "#1c1c1c",
    muted: "#101010",
    mutedForeground: "#a3a3a3",
    border: "#2c2c2c",
    // Desaturated brand blue — readable icons/links on dark
    primary: "#6b9aff",
    primaryForeground: "#ffffff",
    // Slightly softened gold for dark surfaces
    secondary: "#e0bc2e",
  },
} as const;

export type ThemeMode = keyof typeof themeColors;
