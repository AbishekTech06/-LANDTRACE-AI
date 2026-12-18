/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  corePlugins: {
    preflight: false,
  },
  theme: {
    extend: {
      colors: {
        midnight: {
          950: "#060b14",
          900: "#0b1220",
          850: "#0f172a",
          800: "#172338",
          700: "#24324b",
        },
        sage: {
          50: "#f4f8f5",
          100: "#e6efe9",
          200: "#cce0d3",
          600: "#4b6b58",
        },
        forest: {
          deep: "#071D16",
          rich: "#0B2B20",
          ink: "#F8FAF5",
          muted: "#A7B8AC",
          gold: "#D4AF37",
          champagne: "#F5D77A",
        },
        surveygold: {
          50: "#fefce8",
          100: "#fef3c7",
          200: "#fde68a",
          400: "#d97706",
          600: "#b45309",
          700: "#92400e",
        },
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', "Inter", '"Noto Sans Tamil"', "system-ui", "sans-serif"],
        sans: ["Inter", '"Noto Sans Tamil"', "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "monospace"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(15, 23, 42, 0.04), 0 1px 3px rgba(15, 23, 42, 0.05)",
        elevated: "0 10px 30px -10px rgba(11, 18, 32, 0.14), 0 4px 10px -4px rgba(11, 18, 32, 0.06)",
      },
    },
  },
  plugins: [],
};
