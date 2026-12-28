import { useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { collection, query, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useTheme } from "../lib/theme";
import { useDemoMode } from "../lib/demoMode";
import { useCollection } from "../lib/hooks/useCollection";
import { COLLECTIONS, type ExecutionLogDoc, type IncidentTicketDoc } from "../lib/types";
import { NAV_ITEMS } from "../nav";
import Icon from "./Icon";
import { TeraBars } from "./NavBars";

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

/** Semua tema (Tera / BPS / Klasik) menggunakan kerangka Header + Sidebar 9 menu Brand Guideline. */
const FRAME = {
  tera: { Bars: TeraBars, className: "md:grid md:grid-cols-[auto_minmax(0,1fr)] md:grid-rows-[auto_minmax(0,1fr)]" },
  bps: { Bars: TeraBars, className: "md:grid md:grid-cols-[auto_minmax(0,1fr)] md:grid-rows-[auto_minmax(0,1fr)]" },
  klasik: { Bars: TeraBars, className: "md:grid md:grid-cols-[auto_minmax(0,1fr)] md:grid-rows-[auto_minmax(0,1fr)]" },
};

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
  const { profile, role, logout } = useAuth();
  const { pathname } = useLocation();
  const [toast, setToast] = useState<LiveToast | null>(null);
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | "unsupported">(
    getBrowserNotifPermission,
  );
  const items = NAV_ITEMS.filter((i) => role && i.roles.includes(role));

  // Real-time counter untuk badge sidebar, lonceng notifikasi, toast, & Web Notification
  const openIncidents = useCollection<IncidentTicketDoc>(
    () => query(collection(db, COLLECTIONS.incidentTickets), where("resolved", "==", false)),
    [],
  );
  const pendingAudits = useCollection<ExecutionLogDoc>(
    () => query(collection(db, COLLECTIONS.executionLogs), where("verificationStatus", "==", "PENDING")),
    [],
  );
  const incidentCount = openIncidents.data.length;
  const pendingCount = pendingAudits.data.length;
  const totalNotifCount = incidentCount + pendingCount;

  // Sinkronkan judul tab browser dengan halaman aktif dan jumlah notifikasi
  useEffect(() => {
    const pageTitle = NAV_ITEMS.find((i) => i.path === pathname)?.label;
    const base = pageTitle ? `${pageTitle} — Tera Benteng` : "Tera Benteng";
    document.title = totalNotifCount > 0 ? `(${totalNotifCount}) ${base}` : base;
  }, [pathname, totalNotifCount]);

  // Deteksi insiden baru secara real-time untuk toast & browser notification
  const prevIncidentIds = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (openIncidents.loading) return;
    const currentIds = new Set(openIncidents.data.map((d) => d.id));
    if (prevIncidentIds.current !== null) {
      const newest = openIncidents.data.find((d) => !prevIncidentIds.current!.has(d.id));
      if (newest) {
        const urgent = newest.priority === "SOS";
        const title = urgent ? `Darurat: ${newest.title}` : newest.title;
        const body = `${newest.location}, ${newest.pelaporNama}`;
        setToast({ id: newest.id, title, body, to: "/kejadian", urgent });
        showBrowserNotification(title, body, `incident-${newest.id}`);
      }
    }
    prevIncidentIds.current = currentIds;
  }, [openIncidents.loading, openIncidents.data]);

  // Auto-hide toast setelah 15 detik
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 15000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const [asked, setAsked] = useState(() => localStorage.getItem(NOTIF_LATER) === "1");
  const later = () => {
    localStorage.setItem(NOTIF_LATER, "1");
    setAsked(true);
  };

  const [theme] = useTheme();
  const [demoMode, setDemoMode] = useDemoMode();
  const { Bars, className } = FRAME[theme];
  const badges: Record<string, number> = demoMode
    ? { "/kejadian": 2, "/laporan-tugas": 3 }
    : { "/kejadian": incidentCount, "/laporan-tugas": pendingCount };

  return (
    <div className={`print-unclip flex h-[100dvh] flex-col overflow-hidden bg-canvas ${className}`}>
      <a href="#main-content" className="skip-link no-print">Lewati ke isi utama</a>
      <Bars items={items} badges={badges} name={profile?.nama ?? ""} role={role === "MANAGER" ? "Manajer" : "Supervisor"} onLogout={logout} />

      {/* Tata letak halaman mengikuti lebar ruang isi (@container), bukan lebar layar. */}
      <main id="main-content" tabIndex={-1} className="print-unclip min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden p-4 focus:outline-none md:p-6 xl:px-8">
        <div className="mx-auto w-full max-w-[1680px] @container print:max-w-none">
          {demoMode && (
            <div
              role="status"
              className="no-print mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#F5DDA7] bg-[#FFF8E6] px-4 py-2 text-[13px] text-[#7A4E04]"
            >
              <span className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-warning px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-shell">
                  DATA SIMULASI
                </span>
                <span>Mode Demo aktif — seluruh metrik, grafik, peta, dan tabel menampilkan data contoh (client-side, tidak mengubah Firestore).</span>
              </span>
              <button
                type="button"
                onClick={() => setDemoMode(false)}
                className="cursor-pointer rounded-md bg-shell px-3 py-1 text-xs font-semibold text-white hover:bg-primary"
              >
                Kembali ke Data Live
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
          <Outlet />
        </div>
      </main>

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
