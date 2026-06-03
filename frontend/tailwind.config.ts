import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: "#0B0D12",
        panel: "#12151C",
        border: "#1E2330",
        text: "#E7EAF0",
        muted: "#8A92A6",
        primary: "#5AB58A",
        warn: "#E8A33A",
        danger: "#E25C5C",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
