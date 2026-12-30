import { useEffect, useRef, useState, type RefObject } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { collection, query, where } from "firebase/firestore";
import PageGuard from "./PageGuard";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useDemoMode } from "../lib/demoMode";
import { useCollection } from "../lib/hooks/useCollection";
import { COLLECTIONS, type ExecutionLogDoc, type IncidentTicketDoc } from "../lib/types";
import { NAV_ITEMS } from "../nav";
import Icon from "./Icon";
import { TeraBars } from "./NavBars";
import QuickSearch from "./QuickSearch";
import { onToast, type ToastMessage } from "../lib/toast";

function getBrowserNotifPermission(): NotificationPermission | "unsupported" {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission;
}

function showBrowserNotification(title: string, body: string, tag: string) {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;
  try {
    const n = new Notification(title, {
      body,
      icon: "/icon.png",
      tag,
    });
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch {
    // Abaikan browser yang memblokir konstruktor Notification langsung
  }
}

/** Bunyi dua nada berulang dan getaran (di HP). Mengembalikan fungsi untuk menghentikannya. */
function soundAlarm(): () => void {
  let audio: AudioContext | null = null;
  try {
    audio = new AudioContext();
  } catch {
    // Browser tanpa suara: tandanya tetap terlihat.
  }
  const beat = () => {
    navigator.vibrate?.([600, 200, 600]);
    const out = audio;
    if (!out || out.state !== "running") return void out?.resume().catch(() => {});
    [880, 660].forEach((pitch, i) => {
      const at = out.currentTime + i * 0.35;
      const tone = out.createOscillator();
      const gain = out.createGain();
      tone.frequency.value = pitch;
      gain.gain.setValueAtTime(0.25, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.32);
      tone.connect(gain).connect(out.destination);
      tone.start(at);
      tone.stop(at + 0.33);
    });
  };
  beat();
  const loop = window.setInterval(beat, 1600);
  const stop = () => {
    window.clearInterval(loop);
    window.clearTimeout(limit);
    navigator.vibrate?.(0);
    void audio?.close().catch(() => {});
    audio = null;
  };
  const limit = window.setTimeout(stop, 180_000);
  return stop;
}

/** Di HP, tabel berkolom banyak ditampilkan bersusun; judul kolomnya ditempel ke tiap sel. */
function useStackedTables(root: RefObject<HTMLElement>) {
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let queued = 0;
    const label = () => {
      queued = 0;
      el.querySelectorAll<HTMLTableElement>("table.table-flat:not(.no-stack)").forEach((table) => {
        const heads = [...table.querySelectorAll("thead th")].map((h) => h.textContent?.trim() ?? "");
        if (heads.length < 5) return;
        table.dataset.stack = "";
        table.querySelectorAll<HTMLTableRowElement>("tbody tr").forEach((row) => {
          if (row.cells.length === heads.length) [...row.cells].forEach((c, i) => c.dataset.label !== heads[i] && (c.dataset.label = heads[i]!));
        });
      });
    };
    const watch = new MutationObserver(() => (queued ||= requestAnimationFrame(label)));
    watch.observe(el, { childList: true, subtree: true });
    label();
    return () => { watch.disconnect(); cancelAnimationFrame(queued); };
  }, [root]);
}

/** Diingat supaya pertanyaan notifikasi tidak muncul terus. */
const NOTIF_LATER = "tb_notif_later";

interface LiveToast {
  id: string;
  title: string;
  body: string;
  to: string;
  urgent: boolean;
}

export default function DashboardLayout() {
  const { profile, role, can, nameOfRole, logout } = useAuth();
  const { pathname } = useLocation();
  const [toast, setToast] = useState<LiveToast | null>(null);
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | "unsupported">(
    getBrowserNotifPermission,
  );
  const items = NAV_ITEMS.filter((i) => can(i.need));

  // Real-time counter untuk badge sidebar, lonceng notifikasi, toast, & Web Notification
  // Akun klien tidak boleh membaca data mentah, jadi tidak dimintakan sama sekali.
  const watching = can("monitor");
  const openIncidents = useCollection<IncidentTicketDoc>(
    () => (watching ? query(collection(db, COLLECTIONS.incidentTickets), where("resolved", "==", false)) : null),
    [watching],
  );
  const pendingAudits = useCollection<ExecutionLogDoc>(
    () => (watching ? query(collection(db, COLLECTIONS.executionLogs), where("verificationStatus", "==", "PENDING")) : null),
    [watching],
  );
  const incidentCount = can("incidents") ? openIncidents.data.length : 0;
  const pendingCount = can("reports") ? pendingAudits.data.length : 0;
  const totalNotifCount = incidentCount + pendingCount;

  // Sinkronkan judul tab browser dengan halaman aktif dan jumlah notifikasi
  useEffect(() => {
    const pageTitle = NAV_ITEMS.find((i) => i.path === pathname)?.label;
    const base = pageTitle ? `${pageTitle} — AKUSO` : "AKUSO";
    document.title = totalNotifCount > 0 ? `(${totalNotifCount}) ${base}` : base;
  }, [pathname, totalNotifCount]);

  // Deteksi insiden baru secara real-time untuk toast & browser notification
  const prevIncidentIds = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (openIncidents.loading) return;
    const currentIds = new Set(openIncidents.data.map((d) => d.id));
    if (prevIncidentIds.current !== null) {
      const newest = openIncidents.data.find((d) => !prevIncidentIds.current!.has(d.id));
      if (newest && can("incidents")) {
        const urgent = newest.priority === "SOS";
        const title = urgent ? `Darurat: ${newest.title}` : newest.title;
        const body = `${newest.location}, ${newest.pelaporNama}`;
        setToast({ id: newest.id, title, body, to: "/kejadian", urgent });
        showBrowserNotification(title, body, `incident-${newest.id}`);
      }
    }
    prevIncidentIds.current = currentIds;
  }, [openIncidents.loading, openIncidents.data]);

  // SOS berbunyi dan bergetar sampai ditanggapi, paling lama tiga menit.
  useEffect(() => (toast?.urgent ? soundAlarm() : undefined), [toast]);

  // Pemberitahuan biasa hilang sendiri setelah 15 detik; SOS menunggu ditanggapi.
  useEffect(() => {
    if (!toast || toast.urgent) return;
    const t = window.setTimeout(() => setToast(null), 15000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const [asked, setAsked] = useState(() => localStorage.getItem(NOTIF_LATER) === "1");
  const later = () => {
    localStorage.setItem(NOTIF_LATER, "1");
    setAsked(true);
  };

  const [demoMode, setDemoMode] = useDemoMode();
  const [searching, setSearching] = useState(false);
  const [notes, setNotes] = useState<(ToastMessage & { id: number })[]>([]);
  useEffect(() => onToast((m) => {
    const id = Date.now() + Math.random();
    setNotes((all) => [...all.slice(-1), { ...m, id }]);
    window.setTimeout(() => setNotes((all) => all.filter((x) => x.id !== id)), 5000);
  }), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearching(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // Halaman baru selalu dibuka dari atas.
  const mainRef = useRef<HTMLElement>(null);
  useStackedTables(mainRef);
  useEffect(() => {
    if (mainRef.current) mainRef.current.scrollTop = 0;
  }, [pathname]);
  const badges: Record<string, number> = demoMode
    ? { "/kejadian": 2, "/laporan-tugas": 3 }
    : { "/kejadian": incidentCount, "/laporan-tugas": pendingCount };

  return (
    <div className={`print-unclip relative flex h-[100dvh] flex-col overflow-hidden bg-canvas md:grid md:grid-cols-[auto_minmax(0,1fr)] md:grid-rows-[auto_minmax(0,1fr)]`}>
      <a href="#main-content" className="skip-link no-print">Lewati ke isi utama</a>
      <TeraBars items={items} badges={badges} name={profile?.nama ?? ""} role={role ? nameOfRole(role) : ""} photo={profile?.photoRef} onSearch={() => setSearching(true)} onLogout={logout} />

      {/* Tata letak halaman mengikuti lebar ruang isi (@container), bukan lebar layar. */}
      <main ref={mainRef} id="main-content" tabIndex={-1} className="print-unclip relative min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden p-4 focus:outline-none md:p-6 xl:px-8">
        <div className="mx-auto w-full max-w-[1680px] @container print:max-w-none">
          {demoMode && (
            <div
              role="status"
              className="no-print mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#F5DDA7] bg-[#FFF8E6] px-4 py-2 text-[13px] text-[#7A4E04]"
            >
              <span className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-warning px-2 py-0.5 text-[13px] font-semibold text-shell">
                  Mode Demo
                </span>
                <span>Yang tampil adalah data contoh, bukan data sebenarnya.</span>
              </span>
              <button
                type="button"
                onClick={() => setDemoMode(false)}
                className="cursor-pointer min-h-[40px] rounded bg-shell px-4 text-sm font-semibold text-white hover:bg-primary"
              >
                Matikan
              </button>
            </div>
          )}
          {notifPerm === "default" && !asked && (
            <div className="panel no-print mb-4 flex flex-wrap items-center justify-between gap-x-4 rounded-md bg-surface py-1 pl-4 pr-1 text-sm">
              <span className="py-2">Beri tahu di perangkat ini saat ada kejadian?</span>
              <span className="ml-auto flex font-semibold text-primary">
                <button type="button" onClick={later} className="min-h-[44px] cursor-pointer rounded px-3 text-muted hover:bg-surface-2">Nanti</button>
                <button type="button" onClick={async () => setNotifPerm(await Notification.requestPermission())} className="min-h-[44px] cursor-pointer rounded px-3 hover:bg-surface-2">Izinkan</button>
              </span>
            </div>
          )}
          <PageGuard key={pathname}>
            <Outlet />
          </PageGuard>
        </div>
      </main>

      {searching && <QuickSearch items={items} onClose={() => setSearching(false)} />}
      <div aria-live="polite" className="no-print pointer-events-none fixed inset-x-4 bottom-20 z-50 flex flex-col items-center gap-2 md:bottom-6">
        {notes.map((n) => (
          <div key={n.id} className={`toast-in flex max-w-md items-center gap-2 rounded px-4 py-3 text-sm font-semibold text-white shadow-lg ${n.tone === "danger" ? "bg-danger" : "bg-shell"}`}>
            <Icon name={n.tone === "danger" ? "error" : "check"} size={18} />{n.text}
          </div>
        ))}
      </div>

      {toast && (
        <div
          role={toast.urgent ? "alert" : "status"}
          aria-live={toast.urgent ? "assertive" : "polite"}
          className={`no-print fixed bottom-20 right-4 z-50 flex w-[min(360px,calc(100vw-32px))] items-start gap-2 rounded-md border p-1 md:bottom-4 ${
            toast.urgent ? "border-danger bg-danger text-white" : "border-shell bg-shell text-white"
          }`}
        >
          <Link to={toast.to} onClick={() => setToast(null)} className="min-w-0 flex-1 rounded p-3 focus-visible:outline-white">
            <div className="font-semibold">{toast.title}</div>
            <div className="mt-1 text-sm opacity-90">{toast.body}</div>
          </Link>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Tutup pemberitahuan"
            className="grid min-h-[44px] min-w-[44px] shrink-0 cursor-pointer place-items-center rounded hover:bg-white/15 focus-visible:outline-white"
          >
            <Icon name="close" size={18} />
          </button>
        </div>
      )}
    </div>
  );
}
