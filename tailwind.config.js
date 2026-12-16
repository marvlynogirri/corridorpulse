// Tailwind reads its colours, fonts, radii and shadows from the CSS variables in app/globals.css,
// so changing a token there restyles the whole app in both themes.
module.exports = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "var(--bg)", surface: "var(--surface)", "surface-2": "var(--surface-2)",
        fg: "var(--fg)", muted: "var(--muted)", primary: "var(--primary)", "on-primary": "var(--on-primary)",
        accent: "var(--accent)", border: "var(--border)", "border-strong": "var(--border-strong)", danger: "var(--danger)",
        "hero-fg": "var(--hero-fg)", "hero-muted": "var(--hero-muted)",
      },
      fontFamily: {
        heading: ["var(--font-heading)", "system-ui", "sans-serif"],
        sans: ["var(--font-body)", "system-ui", "sans-serif"],
      },
      borderRadius: { card: "var(--radius-card)", ctl: "var(--radius-ctl)" },
      boxShadow: { card: "var(--shadow-1)", sheet: "var(--shadow-2)" },
    },
  },
  plugins: [],
};
