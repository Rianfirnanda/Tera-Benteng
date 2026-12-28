import { useSyncExternalStore } from "react";

const KEY = "tb_demo_mode";
const listeners = new Set<() => void>();

let currentVal = (() => {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
})();

export function getDemoMode(): boolean {
  return currentVal;
}

export function setDemoMode(next: boolean) {
  currentVal = next;
  try {
    localStorage.setItem(KEY, next ? "1" : "0");
  } catch {
    // Mode privat: state tetap aktif selama sesi berjalan.
  }
  listeners.forEach((fn) => fn());
}

/** Toggle Mode Demo / Data Simulasi (100% client-side, tidak menulis ke Firestore). */
export function useDemoMode(): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => currentVal,
  );
  return [on, setDemoMode];
}
