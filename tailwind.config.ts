import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        void: "#09090B",
        elevated: "#121216",
        surface: "#1A1A20",
        surface2: "#24242C",
        line: "#26262E",

        purple: {
          950: "#140D26",
          900: "#1E1438",
          800: "#2C1D52",
          700: "#3E2975",
          600: "#6A3BFF",
          core: "#7C4DFF",
          500: "#7C4DFF",
          bright: "#6A3BFF",
          400: "#9E7BFF",
          300: "#B79CFF",
          glow: "#DDD1FF",
        },

        ink: "#F4F4F6",
        haze: "#A8A8B3",
        muted: "#9E9EA9",
      },
      fontFamily: {
        display: ["'Clash Display'", "sans-serif"],
        body: ["'IBM Plex Sans'", "sans-serif"],
      },
      borderRadius: {
        card: "10px",
        control: "8px",
        pill: "999px",
      },
      keyframes: {
        moonRise: {
          "0%": { transform: "translateY(38vh) scale(0.86)", opacity: "0" },
          "35%": { opacity: "1" },
          "100%": { transform: "translateY(0) scale(1)", opacity: "1" },
        },
        moonGlowPulse: {
          "0%": { opacity: "0", transform: "scale(0.8)" },
          "60%": { opacity: "0.8" },
          "100%": { opacity: "0.55", transform: "scale(1)" },
        },
        brandReveal: {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        moonRise: "moonRise 1.4s cubic-bezier(0.16,1,0.3,1) forwards",
        moonGlowPulse: "moonGlowPulse 1.6s ease-out forwards",
        brandReveal: "brandReveal 0.6s cubic-bezier(0.16,1,0.3,1) 0.5s forwards",
      },
    },
  },
  plugins: [],
} satisfies Config;
