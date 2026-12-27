import { useSyncExternalStore } from "react";

export type Theme = "tera" | "bps" | "klasik";

const KEY = "tb_theme";
const BAR_COLOR: Record<Theme, string> = { tera: "#0E2F29", bps: "#0B2A4F", klasik: "#0D3B7A" };
const listeners = new Set<() => void>();

const current = (): Theme => {
  const saved = document.documentElement.dataset.theme;
  return saved === "bps" || saved === "klasik" ? saved : "tera";
};

function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector<HTMLMetaElement>("meta[name=theme-color]")?.setAttribute("content", BAR_COLOR[theme]);
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // Mode privat: tema tetap berganti, hanya tidak diingat.
  }
  listeners.forEach((fn) => fn());
}

/** Pilihan tampilan, disimpan per browser. */
export function useTheme(): [Theme, (t: Theme) => void] {
  const theme = useSyncExternalStore((fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, current);
  return [theme, setTheme];
}
