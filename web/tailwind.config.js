/**
 * Warna, sudut, dan huruf sama dengan aplikasi Android (ui/theme).
 * @type {import('tailwindcss').Config}
 */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '"Inter"',
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
      },
      colors: {
        canvas: "#F2F2F7", // background
        surface: { DEFAULT: "#FFFFFF", 2: "#F2F2F7", high: "#E5E5EA", highest: "#D8D8DD" },
        ink: "#1C1C1E", // onSurface / onBackground
        muted: "#636366", // onSurfaceVariant
        outline: { DEFAULT: "#D8D8DD", variant: "#E5E5EA" },
        primary: { DEFAULT: "#0066DB", container: "#E1EEFF", onContainer: "#003E85" },
        secondary: { DEFAULT: "#2B7A8C", container: "#E0F0F3", onContainer: "#11404B" },
        success: { DEFAULT: "#248A3D", container: "#E2F6E7", text: "#1B6E30" },
        warning: { DEFAULT: "#C93400", container: "#FFF1DC", text: "#8F4700" },
        danger: { DEFAULT: "#D70015", container: "#FFE5E7", text: "#B8000F" },
        sos: "#D70015",
        launcher: "#0055B8", // ic_launcher_background
        bps: { DEFAULT: "#0D3B7A", dark: "#092B5A", light: "#1E4B8F" },
      },
      borderRadius: {
        sm: "4px", // extraSmall
        DEFAULT: "12px", // small: tombol & input
        md: "16px", // medium: kartu
        lg: "20px", // large: dialog / sheet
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
