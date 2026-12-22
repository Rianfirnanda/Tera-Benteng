import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { collection, query, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useCollection } from "../lib/hooks/useCollection";
import {
  COLLECTIONS,
  type BroadcastNotificationDoc,
  type ExecutionLogDoc,
  type IncidentTicketDoc,
} from "../lib/types";
import { NAV_ITEMS } from "../nav";
import Icon from "./Icon";
import { BpsLogo, BrandMark, Initials } from "./ui";

const SEEN_BROADCAST_KEY = "tb_web_seen_broadcast_ids";

function readSeenIds(): Set<string> {
  try {
    const raw = window.localStorage.getItem(SEEN_BROADCAST_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function saveSeenIds(ids: Iterable<string>) {
  try {
    window.localStorage.setItem(SEEN_BROADCAST_KEY, JSON.stringify(Array.from(ids).slice(-120)));
  } catch {
    // Abaikan error quota / privacy mode
  }
}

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
      icon: "/logo.jpg",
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
  tone: "danger" | "warning" | "primary";
}

export default function DashboardLayout() {
  const { profile, role, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [toast, setToast] = useState<LiveToast | null>(null);
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | "unsupported">(
    getBrowserNotifPermission,
  );
  const [seenBroadcastVersion, setSeenBroadcastVersion] = useState(0);
  const notifPanelRef = useRef<HTMLDivElement | null>(null);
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
  const broadcastsCol = useCollection<BroadcastNotificationDoc>(
    () => collection(db, COLLECTIONS.broadcastNotifications),
    [],
  );

  const sortedBroadcasts = useMemo(() => {
    return [...broadcastsCol.data].sort((a, b) => {
      const am =
        a.createdAt && typeof a.createdAt.toMillis === "function"
          ? a.createdAt.toMillis()
          : Number.MAX_SAFE_INTEGER;
      const bm =
        b.createdAt && typeof b.createdAt.toMillis === "function"
          ? b.createdAt.toMillis()
          : Number.MAX_SAFE_INTEGER;
      return bm - am;
    });
  }, [broadcastsCol.data]);

  const seenBroadcastIds = useMemo(
    () => readSeenIds(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [seenBroadcastVersion, sortedBroadcasts.length],
  );
  const unreadBroadcastCount = useMemo(
    () => sortedBroadcasts.filter((b) => !seenBroadcastIds.has(b.id)).length,
    [sortedBroadcasts, seenBroadcastIds],
  );

  const incidentCount = openIncidents.data.length;
  const pendingCount = pendingAudits.data.length;
  const totalNotifCount = incidentCount + pendingCount + unreadBroadcastCount;

  // Sinkronkan judul tab browser dengan jumlah notifikasi belum selesai/dilihat
  useEffect(() => {
    const baseTitle = "Tera Benteng · BPS Kab. Bengkulu Tengah";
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
        const title = newest.priority === "SOS" ? `SOS DARURAT: ${newest.title}` : `Insiden Baru: ${newest.title}`;
        const body = `${newest.pelaporNama} · ${newest.location}`;
        setToast({ id: newest.id, title, body, to: "/insiden", tone: "danger" });
        showBrowserNotification(title, body, `incident-${newest.id}`);
      }
    }
    prevIncidentIds.current = currentIds;
  }, [openIncidents.loading, openIncidents.data]);

  // Deteksi broadcast baru secara real-time untuk toast & browser notification
  const prevBroadcastIds = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (broadcastsCol.loading) return;
    const currentIds = new Set(sortedBroadcasts.map((d) => d.id));
    if (prevBroadcastIds.current !== null) {
      const newest = sortedBroadcasts.find((d) => !prevBroadcastIds.current!.has(d.id));
      if (newest) {
        const title = newest.priority === "URGENT" ? `PENTING: ${newest.title}` : `Broadcast: ${newest.title}`;
        const body = newest.body;
        setToast({
          id: newest.id,
          title,
          body,
          to: "/broadcast",
          tone: newest.priority === "URGENT" ? "danger" : "primary",
        });
        showBrowserNotification(title, body, `broadcast-${newest.id}`);
      }
    }
    prevBroadcastIds.current = currentIds;
  }, [broadcastsCol.loading, sortedBroadcasts]);

  // Auto-hide toast setelah 7 detik
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 7000);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Tutup panel notifikasi saat klik di luar atau pindah halaman
  useEffect(() => {
    setOpen(false);
    setNotifOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!notifOpen) return;
    function onClickOutside(e: MouseEvent) {
      if (notifPanelRef.current && !notifPanelRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [notifOpen]);

  function handleOpenNotifPanel() {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next && sortedBroadcasts.length > 0) {
      const merged = readSeenIds();
      sortedBroadcasts.forEach((b) => merged.add(b.id));
      saveSeenIds(merged);
      setSeenBroadcastVersion((v) => v + 1);
    }
  }

  async function handleEnableBrowserNotifications() {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setNotifPerm("unsupported");
      return;
    }
    try {
      const res = await Notification.requestPermission();
      setNotifPerm(res);
      if (res === "granted") {
        showBrowserNotification(
          "Notifikasi Dashboard Aktif",
          "Anda akan menerima pemberitahuan real-time saat ada insiden SOS, laporan masuk, atau broadcast baru.",
          "tb-welcome",
        );
      }
    } catch {
      setNotifPerm(getBrowserNotifPermission());
    }
  }

  const sidebar = (
    <div className="flex h-full flex-col bg-bps-dark text-white">
      <div className="flex items-center gap-3 border-b border-white/10 px-4 py-4 md:hidden">
        <BrandMark size={38} />
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold leading-5 text-white">Tera Benteng</div>
          <div className="truncate text-[11px] text-white/75">BPS Kab. Bengkulu Tengah</div>
        </div>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Menu utama">
        {items.map((i) => {
          const badge =
            i.path === "/insiden" && incidentCount > 0
              ? { count: incidentCount, cls: "bg-sos text-white" }
              : i.path === "/audit-foto" && pendingCount > 0
                ? { count: pendingCount, cls: "bg-warning text-white" }
                : i.path === "/broadcast" && unreadBroadcastCount > 0
                  ? { count: unreadBroadcastCount, cls: "bg-sos text-white" }
                  : null;
          return (
            <NavLink
              key={i.path}
              to={i.path}
              className={({ isActive }) =>
                `flex min-h-[44px] items-center gap-3 rounded px-3 text-sm transition-colors ${
                  isActive
                    ? "bg-primary font-semibold text-white"
                    : "font-medium text-white/80 hover:bg-white/10 hover:text-white"
                }`
              }
            >
              <Icon name={i.icon} />
              <span className="flex-1 truncate">{i.label}</span>
              {badge && (
                <span className={`inline-flex min-w-[22px] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${badge.cls}`}>
                  {badge.count}
                </span>
              )}
              {!i.ready && (
                <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-white/80">
                  Segera
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>
      <div className="border-t border-white/10 px-4 py-3 text-[11px] text-white/70">
        <div className="font-semibold text-white/90">Tera Benteng · v1.1</div>
        <div className="truncate">Terpadu, Evaluatif, Responsif, Akuntabel</div>
      </div>
    </div>
  );

  return (
    <div className="print-unclip flex h-[100dvh] flex-col overflow-hidden bg-canvas">
      {/* Header Institusional Biru BPS */}
      <header className="no-print z-20 flex shrink-0 items-center gap-2 bg-bps px-3 py-2 text-white sm:gap-3 sm:px-4 sm:py-2.5">
        <button
          type="button"
          className="grid h-10 w-10 shrink-0 place-items-center rounded text-white hover:bg-white/10 md:hidden"
          onClick={() => setOpen((o) => !o)}
          aria-label="Buka menu"
        >
          <Icon name={open ? "close" : "menu"} size={22} />
        </button>

        <Link to="/beranda" className="flex min-w-0 items-center gap-2 sm:gap-3">
          <div className="flex shrink-0 items-center gap-1.5 rounded bg-white/10 px-1.5 py-1 sm:gap-2 sm:px-2">
            <BpsLogo size={24} />
            <BrandMark size={24} />
          </div>
          <div className="min-w-0">
            <div className="truncate text-[13px] font-bold leading-tight tracking-title sm:text-base">
              <span className="sm:hidden">Tera Benteng · BPS</span>
              <span className="hidden sm:inline">Badan Pusat Statistik Kabupaten Bengkulu Tengah</span>
            </div>
            <div className="hidden truncate text-xs text-white/80 sm:block">
              Sistem Monitoring Cleaning Service &amp; Security · Tera Benteng
            </div>
          </div>
        </Link>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          {/* Pusat Notifikasi Real-time Website */}
          <div ref={notifPanelRef} className="relative">
            <button
              type="button"
              onClick={handleOpenNotifPanel}
              title={`${totalNotifCount} notifikasi`}
              className="relative grid h-9 w-9 place-items-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
              aria-label={`Notifikasi (${totalNotifCount} belum selesai)`}
            >
              <Icon name="bell" size={18} />
              {totalNotifCount > 0 && (
                <span className="absolute -right-1 -top-1 grid min-h-[18px] min-w-[18px] place-items-center rounded-full bg-sos px-1 text-[10px] font-bold text-white tabular-nums">
                  {totalNotifCount > 99 ? "99+" : totalNotifCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-11 z-40 w-[min(340px,calc(100vw-24px))] overflow-hidden rounded-lg border border-outline bg-surface text-ink shadow-xl">
                <div className="flex items-center justify-between border-b border-outline bg-surface-2 px-3.5 py-2.5">
                  <div className="text-xs font-bold text-ink">Pusat Notifikasi</div>
                  <span className="text-[11px] font-semibold text-muted tabular-nums">
                    {totalNotifCount} aktif
                  </span>
                </div>

                {/* Status Notifikasi Browser */}
                <div className="border-b border-outline px-3.5 py-2.5 text-xs">
                  {notifPerm === "granted" && (
                    <div className="flex items-center gap-2 text-success-text">
                      <Icon name="check" size={15} />
                      <span>Notifikasi browser aktif</span>
                    </div>
                  )}
                  {notifPerm === "default" && (
                    <button
                      type="button"
                      onClick={handleEnableBrowserNotifications}
                      className="btn-primary btn-sm w-full"
                    >
                      <Icon name="bell" size={14} />
                      Aktifkan Notifikasi Browser
                    </button>
                  )}
                  {notifPerm === "denied" && (
                    <div className="text-[11px] text-danger-text">
                      Notifikasi browser diblokir. Izinkan melalui ikon gembok di address bar browser.
                    </div>
                  )}
                  {notifPerm === "unsupported" && (
                    <div className="text-[11px] text-muted">
                      Browser ini tidak mendukung popup notifikasi desktop.
                    </div>
                  )}
                </div>

                <div className="max-h-80 divide-y divide-outline overflow-y-auto">
                  {incidentCount > 0 && (
                    <Link
                      to="/insiden"
                      className="flex items-start gap-2.5 px-3.5 py-2.5 text-xs transition-colors hover:bg-surface-2"
                    >
                      <Icon name="siren" size={16} className="mt-0.5 text-danger" />
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-ink">
                          {incidentCount} Insiden / SOS aktif
                        </div>
                        <div className="truncate text-muted">
                          {openIncidents.data[0]?.title ?? "Perlu tindak lanjut segera"}
                        </div>
                      </div>
                    </Link>
                  )}
                  {pendingCount > 0 && (
                    <Link
                      to="/audit-foto"
                      className="flex items-start gap-2.5 px-3.5 py-2.5 text-xs transition-colors hover:bg-surface-2"
                    >
                      <Icon name="photo" size={16} className="mt-0.5 text-warning-text" />
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-ink">
                          {pendingCount} Laporan menunggu audit foto
                        </div>
                        <div className="truncate text-muted">
                          {pendingAudits.data[0]?.locationName ?? "Klik untuk memverifikasi"}
                        </div>
                      </div>
                    </Link>
                  )}
                  {sortedBroadcasts.slice(0, 3).map((b) => (
                    <Link
                      key={b.id}
                      to="/broadcast"
                      className="flex items-start gap-2.5 px-3.5 py-2.5 text-xs transition-colors hover:bg-surface-2"
                    >
                      <Icon
                        name={b.priority === "URGENT" ? "error" : "bell"}
                        size={16}
                        className={`mt-0.5 ${b.priority === "URGENT" ? "text-danger" : "text-primary"}`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-semibold text-ink">{b.title}</div>
                        <div className="truncate text-muted">{b.body}</div>
                      </div>
                    </Link>
                  ))}
                  {incidentCount === 0 && pendingCount === 0 && sortedBroadcasts.length === 0 && (
                    <div className="px-3.5 py-6 text-center text-xs text-muted">
                      Belum ada notifikasi saat ini.
                    </div>
                  )}
                </div>

                <Link
                  to="/broadcast"
                  className="block border-t border-outline bg-surface-2 px-3.5 py-2 text-center text-xs font-semibold text-primary hover:bg-primary-container"
                >
                  Kirim Broadcast ke HP Petugas
                </Link>
              </div>
            )}
          </div>

          <div className="hidden items-center gap-2.5 border-l border-white/20 pl-3 sm:flex">
            <Initials name={profile?.nama} size={34} />
            <div className="min-w-0 max-w-[180px] text-left">
              <div className="truncate text-xs font-semibold leading-4 text-white">
                {profile?.nama || "Admin Operasional"}
              </div>
              <div className="truncate text-[11px] text-white/75">
                {role === "MANAGER" ? "Manajer" : "Supervisor"} · {profile?.siteName || "BPS Bengkulu Tengah"}
              </div>
            </div>
          </div>

          <button
            onClick={logout}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded border border-white/25 bg-white/10 px-3 text-xs font-semibold text-white transition-colors hover:bg-white/20"
            aria-label="Keluar akun"
          >
            <Icon name="logout" size={15} />
            <span className="hidden md:inline">Keluar</span>
          </button>
        </div>
      </header>

      <div className="print-unclip flex min-h-0 flex-1 overflow-hidden">
        {/* Desktop sidebar */}
        <aside className="no-print hidden w-60 shrink-0 md:block">{sidebar}</aside>

        {/* Mobile drawer */}
        {open && (
          <div className="fixed inset-0 z-30 md:hidden">
            <div className="absolute inset-0 bg-ink/50" onClick={() => setOpen(false)} />
            <aside className="absolute inset-y-0 left-0 w-72 max-w-[85%]">{sidebar}</aside>
          </div>
        )}

        <main className="print-unclip min-w-0 flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-4 md:p-6">
          <div className="mx-auto w-full min-w-0 max-w-7xl print:max-w-none">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Toast notifikasi real-time di dalam website */}
      {toast && (
        <div className="no-print fixed bottom-4 right-4 z-50 w-[min(360px,calc(100vw-32px))] rounded-lg border border-outline bg-surface p-3.5 shadow-xl">
          <div className="flex items-start gap-2.5">
            <Icon
              name={toast.tone === "danger" ? "siren" : "bell"}
              size={18}
              className={`mt-0.5 shrink-0 ${
                toast.tone === "danger" ? "text-danger" : "text-primary"
              }`}
            />
            <div className="min-w-0 flex-1">
              <div className="break-words text-xs font-bold text-ink">{toast.title}</div>
              <p className="mt-0.5 line-clamp-2 break-words text-[11px] text-muted">{toast.body}</p>
              <Link
                to={toast.to}
                onClick={() => setToast(null)}
                className="mt-1.5 inline-block text-[11px] font-semibold text-primary hover:underline"
              >
                Lihat detail
              </Link>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="grid h-6 w-6 shrink-0 place-items-center rounded text-muted hover:bg-surface-2"
              aria-label="Tutup notifikasi"
            >
              <Icon name="close" size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
