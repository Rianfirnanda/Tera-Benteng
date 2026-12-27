/** Nilainya diatur per tema di src/index.css. */
const color = (name) => `rgb(var(--${name}) / <alpha-value>)`;

import containerQueries from "@tailwindcss/container-queries";

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font)", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
        head: ["var(--font-head)", "system-ui", "sans-serif"],
      },
      colors: {
        canvas: color("canvas"),
        surface: { DEFAULT: color("surface"), 2: color("surface-2"), high: color("surface-high"), highest: color("surface-highest") },
        ink: color("ink"),
        muted: color("muted"),
        outline: { DEFAULT: color("outline"), variant: color("outline-variant") },
        primary: { DEFAULT: color("primary"), container: color("primary-container"), onContainer: color("primary-on") },
        secondary: { DEFAULT: color("secondary"), container: color("secondary-container"), onContainer: color("secondary-on") },
        success: { DEFAULT: color("success"), container: color("success-container"), text: color("success-text") },
        warning: { DEFAULT: color("warning"), container: color("warning-container"), text: color("warning-text") },
        danger: { DEFAULT: color("danger"), container: color("danger-container"), text: color("danger-text") },
        sos: color("sos"),
        shell: { DEFAULT: color("shell"), muted: color("shell-muted") },
        launcher: color("launcher"),
        bps: { DEFAULT: "#0D3B7A", dark: "#092B5A" },
      },
      borderRadius: {
        sm: "4px",
        DEFAULT: "var(--radius)",
        md: "var(--radius-md)",
        lg: "var(--radius-lg)",
        xl: "24px",
      },
      letterSpacing: { display: "-0.3px", headline: "-0.2px", title: "-0.1px" },
      keyframes: {
        sosPulse: { "0%,100%": { opacity: "1" }, "50%": { opacity: "0.55" } },
      },
      animation: { sos: "sosPulse 1.2s ease-in-out infinite" },
    },
  },
  plugins: [containerQueries],
};
