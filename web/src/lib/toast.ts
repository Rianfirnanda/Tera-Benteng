/** Pemberitahuan singkat di pojok layar, bisa dipanggil dari mana saja. */
export interface ToastMessage {
  text: string;
  tone: "success" | "danger";
}
const listeners = new Set<(m: ToastMessage) => void>();

export const notify = (text: string, tone: ToastMessage["tone"] = "success") => listeners.forEach((fn) => fn({ text, tone }));
export function onToast(fn: (m: ToastMessage) => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}
