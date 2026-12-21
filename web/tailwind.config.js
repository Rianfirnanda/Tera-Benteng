/**
 * Palet & token diambil persis dari Android: app/.../ui/theme/Color.kt (LightColors, LightStatusColors),
 * Theme.kt (AppShapes: 8dp tombol/input, 12dp kartu, 16dp dialog) dan Type.kt (Plus Jakarta Sans).
 * @type {import('tailwindcss').Config}
 */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '"Plus Jakarta Sans"',
          '"Plus Jakarta Sans Fallback"',
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
      },
      colors: {
        canvas: "#F6F8FB", // background
        surface: { DEFAULT: "#FFFFFF", 2: "#EEF2F7", high: "#E7ECF2", highest: "#DDE3EC" },
        ink: "#0F1B2D", // onSurface / onBackground
        muted: "#55627A", // onSurfaceVariant
        outline: { DEFAULT: "#DDE3EC", variant: "#E7ECF2" },
        primary: { DEFAULT: "#1E4B8F", container: "#E3ECF8", onContainer: "#0F2B56" },
        secondary: { DEFAULT: "#2B7A8C", container: "#E0F0F3", onContainer: "#11404B" },
        success: { DEFAULT: "#2E7D5B", container: "#E3F3EB", text: "#1E6B4A" },
        warning: { DEFAULT: "#B7791F", container: "#FBF1DC", text: "#8A5A12" },
        danger: { DEFAULT: "#C2413B", container: "#FBE7E5", text: "#A32F2A" },
        sos: "#C2413B",
        launcher: "#1A4178", // ic_launcher_background
        bps: { DEFAULT: "#0D3B7A", dark: "#092B5A", light: "#1E4B8F" },
      },
      borderRadius: {
        sm: "4px", // extraSmall
        DEFAULT: "8px", // small: tombol & input
        md: "12px", // medium: kartu
        lg: "16px", // large: dialog / sheet
        xl: "24px", // extraLarge
      },
      letterSpacing: { display: "-0.3px", headline: "-0.2px", title: "-0.1px" },
      keyframes: {
        sosPulse: { "0%,100%": { opacity: "1" }, "50%": { opacity: "0.55" } },
      },
      animation: { sos: "sosPulse 1.2s ease-in-out infinite" },
    },
  },
  plugins: [],
};
