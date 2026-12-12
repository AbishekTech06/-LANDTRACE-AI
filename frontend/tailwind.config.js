/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  corePlugins: {
    preflight: false,
  },
  theme: {
    extend: {
      colors: {
        obsidian: {
          void: "#05080c",
          canvas: "#080d14",
          surface: "#0e151f",
          elevated: "#141e2c",
        },
        forest: {
          950: "#04150f",
          900: "#082319",
          800: "#0e3828",
          700: "#14533a",
        },
        gold: {
          300: "#fcd34d",
          400: "#e5b84b",
          500: "#c9972c",
        },
        ivory: {
          50: "#faf8f2",
          100: "#f2ede0",
          200: "#dfd7c4",
          muted: "#b8b09c",
        },
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', "Inter", "system-ui", "sans-serif"],
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};
