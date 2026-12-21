import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../lib/AuthContext";
import { NAV_ITEMS } from "../nav";
import Icon from "./Icon";
import { BrandMark, Initials } from "./ui";

export default function DashboardLayout() {
  const { profile, role, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const items = NAV_ITEMS.filter((i) => role && i.roles.includes(role));

  useEffect(() => setOpen(false), [pathname]);

  const sidebar = (
    <div className="flex h-full flex-col bg-surface">
      <div className="flex items-center gap-3 border-b border-outline px-4 py-4">
        <BrandMark size={40} />
        <div className="min-w-0">
          <div className="truncate text-base font-semibold leading-5 tracking-title">Tera Benteng</div>
          <div className="truncate text-[11px] text-muted">BPS Kab. Bengkulu Tengah</div>
        </div>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Menu utama">
        {items.map((i) => (
          <NavLink
            key={i.path}
            to={i.path}
            className={({ isActive }) =>
              `flex min-h-[44px] items-center gap-3 rounded px-3 text-sm ${
                isActive
                  ? "bg-primary-container font-semibold text-primary"
                  : "font-medium text-muted hover:bg-surface-2 hover:text-ink"
              }`
            }
          >
            <Icon name={i.icon} />
            <span className="flex-1 truncate">{i.label}</span>
            {!i.ready && <span className="chip-neutral !px-2 !py-0.5 !text-[10px]">Segera</span>}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-outline p-3 text-[11px] text-muted">
        Terpadu, Evaluatif, Responsif, Akuntabel
      </div>
    </div>
  );

  return (
    <div className="flex h-full overflow-hidden bg-canvas">
      {/* Desktop sidebar */}
      <aside className="no-print hidden w-64 shrink-0 border-r border-outline md:block">{sidebar}</aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-30 md:hidden">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85%] border-r border-outline">{sidebar}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print flex items-center gap-3 border-b border-outline bg-surface px-4 py-3">
          <button
            className="grid h-10 w-10 place-items-center rounded hover:bg-surface-2 md:hidden"
            onClick={() => setOpen((o) => !o)}
            aria-label="Buka menu"
          >
            <Icon name={open ? "close" : "menu"} size={22} />
          </button>
          <Initials name={profile?.nama} size={40} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-base font-semibold leading-5">{profile?.nama}</div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
              <span className="chip-success !py-0.5">
                <Icon name="check" size={12} />
                {role === "MANAGER" ? "Manajer" : "Supervisor"}
              </span>
              <span className="truncate">{profile?.siteName}</span>
            </div>
          </div>
          <button onClick={logout} className="btn-secondary btn-sm" aria-label="Keluar akun">
            <Icon name="logout" size={16} />
            <span className="hidden sm:inline">Keluar akun</span>
          </button>
        </header>
        <main className="flex-1 overflow-auto p-4 md:p-6">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
