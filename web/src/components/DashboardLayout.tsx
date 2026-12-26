import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { collection, query, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useCollection } from "../lib/hooks/useCollection";
import { COLLECTIONS, type ExecutionLogDoc, type IncidentTicketDoc } from "../lib/types";
import { NAV_ITEMS } from "../nav";
import Icon from "./Icon";
import { BpsLogo } from "./ui";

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

interface LiveToast {
  id: string;
  title: string;
  body: string;
  to: string;
}

export default function DashboardLayout() {
  const { profile, role, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<LiveToast | null>(null);
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | "unsupported">(
    getBrowserNotifPermission,
  );
  const { pathname } = useLocation();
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

  // Sinkronkan judul tab browser dengan jumlah notifikasi belum selesai/dilihat
  useEffect(() => {
    const baseTitle = "Tera Benteng";
    document.title = totalNotifCount > 0 ? `(${totalNotifCount}) ${baseTitle}` : baseTitle;
  }, [totalNotifCount]);

  // Deteksi insiden baru secara real-time untuk toast & browser notification
  const prevIncidentIds = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (openIncidents.loading) return;
    const currentIds = new Set(openIncidents.data.map((d) => d.id));
    if (prevIncidentIds.current !== null) {
      const newest = openIncidents.data.find((d) => !prevIncidentIds.current!.has(d.id));
      if (newest) {
        const title = newest.priority === "SOS" ? `DARURAT: ${newest.title}` : newest.title;
        const body = `${newest.pelaporNama} · ${newest.location}`;
        setToast({ id: newest.id, title, body, to: "/kejadian" });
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

  useEffect(() => setOpen(false), [pathname]);

  const badges: Record<string, number> = { "/kejadian": incidentCount, "/laporan-tugas": pendingCount };

  const sidebar = (
    <div className="flex h-full flex-col border-r border-outline bg-surface">
      <Link to="/beranda" className="flex items-center gap-3 px-5 py-4">
        <BpsLogo size={30} />
        <span className="leading-tight">
          <span className="block font-bold">Tera Benteng</span>
          <span className="block text-xs text-muted">BPS Bengkulu Tengah</span>
        </span>
      </Link>
      <nav className="flex-1 overflow-y-auto px-3" aria-label="Menu utama">
        {(["Harian", "Kelola"] as const).map((group) => (
          <div key={group} className={group === "Kelola" ? "mt-3 border-t border-outline pt-3" : ""}>
            {items.filter((i) => i.group === group).map((i) => (
              <NavLink
                key={i.path}
                to={i.path}
                className={({ isActive }) =>
                  `mb-1 flex min-h-[44px] items-center gap-3 rounded px-3 ${isActive ? "bg-primary-container font-semibold text-primary" : "hover:bg-surface-2"}`
                }
              >
                <Icon name={i.icon} size={20} />
                <span className="flex-1 truncate">{i.label}</span>
                {!!badges[i.path] && (
                  <span className={`min-w-[24px] rounded-full px-1.5 text-center text-xs font-bold leading-6 text-white ${i.path === "/kejadian" ? "bg-sos" : "bg-warning"}`}>
                    {badges[i.path]}
                  </span>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="flex items-center gap-3 border-t border-outline px-5 py-3">
        <div className="min-w-0 flex-1 text-sm">
          <div className="truncate font-semibold">{profile?.nama}</div>
          <div className="text-xs text-muted">{role === "MANAGER" ? "Manajer" : "Supervisor"}</div>
        </div>
        <button type="button" onClick={() => window.confirm("Keluar dari akun ini?") && logout()} className="grid h-10 w-10 place-items-center rounded text-muted hover:bg-surface-2" aria-label="Keluar" title="Keluar">
          <Icon name="logout" size={20} />
        </button>
      </div>
    </div>
  );

  return (
    <div className="print-unclip flex h-[100dvh] overflow-hidden bg-canvas">
      <aside className="no-print hidden w-60 shrink-0 md:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-30 md:hidden">
          <button type="button" aria-label="Tutup menu" className="absolute inset-0 bg-ink/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85%]">{sidebar}</aside>
        </div>
      )}

      <div className="print-unclip flex min-w-0 flex-1 flex-col">
        <header className="no-print flex shrink-0 items-center gap-2 border-b border-outline bg-surface px-2 py-2 md:hidden">
          <button type="button" className="relative grid h-11 w-11 place-items-center rounded" onClick={() => setOpen(true)} aria-label="Buka menu">
            <Icon name="menu" size={24} />
            {incidentCount + pendingCount > 0 && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-sos" />}
          </button>
          <span className="font-bold">{items.find((i) => i.path === pathname)?.label ?? "Tera Benteng"}</span>
        </header>

        <main className="print-unclip min-w-0 flex-1 overflow-y-auto overflow-x-hidden p-4 md:p-6">
          <div className="mx-auto w-full max-w-6xl print:max-w-none">
            {notifPerm === "default" && (
              <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md bg-primary-container px-4 py-3">
                <span>Munculkan pemberitahuan di komputer ini saat ada kejadian?</span>
                <button type="button" onClick={async () => setNotifPerm(await Notification.requestPermission())} className="btn-primary btn-sm">Izinkan</button>
              </div>
            )}
            <Outlet />
          </div>
        </main>
      </div>

      {toast && (
        <Link to={toast.to} onClick={() => setToast(null)} role="alert" className="no-print fixed bottom-4 right-4 z-50 w-[min(360px,calc(100vw-32px))] rounded-md bg-danger p-4 text-white shadow-xl">
          <div className="font-bold">{toast.title}</div>
          <div className="mt-1 text-sm">{toast.body}</div>
        </Link>
      )}
    </div>
  );
}
