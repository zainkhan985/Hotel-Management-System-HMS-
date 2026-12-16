/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        sand: "#EEECE6",
        ivory: "#F7F4EE",
        sea: "#202322",
        "sea-text": "#EEECE6",
        coral: "#14213D",
        seafoam: "#C9C5BC",
        "status-available": "#3F5E4D",
        "status-occupied": "#8C3B2B",
        "status-cleaning": "#9A6B2F",
        ink: "#202322",
        muted: "#5C574F",
        background: "var(--sand)",
        foreground: "var(--text)",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "Manrope", "system-ui", "sans-serif"],
        serif: ["var(--font-serif)", "Libre Baskerville", "Georgia", "serif"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      borderRadius: {
        card: "4px",
        nav: "4px",
      },
      boxShadow: {
        coastal: "0 1px 2px rgba(32, 35, 34, 0.04), 0 6px 18px rgba(32, 35, 34, 0.06)",
      },
    },
  },
  plugins: [],
};
