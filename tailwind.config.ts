import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Teal sidebar ramp
        teal: {
          50:  "#F0FAFA",
          100: "#D0EEEF",
          200: "#A1DCDF",
          300: "#66C4CA",
          400: "#2FA8B2",
          500: "#0F8C98",
          600: "#0D7A85",
          700: "#0B6670",
          800: "#0B3B3F",
          900: "#072D30",
          950: "#041C1E",
        },
        // Page background
        "page-bg": "#EEF6F8",
        // Risk colors
        risk: {
          normal:       "#16A34A",
          "normal-bg":  "#DCFCE7",
          refer:        "#D97706",
          "refer-bg":   "#FEF9C3",
          urgent:       "#DC2626",
          "urgent-bg":  "#FEE2E2",
        },
        // KPI pastel cards
        kpi: {
          blue:       "#EFF6FF",
          "blue-icon": "#3B82F6",
          sky:        "#F0F9FF",
          "sky-icon":  "#0EA5E9",
          red:        "#FFF1F2",
          "red-icon":  "#F43F5E",
          mint:       "#F0FDF4",
          "mint-icon": "#22C55E",
        },
      },
      fontFamily: {
        sans:       ["var(--font-inter)", "system-ui", "sans-serif"],
        devanagari: ["var(--font-noto-devanagari)", "Noto Sans Devanagari", "system-ui", "sans-serif"],
        kannada:    ["var(--font-noto-kannada)",    "Noto Sans Kannada",    "system-ui", "sans-serif"],
        tamil:      ["var(--font-noto-tamil)",      "Noto Sans Tamil",      "system-ui", "sans-serif"],
      },
      borderRadius: {
        "2xl": "1rem",
        "3xl": "1.5rem",
      },
      backgroundImage: {
        "sidebar-gradient": "linear-gradient(180deg, #0B3B3F 0%, #0F766E 100%)",
      },
      boxShadow: {
        card: "0 1px 4px 0 rgba(0,0,0,0.06), 0 0 0 1px rgba(0,0,0,0.04)",
      },
    },
  },
  plugins: [],
  safelist: [
    // KPI card backgrounds
    "bg-kpi-blue", "bg-kpi-sky", "bg-kpi-red", "bg-kpi-mint",
    "bg-blue-100", "bg-sky-100", "bg-rose-100", "bg-green-100",
    "text-kpi-blue-icon", "text-kpi-sky-icon", "text-kpi-red-icon", "text-kpi-mint-icon",
    // Risk backgrounds
    "bg-risk-normal-bg", "bg-risk-refer-bg", "bg-risk-urgent-bg",
    "text-risk-normal", "text-risk-refer", "text-risk-urgent",
    "border-green-200", "border-yellow-200", "border-red-200",
    // Teal shades
    { pattern: /^(bg|text|border)-teal-(50|100|200|300|400|500|600|700|800|900|950)$/ },
  ],
};

export default config;
