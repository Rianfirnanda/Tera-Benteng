import { Component, lazy, type ComponentType, type ReactNode } from "react";

const RELOADED = "akuso_reloaded_at";

/** Setelah web diperbarui, tab yang masih terbuka mencari berkas lama. Dimuat ulang sekali, tidak berulang-ulang. */
export function lazyPage(load: () => Promise<{ default: ComponentType }>) {
  return lazy(() =>
    load().catch((e: unknown) => {
      const last = Number(sessionStorage.getItem(RELOADED) ?? 0);
      if (!navigator.onLine || Date.now() - last < 60_000) throw e;
      sessionStorage.setItem(RELOADED, String(Date.now()));
      window.location.reload();
      return new Promise<{ default: ComponentType }>(() => {});
    }),
  );
}

/** Halaman yang gagal tampil diganti pesan; menu dan halaman lain tetap bisa dipakai. */
export default class PageGuard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="grid justify-items-center gap-4 px-4 py-20 text-center">
        <p className="font-head text-lg font-semibold text-shell">Halaman ini gagal dibuka</p>
        <button type="button" className="btn-primary !w-auto px-6" onClick={() => window.location.reload()}>Muat ulang</button>
      </div>
    );
  }
}
