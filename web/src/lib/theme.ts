import { useSyncExternalStore } from "react";

export type Theme = "modern" | "klasik";

const KEY = "tb_theme";
const listeners = new Set<() => void>();

const current = (): Theme => (document.documentElement.dataset.theme === "klasik" ? "klasik" : "modern");

function setTheme(theme: Theme) {
  if (theme === "klasik") document.documentElement.dataset.theme = theme;
  else delete document.documentElement.dataset.theme;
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
