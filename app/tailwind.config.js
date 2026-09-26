/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  darkMode: "class",
  theme: {
    extend: {
      fontFamily: {
        sans: ["PlusJakartaSans_400Regular"],
        medium: ["PlusJakartaSans_500Medium"],
        semibold: ["PlusJakartaSans_600SemiBold"],
        bold: ["PlusJakartaSans_700Bold"],
        extrabold: ["PlusJakartaSans_800ExtraBold"],
      },
      colors: {
        border: {
          DEFAULT: "#d9dee8",
          dark: "#2f3548",
        },
        background: {
          DEFAULT: "#f4f6f9",
          dark: "#0a0c14",
        },
        foreground: {
          DEFAULT: "#0f1729",
          dark: "#f0f4fa",
        },
        card: {
          DEFAULT: "#ffffff",
          dark: "#10131c",
          foreground: "#0f1729",
          "foreground-dark": "#f0f4fa",
        },
        muted: {
          DEFAULT: "#e6e9f0",
          dark: "#1c2130",
          foreground: "#6b7285",
          "foreground-dark": "#a8b0c0",
        },
        primary: {
          DEFAULT: "#162B5A",
          foreground: "#fff8e6",
          dark: "#5b8cff",
        },
        secondary: {
          DEFAULT: "#F5C518",
          foreground: "#162B5A",
        },
        election: {
          navy: "#162B5A",
          "navy-light": "#35507a",
          gold: "#F5C518",
          success: "#2E9E3E",
          info: "#3B8FE8",
          brand: "#0A1E8A",
          green: "#2E9E3E",
        },
      },
      borderRadius: {
        xl: 12,
      },
    },
  },
  plugins: [],
};
