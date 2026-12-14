import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        void: "#0B0716",
        elevated: "#140E24",
        surface: "#1D1533",
        surface2: "#261C42",
        line: "#342654",

        purple: {
          950: "#150A2E",
          900: "#1F1040",
          800: "#2C1758",
          700: "#3D1F82",
          600: "#6A35FF",
          core: "#7C4DFF",
          500: "#7C4DFF",
          bright: "#6A35FF",
          400: "#A585FF",
          300: "#C4ADFF",
          glow: "#E4D6FF",
        },

        ink: "#F7F5FF",
        haze: "#C8BDE8",
        muted: "#A699C9",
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
      backgroundImage: {
        "glow-purple": "radial-gradient(circle, rgba(124,77,255,0.38) 0%, rgba(124,77,255,0) 70%)",
        "glow-soft": "radial-gradient(circle, rgba(177,140,255,0.22) 0%, rgba(177,140,255,0) 70%)",
        "moon-surface": "radial-gradient(circle at 35% 30%, #FFFFFF 0%, #E4D6FF 55%, #B18CFF 100%)",
      },
      boxShadow: {
        glow: "0 0 70px -12px rgba(124,77,255,0.5)",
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
