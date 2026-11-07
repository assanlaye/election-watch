import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: "#162B5A",
          deep: "#0A1E8A",
          ink: "#0f1729",
        },
        gold: "#F5C518",
        green: {
          utg: "#2E9E3E",
        },
        ground: "#f4f6f9",
        mist: "#e6e9f0",
        line: "#d9dee8",
        mute: "#6b7285",
      },
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        phone: "0 28px 80px rgba(15, 23, 41, 0.35)",
        bento:
          "0 1px 2px rgba(15, 23, 41, 0.04), 0 8px 24px rgba(15, 23, 41, 0.06)",
        "bento-lg":
          "0 2px 4px rgba(15, 23, 41, 0.04), 0 16px 40px rgba(15, 23, 41, 0.08)",
        soft: "0 4px 20px rgba(0, 0, 0, 0.05)",
      },
      keyframes: {
        "rise-in": {
          "0%": { opacity: "0", transform: "translateY(18px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        "phone-float": {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-10px)" },
        },
      },
      animation: {
        "rise-in": "rise-in 0.8s ease-out both",
        "fade-in": "fade-in 0.7s ease-out both",
        "phone-float": "phone-float 6s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
