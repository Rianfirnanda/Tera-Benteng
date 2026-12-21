import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { collection, query, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useCollection } from "../lib/hooks/useCollection";
import { COLLECTIONS, type ExecutionLogDoc, type IncidentTicketDoc } from "../lib/types";
import { NAV_ITEMS } from "../nav";
import Icon from "./Icon";
import { BpsLogo, BrandMark, Initials } from "./ui";

export default function DashboardLayout() {
  const { profile, role, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const items = NAV_ITEMS.filter((i) => role && i.roles.includes(role));

  // Real-time counter untuk badge sidebar & lonceng notifikasi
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

  useEffect(() => setOpen(false), [pathname]);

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
        <div className="font-semibold text-white/90">Tera Benteng · v1.0</div>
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
          <Link
            to="/insiden"
            title={`${incidentCount} insiden aktif`}
            className="relative grid h-9 w-9 place-items-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
            aria-label="Notifikasi insiden"
          >
            <Icon name="siren" size={18} />
            {incidentCount > 0 && (
              <span className="absolute -right-1 -top-1 grid min-h-[18px] min-w-[18px] place-items-center rounded-full bg-sos px-1 text-[10px] font-bold text-white tabular-nums">
                {incidentCount}
              </span>
            )}
          </Link>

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

        <main className="print-unclip flex-1 overflow-auto p-3 sm:p-4 md:p-6">
          <div className="mx-auto max-w-7xl print:max-w-none">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
