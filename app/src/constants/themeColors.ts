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

export const themeColors = {
  light: {
    background: "#f4f6f9",
    foreground: "#0f1729",
    card: "#ffffff",
    cardForeground: "#0f1729",
    muted: "#e6e9f0",
    mutedForeground: "#6b7285",
    border: "#d9dee8",
    primary: "#162B5A",
    primaryForeground: "#fff8e6",
    secondary: "#F5C518",
  },
  dark: {
    background: "#0a0c14",
    foreground: "#f0f4fa",
    card: "#10131c",
    cardForeground: "#f0f4fa",
    muted: "#1c2130",
    mutedForeground: "#a8b0c0",
    border: "#2f3548",
    primary: "#5b8cff",
    primaryForeground: "#ffffff",
    secondary: "#F5C518",
  },
} as const;

export type ThemeMode = keyof typeof themeColors;
