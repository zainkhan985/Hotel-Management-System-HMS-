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
        sand: "#F4EFE6",
        ivory: "#FBF8F3",
        sea: "#1F4E5F",
        "sea-text": "#E8F1F0",
        coral: "#E07A5F",
        seafoam: "#8FBFB0",
        "status-available": "#5FA392",
        "status-occupied": "#E07A5F",
        "status-cleaning": "#E9B949",
        ink: "#22313A",
        muted: "#6F7C82",
        background: "var(--sand)",
        foreground: "var(--text)",
      },
      fontFamily: {
        sans: ["var(--font-jakarta)", "Plus Jakarta Sans", "sans-serif"],
        serif: ["var(--font-fraunces)", "Fraunces", "Georgia", "serif"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      borderRadius: {
        card: "14px",
        nav: "10px",
      },
      boxShadow: {
        coastal: "0 2px 4px rgba(31, 78, 95, 0.05), 0 12px 32px rgba(31, 78, 95, 0.08)",
      },
    },
  },
  plugins: [],
};
