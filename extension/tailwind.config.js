/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./entrypoints/**/*.{html,ts,tsx}",
    "./src/**/*.{html,ts,tsx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        kaybase: {
          DEFAULT: "#3730AA",
          light: "#4338CA",
          dark: "#2A2482",
          surface: "#1E1A54",
        },
        kayprimary: {
          DEFAULT: "#FF653F",
          hover: "#E8542F",
          light: "#FF8263",
          surface: "rgba(255, 101, 63, 0.12)",
        },
        kaysecondary: {
          DEFAULT: "#FFC85C",
          hover: "#EBB447",
          light: "#FFD680",
          surface: "rgba(255, 200, 92, 0.15)",
        },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "#FF653F",
          foreground: "#FFFFFF",
        },
        secondary: {
          DEFAULT: "#FFC85C",
          foreground: "#1E1A54",
        },
        destructive: {
          DEFAULT: "#EF4444",
          foreground: "#FFFFFF",
        },
        muted: {
          DEFAULT: "#26216A",
          foreground: "#A5B4FC",
        },
        card: {
          DEFAULT: "#221D5E",
          foreground: "#FFFFFF",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
    },
  },
  plugins: [],
};
