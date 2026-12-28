import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import type { NavItem } from "../nav";
import { useDemoMode } from "../lib/demoMode";
import Icon from "./Icon";
import ProfilePhoto from "./ProfilePhoto";
import { AppLogo, AppName, Avatar, ConfirmDialog } from "./ui";

export interface NavProps {
  items: NavItem[];
  badges: Record<string, number>;
  name: string;
  role: string;
  photo?: string;
  onSearch: () => void;
  onLogout: () => void;
}

const Count = ({ n, path }: { n?: number; path: string }) =>
  n ? (
    <span
      aria-label={path === "/kejadian" ? `${n} kejadian belum selesai` : `${n} perlu dicek`}
      className={`count ${path === "/kejadian" ? "bg-danger text-white" : "bg-warning text-ink"}`}
    >
      {n}
    </span>
  ) : null;

/** Menu yang sedang terbuka; menutup sendiri saat pindah halaman atau menekan Esc dan mengembalikan fokus. */
function useOpenMenu<T extends string>() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState<T | null>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setOpen(null);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(null);
        openerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return [open, setOpen, openerRef] as const;
}

const MENU_ROW = "flex min-h-[48px] w-full cursor-pointer items-center gap-3 px-4 text-left transition-colors duration-150 hover:bg-surface-2 focus-visible:-outline-offset-2";

const MenuLink = ({ item, badge }: { item: NavItem; badge?: number }) => (
  <NavLink to={item.path} className={({ isActive }) => `${MENU_ROW} ${isActive ? "font-semibold text-primary" : ""}`}>
    <Icon name={item.icon} size={18} />
    <span className="flex-1">{item.label}</span>
    <Count n={badge} path={item.path} />
  </NavLink>
);

function Account({ name, role, photo, onRequestLogout }: Pick<NavProps, "name" | "role" | "photo"> & { onRequestLogout: () => void }) {
  const [demoMode, setDemoMode] = useDemoMode();
  return (
    <>
      <div className="px-4 pb-3 pt-3">
        <div className="flex items-center gap-3">
          <Avatar name={name} photo={photo} size={48} />
          <div className="min-w-0">
            <div className="truncate font-semibold">{name}</div>
            <div className="truncate text-sm text-muted">{role}</div>
          </div>
        </div>
        <ProfilePhoto />
        <div className="mt-3 flex items-center justify-between gap-2 rounded-md border border-outline-variant bg-surface-2 px-2.5 py-2">
          <div className="leading-tight">
            <div className="text-[13px] font-semibold text-ink">Mode Demo</div>
            <div className="text-[13px] text-muted">Tampilkan data contoh</div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={demoMode}
            aria-label="Aktifkan Mode Demo Data Simulasi"
            onClick={() => setDemoMode(!demoMode)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${demoMode ? "bg-warning" : "bg-outline"}`}
          >
            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${demoMode ? "translate-x-6" : "translate-x-1"}`} />
          </button>
        </div>
      </div>
      <button type="button" className={`${MENU_ROW} border-t border-outline-variant`} onClick={onRequestLogout}>
        <Icon name="logout" size={18} />Keluar
      </button>
    </>
  );
}

function Popover({ className, onClose, children }: { className: string; onClose: () => void; children: ReactNode }) {
  return (
    <>
      <button type="button" tabIndex={-1} aria-label="Tutup menu" className="fixed inset-0 z-30 cursor-default" onClick={onClose} />
      <div className={`popover ${className}`}>{children}</div>
    </>
  );
}

/** Bilah bawah dan lembar "Lainnya" di HP, dengan menu lainnya. */
function PhoneNav({ items, badges, ...account }: NavProps) {
  const { pathname } = useLocation();
  const [open, setOpen, openerRef] = useOpenMenu<"more">();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const daily = items.filter((i) => i.group === "Harian").slice(0, 4);
  const rest = items.filter((i) => !daily.includes(i));
  return (
    <>
      {open && (
        <div className="fixed inset-0 z-30 flex flex-col justify-end md:hidden">
          <button type="button" aria-label="Tutup menu" className="flex-1 cursor-default bg-ink/55" onClick={() => { setOpen(null); openerRef.current?.focus(); }} />
          <div role="dialog" aria-modal="true" aria-label="Menu lainnya" className="sheet-up max-h-[80dvh] overflow-y-auto rounded-t-lg border-t border-outline-variant bg-surface pb-[calc(68px+env(safe-area-inset-bottom))] pt-2">
            {rest.map((i) => <MenuLink key={i.path} item={i} badge={badges[i.path]} />)}
            <div className="mt-1 border-t border-outline-variant">
              <Account name={account.name} role={account.role} photo={account.photo} onRequestLogout={() => { setOpen(null); setConfirmLogout(true); }} />
            </div>
          </div>
        </div>
      )}
      <nav aria-label="Menu" className="phone-nav no-print">
        {daily.map((i) => (
          <NavLink key={i.path} to={i.path} className={({ isActive }) => `phone-tab ${isActive && !open ? "phone-tab-on" : ""}`}>
            <span className="relative">
              <Icon name={i.icon} size={20} />
              <span className="absolute -right-3 -top-2"><Count n={badges[i.path]} path={i.path} /></span>
            </span>
            {i.short}
          </NavLink>
        ))}
        <button
          ref={openerRef}
          type="button"
          aria-expanded={!!open}
          onClick={() => setOpen(open ? null : "more")}
          className={`phone-tab ${open || rest.some((i) => i.path === pathname) ? "phone-tab-on" : ""}`}
        >
          <Icon name="menu" size={20} />Lainnya
        </button>
      </nav>
      {confirmLogout && (
        <ConfirmDialog
          title="Keluar dari akun ini?"
          confirmLabel="Keluar"
          tone="danger"
          onCancel={() => setConfirmLogout(false)}
          onConfirm={() => { setConfirmLogout(false); account.onLogout(); }}
        />
      )}
    </>
  );
}

/** Kepala dan menu samping; di HP menunya pindah ke bawah. */
export function TeraBars(props: NavProps) {
  const { items, badges, name, role } = props;
  const [open, setOpen] = useState<"waiting" | "help" | "account" | null>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);
  const { pathname } = useLocation();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [demoMode, setDemoMode] = useDemoMode();

  useEffect(() => {
    setOpen(null);
  }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(null);
        openerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const toggle = (menu: "waiting" | "help" | "account") => (e: MouseEvent<HTMLButtonElement>) => {
    openerRef.current = e.currentTarget;
    setOpen(open === menu ? null : menu);
  };
  const close = () => {
    setOpen(null);
    openerRef.current?.focus();
  };
  const main = items.filter((i) => !i.sub);
  const subs = items.filter((i) => i.sub);
  const waiting = items.filter((i) => badges[i.path]);
  const total = waiting.reduce((n, i) => n + badges[i.path]!, 0);

  const link = (i: NavItem, sub = false) => {
    const n = badges[i.path];
    return (
      <NavLink
        key={i.path}
        to={i.path}
        className={({ isActive }) =>
          `relative flex flex-col items-center justify-center gap-0.5 rounded-lg text-[13px] transition-all duration-150 focus-visible:-outline-offset-2 focus-visible:outline-white lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-[14px] ${
            sub ? "min-h-[54px] lg:min-h-[40px] lg:pl-9" : "min-h-[54px] lg:min-h-[42px]"
          } ${
            isActive
              ? "bg-gradient-to-r from-[#1FA8B8] to-[#0F8C9E] font-semibold text-white shadow-[0_0_16px_rgba(31,168,184,0.55)] ring-1 ring-[#67E8F9]/80"
              : "font-medium text-shell-muted hover:bg-white/10 hover:text-white"
          }`
        }
      >
        {({ isActive }) => (
          <>
            <Icon name={i.icon} size={sub ? 16 : 19} />
            <span className="text-center leading-tight lg:hidden">{i.short}</span>
            <span className="hidden flex-1 truncate lg:block">{i.label}</span>
            {n ? (
              <span
                aria-label={i.path === "/kejadian" ? `${n} insiden aktif` : `${n} menunggu audit`}
                className="absolute right-2 top-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-danger px-1.5 text-[13px] font-bold leading-none tabular-nums text-white shadow-sm lg:static"
              >
                {n}
              </span>
            ) : (
              isActive && <span aria-hidden="true" className="hidden h-1.5 w-1.5 shrink-0 rounded-full bg-[#A5F3FC] shadow-[0_0_6px_#A5F3FC] lg:block" />
            )}
          </>
        )}
      </NavLink>
    );
  };

  return (
    <>
      <header className="no-print relative z-20 flex shrink-0 items-center gap-3 overflow-visible border-b-2 border-[#38BDF8] bg-gradient-to-r from-[#092347] via-[#0F3568] to-[#124B7A] px-3 py-2 pt-[max(8px,env(safe-area-inset-top))] text-white shadow-sm md:col-span-2 md:min-h-[68px] md:px-5">
        {/* Aksen gelombang cyan-teal di bagian bawah kanan header */}
        <svg
          viewBox="0 0 1200 68"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full overflow-hidden"
        >
          <defs>
            <linearGradient id="hdrWave" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#06B6D4" stopOpacity="0" />
              <stop offset="45%" stopColor="#06B6D4" stopOpacity="0.22" />
              <stop offset="75%" stopColor="#10B981" stopOpacity="0.38" />
              <stop offset="100%" stopColor="#22D3EE" stopOpacity="0.18" />
            </linearGradient>
          </defs>
          <path d="M480,68 Q780,32 1020,56 T1200,48 L1200,68 Z" fill="url(#hdrWave)" />
        </svg>

        {/* Identitas produk (AKUSO) */}
        <Link to="/beranda" aria-label="AKUSO, Dashboard" className="relative z-10 flex min-h-[44px] min-w-0 items-center gap-2.5 focus-visible:outline-white">
          <AppLogo size={46} />
          <span className="min-w-0 leading-tight">
            <AppName height={28} />
            <span className="mt-0.5 hidden truncate text-[13px] text-white/90 sm:block">Monitor &bull; Verify &bull; Perform</span>
          </span>
        </Link>

        {/* Tagline tengah */}
        <p className="relative z-10 mx-auto hidden border-l border-white/35 pl-4 text-[13.5px] italic tracking-wide text-white/95 xl:block">
          Smart Workforce &amp; Operational Management
        </p>

        {/* Kanan: Toggle Mode Demo, Notifikasi, Bantuan, Profil */}
        <div className="relative z-10 ml-auto flex shrink-0 items-center gap-1.5 md:gap-2 xl:ml-0">
          <button
            type="button"
            onClick={() => setDemoMode(!demoMode)}
            title={demoMode ? "Mode Demo aktif — klik untuk kembali ke data sebenarnya" : "Aktifkan Mode Demo (Data Simulasi)"}
            className={`hidden min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold transition-colors lg:inline-flex ${
              demoMode
                ? "border-gold bg-gold text-shell shadow-sm"
                : "border-white/30 bg-white/10 text-white/90 hover:bg-white/20"
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${demoMode ? "bg-shell" : "bg-success"}`} aria-hidden="true" />
            <span>{demoMode ? "Mode Demo" : "Data Langsung"}</span>
          </button>
          <button type="button" aria-label="Cari menu, petugas, atau titik QR" title="Cari (Ctrl+K)" onClick={props.onSearch} className="grid h-11 w-11 cursor-pointer place-items-center rounded-full hover:bg-white/15 focus-visible:outline-white">
            <Icon name="search" size={22} />
          </button>
          <div className="relative">
            <button
              type="button"
              aria-label={`Notifikasi: ${total} hal menunggu`}
              aria-expanded={open === "waiting"}
              onClick={toggle("waiting")}
              className="relative grid h-11 w-11 cursor-pointer place-items-center rounded-full hover:bg-white/15 focus-visible:outline-white"
            >
              <Icon name="bell" size={22} />
              {total > 0 && (
                <span className="absolute right-0.5 top-0.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-danger px-1 text-[13px] font-bold leading-none tabular-nums text-white shadow">
                  {total}
                </span>
              )}
            </button>
            {open === "waiting" && (
              <Popover className="right-0 top-[calc(100%+6px)]" onClose={close}>
                {waiting.map((i) => <MenuLink key={i.path} item={i} badge={badges[i.path]} />)}
                {total === 0 && <p className="px-4 py-3 text-muted">Tidak ada yang menunggu.</p>}
              </Popover>
            )}
          </div>
          <div className="relative hidden sm:block">
            <button
              type="button"
              aria-label="Bantuan"
              aria-expanded={open === "help"}
              onClick={toggle("help")}
              className="grid h-9 w-9 cursor-pointer place-items-center rounded-full ring-1 ring-white/50 hover:bg-white/15 focus-visible:outline-white"
            >
              <Icon name="help" size={20} />
            </button>
            {open === "help" && (
              <Popover className="right-0 top-[calc(100%+6px)]" onClose={close}>
                <div className="space-y-1 px-4 py-3 text-sm">
                  <p className="font-semibold">Bantuan AKUSO</p>
                  <p className="text-muted">Hubungi Administrator bila ada kendala akun atau data.</p>
                </div>
              </Popover>
            )}
          </div>
          <div className="relative border-l border-white/25 pl-2 md:pl-3">
            <button
              type="button"
              aria-label={`Akun ${name}`}
              aria-expanded={open === "account"}
              onClick={toggle("account")}
              className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-md px-1.5 text-left hover:bg-white/10 focus-visible:outline-white"
            >
              <Avatar name={name} photo={props.photo} size={36} className="ring-2 ring-white/60" />
              <span className="hidden max-w-[170px] leading-tight md:block">
                <span className="block truncate text-[13.5px] font-semibold text-white">{name}</span>
                <span className="block text-[13px] text-white/80">{role}</span>
              </span>
              <Icon name="chevronDown" size={18} className="hidden text-white/85 md:block" />
            </button>
            {open === "account" && (
              <Popover className="right-0 top-[calc(100%+6px)]" onClose={close}>
                <Account name={name} role={role} photo={props.photo} onRequestLogout={() => { setOpen(null); setConfirmLogout(true); }} />
              </Popover>
            )}
          </div>
        </div>
      </header>

      <aside className="no-print hidden w-[96px] shrink-0 flex-col overflow-y-auto bg-gradient-to-b from-[#0A264A] via-[#0E3361] to-[#0B2A52] text-white md:flex lg:w-[238px]">
        <nav aria-label="Menu utama" className="flex-1 space-y-1 px-1.5 py-3 lg:px-3">
          {main.map((i) => link(i))}
          {subs.length > 0 && (
            <div className="mt-1.5 space-y-0.5 border-t border-white/15 pt-2">
              <p className="hidden px-3 pb-1 text-[13px] font-medium text-shell-muted lg:block">Lainnya</p>
              {subs.map((i) => link(i, true))}
            </div>
          )}
        </nav>
      </aside>

      <PhoneNav {...props} />
      {confirmLogout && (
        <ConfirmDialog
          title="Keluar dari akun ini?"
          confirmLabel="Keluar"
          tone="danger"
          onCancel={() => setConfirmLogout(false)}
          onConfirm={() => { setConfirmLogout(false); props.onLogout(); }}
        />
      )}
    </>
  );
}
