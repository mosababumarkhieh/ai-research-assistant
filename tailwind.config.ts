import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#19212E",
        "ink-soft": "#465060",
        paper: "#FBFBF9",
        sheet: "#FFFFFF",
        rule: "#E4E4DD",
        cite: "#2557C7",
        "cite-soft": "#EBF0FC",
        mark: "#FFF3C4",
        good: "#1B7F4D",
        bad: "#B3261E",
      },
      fontFamily: {
        display: ["Spectral", "Georgia", "serif"],
        body: ["Inter", "system-ui", "sans-serif"],
        mono: ["'JetBrains Mono'", "ui-monospace", "monospace"],
      },
      boxShadow: {
        sheet: "0 1px 2px rgba(25,33,46,0.06), 0 4px 16px rgba(25,33,46,0.05)",
      },
    },
  },
  plugins: [],
};
export default config;
