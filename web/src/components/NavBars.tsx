import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import type { NavItem } from "../nav";
import { useTheme } from "../lib/theme";
import Icon from "./Icon";
import { AppLogo, BpsLogo, ConfirmDialog, Tricolor } from "./ui";

export interface NavProps {
  items: NavItem[];
  badges: Record<string, number>;
  name: string;
  role: string;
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

function ThemeSwitch() {
  const [theme, setTheme] = useTheme();
  return (
    <div className="theme-switch" role="group" aria-label="Tampilan">
      {([["tera", "Tera"], ["bps", "BPS"], ["klasik", "Klasik"]] as const).map(([value, label]) => (
        <button key={value} type="button" aria-pressed={value === theme} onClick={() => setTheme(value)}>{label}</button>
      ))}
    </div>
  );
}

const MENU_ROW = "flex min-h-[48px] w-full cursor-pointer items-center gap-3 px-4 text-left transition-colors duration-150 hover:bg-surface-2 focus-visible:-outline-offset-2";

const MenuLink = ({ item, badge }: { item: NavItem; badge?: number }) => (
  <NavLink to={item.path} className={({ isActive }) => `${MENU_ROW} ${isActive ? "font-semibold text-primary" : ""}`}>
    <Icon name={item.icon} size={18} />
    <span className="flex-1">{item.label}</span>
    <Count n={badge} path={item.path} />
  </NavLink>
);

function Account({ name, role, onRequestLogout }: Pick<NavProps, "name" | "role"> & { onRequestLogout: () => void }) {
  return (
    <>
      <div className="px-4 pb-3 pt-3">
        <div className="font-semibold">{name}</div>
        <div className="text-sm text-muted">{role}</div>
        <div className="mb-1.5 mt-3 text-sm text-muted">Tampilan</div>
        <ThemeSwitch />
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

/** Bilah bawah dan lembar "Lainnya" di HP, sama untuk semua tema. */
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
              <Account name={account.name} role={account.role} onRequestLogout={() => { setOpen(null); setConfirmLogout(true); }} />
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

const BpsBrand = ({ compact = false }: { compact?: boolean }) => (
  <Link to="/beranda" aria-label="Tera Benteng, Beranda" className={`flex items-center gap-3 focus-visible:outline-white ${compact ? "justify-center lg:justify-start" : ""}`}>
    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-sm bg-white"><BpsLogo size={28} /></span>
    <span className={`leading-tight ${compact ? "hidden lg:block" : ""}`}>
      <span className="block text-lg font-bold [font-stretch:112%]">Tera Benteng</span>
      <span className="block text-[13px] text-shell-muted">BPS Bengkulu Tengah</span>
    </span>
  </Link>
);

/** Tema BPS: rel biru tua; ringkas di tablet, lengkap di laptop. */
export function BpsBars(props: NavProps) {
  const { items, badges, name, role } = props;
  const [open, setOpen, openerRef] = useOpenMenu<"account">();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const link = (i: NavItem) => (
    <NavLink
      key={i.path} to={i.path}
      className={({ isActive }) =>
        `relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 text-[13px] transition-colors duration-150 focus-visible:-outline-offset-2 focus-visible:outline-white lg:min-h-[44px] lg:flex-row lg:justify-start lg:gap-3 lg:px-5 lg:text-base ${
          isActive ? "bg-canvas font-bold text-shell" : "font-medium text-white hover:bg-white/10"
        }`
      }
    >
      <Icon name={i.icon} size={18} />
      <span className="lg:hidden">{i.short}</span>
      <span className="hidden flex-1 truncate lg:block">{i.label}</span>
      <span className="absolute right-3 top-1 lg:static"><Count n={badges[i.path]} path={i.path} /></span>
    </NavLink>
  );
  return (
    <>
      <aside className="no-print relative z-20 hidden w-[88px] shrink-0 flex-col bg-shell text-white md:flex lg:w-[248px]">
        <div className="px-3 pt-4 lg:px-5 lg:pt-5"><BpsBrand compact /><Tricolor className="my-3 lg:my-4" /></div>
        <nav aria-label="Menu utama" className="min-h-0 flex-1 overflow-y-auto">
          {items.filter((i) => i.group === "Harian").map(link)}
          <div className="mx-3 my-2 border-t border-white/25 lg:mx-5" />
          {items.filter((i) => i.group === "Kelola").map(link)}
        </nav>
        <button
          ref={openerRef}
          type="button"
          aria-expanded={!!open}
          onClick={() => setOpen(open ? null : "account")}
          className="flex min-h-[60px] cursor-pointer items-center justify-center gap-3 border-t border-white/25 px-3 text-left transition-colors duration-150 hover:bg-white/10 focus-visible:-outline-offset-2 focus-visible:outline-white lg:justify-start lg:px-5"
        >
          <span className="text-[13px] font-semibold lg:hidden">Akun</span>
          <span className="hidden min-w-0 flex-1 lg:block">
            <span className="block truncate text-[15px] font-semibold leading-5">{name}</span>
            <span className="block text-[13px] text-shell-muted">{role}</span>
          </span>
          <Icon name="chevronUp" size={18} className="hidden lg:block" />
        </button>
        {open && (
          <Popover className="bottom-2 left-full ml-2" onClose={() => { setOpen(null); openerRef.current?.focus(); }}>
            <Account name={name} role={role} onRequestLogout={() => { setOpen(null); setConfirmLogout(true); }} />
          </Popover>
        )}
      </aside>
      <header className="no-print shrink-0 bg-shell pt-[env(safe-area-inset-top)] text-white md:hidden">
        <div className="px-4 py-2"><BpsBrand /></div>
        <Tricolor />
      </header>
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

const initials = (name: string) => name.split(/\s+/).slice(0, 2).map((w) => w[0] ?? "").join("").toUpperCase();

/** Tema Klasik: kepala biru BPS di atas, menu biru tua di samping. */
export function KlasikBars(props: NavProps) {
  const { items, badges, name, role } = props;
  const [open, setOpen, openerRef] = useOpenMenu<"account" | "waiting">();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const toggle = (menu: "account" | "waiting") => (e: MouseEvent<HTMLButtonElement>) => {
    openerRef.current = e.currentTarget;
    setOpen(open === menu ? null : menu);
  };
  const close = () => { setOpen(null); openerRef.current?.focus(); };
  const waiting = items.filter((i) => badges[i.path]);
  const total = waiting.reduce((n, i) => n + badges[i.path]!, 0);
  return (
    <>
      <header className="no-print relative z-20 flex shrink-0 items-center justify-between gap-4 bg-bps px-4 py-2 pt-[max(8px,env(safe-area-inset-top))] text-white md:col-span-2 md:min-h-[60px]">
        <Link to="/beranda" aria-label="Tera Benteng, Beranda" className="flex min-h-[44px] min-w-0 items-center gap-3 focus-visible:outline-white">
          <span className="flex shrink-0 items-center gap-2 rounded bg-white px-2 py-1.5"><BpsLogo size={24} /><AppLogo size={24} /></span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-base font-bold lg:hidden">Tera Benteng</span>
            <span className="hidden truncate text-base font-bold lg:block">Badan Pusat Statistik Kabupaten Bengkulu Tengah</span>
            <span className="block truncate text-[13px] text-shell-muted lg:hidden">BPS Bengkulu Tengah</span>
            <span className="hidden truncate text-[13px] text-shell-muted lg:block">Tera Benteng, monitoring Cleaning Service dan Security</span>
          </span>
        </Link>
        <div className="hidden shrink-0 items-center gap-3 md:flex">
          <div className="relative">
            <button type="button" aria-label={`${total} hal menunggu`} aria-expanded={open === "waiting"} onClick={toggle("waiting")} className="relative grid h-11 w-11 cursor-pointer place-items-center rounded-full bg-white/10 hover:bg-white/20 focus-visible:outline-white">
              <Icon name="bell" size={20} />
              {total > 0 && <span className="count absolute -right-1 -top-1 bg-danger text-white">{total}</span>}
            </button>
            {open === "waiting" && (
              <Popover className="right-0 top-[calc(100%+6px)]" onClose={close}>
                {waiting.map((i) => <MenuLink key={i.path} item={i} badge={badges[i.path]} />)}
                {total === 0 && <p className="px-4 py-3 text-muted">Tidak ada yang menunggu.</p>}
              </Popover>
            )}
          </div>
          <div className="relative border-l border-white/25 pl-3">
            <button type="button" aria-label={`Akun ${name}`} aria-expanded={open === "account"} onClick={toggle("account")} className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded px-2 text-left hover:bg-white/10 focus-visible:outline-white">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-primary-container text-sm font-semibold text-primary">{initials(name)}</span>
              <span className="max-w-[180px] leading-tight">
                <span className="block truncate font-semibold">{name}</span>
                <span className="block text-[13px] text-shell-muted">{role}</span>
              </span>
              <Icon name="chevronDown" size={18} />
            </button>
            {open === "account" && (
              <Popover className="right-0 top-[calc(100%+6px)]" onClose={close}>
                <Account name={name} role={role} onRequestLogout={() => { setOpen(null); setConfirmLogout(true); }} />
              </Popover>
            )}
          </div>
        </div>
      </header>
      <aside className="no-print hidden w-[92px] flex-col overflow-y-auto bg-shell text-white md:flex lg:w-60">
        <nav aria-label="Menu utama" className="flex-1 space-y-1 px-1 py-2 lg:p-3">
          {items.map((i) => (
            <NavLink
              key={i.path} to={i.path}
              className={({ isActive }) =>
                `relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 rounded text-[13px] transition-colors duration-150 focus-visible:-outline-offset-2 focus-visible:outline-white lg:min-h-[44px] lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-[15px] ${
                  isActive ? "bg-primary font-semibold text-white" : "font-medium text-shell-muted hover:bg-white/10 hover:text-white"
                }`
              }
            >
              <Icon name={i.icon} size={19} />
              <span className="lg:hidden">{i.short}</span>
              <span className="hidden flex-1 truncate lg:block">{i.label}</span>
              <span className="absolute right-2 top-1 lg:static"><Count n={badges[i.path]} path={i.path} /></span>
            </NavLink>
          ))}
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

/** Dekorasi bawah sidebar tema Tera: aksen lengkung kuning-emas + foto gedung BPS Kab. Bengkulu Tengah (/bps-building.jpg) dengan fallback ilustrasi SVG. */
function SidebarBuildingCard() {
  const [imgFailed, setImgFailed] = useState(false);
  return (
    <div className="relative mt-auto hidden shrink-0 overflow-hidden pt-5 lg:block">
      {/* Lengkung aksen kuning-emas */}
      <svg
        viewBox="0 0 240 40"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none relative z-10 -mb-5 block h-9 w-full"
      >
        <path
          d="M0,34 Q95,4 240,14 L240,40 L0,40 Z"
          fill="#F5BD4D"
        />
        <path
          d="M0,40 Q105,14 240,24 L240,40 L0,40 Z"
          fill="#1B4D7E"
          fillOpacity="0.22"
        />
      </svg>
      <div className="relative h-[132px] w-full overflow-hidden bg-gradient-to-b from-[#B9DBF5] via-[#DCEEFB] to-[#C8DFC8]">
        {!imgFailed ? (
          <img
            src="/bps-building.jpg"
            alt="Gedung Kantor BPS Kabupaten Bengkulu Tengah"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <svg
            viewBox="0 0 240 132"
            role="img"
            aria-label="Ilustrasi Gedung Kantor BPS Kabupaten Bengkulu Tengah"
            className="h-full w-full"
          >
            <defs>
              <linearGradient id="bpsSky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#8CC4ED" />
                <stop offset="70%" stopColor="#DDF0FC" />
                <stop offset="100%" stopColor="#F2F8FD" />
              </linearGradient>
              <linearGradient id="bpsFacade" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="100%" stopColor="#D7E4F2" />
              </linearGradient>
            </defs>
            <rect width="240" height="132" fill="url(#bpsSky)" />
            {/* Awan lembut */}
            <ellipse cx="48" cy="28" rx="28" ry="8" fill="#FFFFFF" fillOpacity="0.7" />
            <ellipse cx="185" cy="24" rx="34" ry="9" fill="#FFFFFF" fillOpacity="0.6" />
            {/* Halaman & jalan */}
            <rect x="0" y="106" width="240" height="26" fill="#B8C7D6" />
            <path d="M0,106 Q60,100 120,108 L120,132 L0,132 Z" fill="#5CA35C" />
            {/* Tiang & Bendera Merah Putih */}
            <rect x="44" y="34" width="2.5" height="76" fill="#E2E8F0" />
            <path d="M46.5,36 Q57,33 67,38 L67,45 Q57,41 46.5,44 Z" fill="#D63B3B" />
            <path d="M46.5,44 Q57,41 67,45 L67,52 Q57,48 46.5,51 Z" fill="#FFFFFF" />
            {/* Gedung utama BPS */}
            <polygon points="88,46 196,26 196,112 88,112" fill="url(#bpsFacade)" stroke="#9BB5D1" strokeWidth="1" />
            <polygon points="196,26 232,38 232,112 196,112" fill="#BDD0E4" stroke="#9BB5D1" strokeWidth="1" />
            {/* Atap & aksen Navy */}
            <polygon points="84,46 196,22 236,36 232,42 196,30 88,51" fill="#193F70" />
            {/* Kaca jendela */}
            <rect x="102" y="56" width="22" height="14" rx="1" fill="#217B91" fillOpacity="0.75" />
            <rect x="130" y="51" width="24" height="15" rx="1" fill="#217B91" fillOpacity="0.75" />
            <rect x="160" y="45" width="24" height="16" rx="1" fill="#217B91" fillOpacity="0.75" />
            <rect x="102" y="76" width="22" height="14" rx="1" fill="#193F70" fillOpacity="0.75" />
            <rect x="130" y="73" width="24" height="15" rx="1" fill="#193F70" fillOpacity="0.75" />
            <rect x="160" y="69" width="24" height="16" rx="1" fill="#193F70" fillOpacity="0.75" />
            {/* Pintu masuk & kanopi */}
            <rect x="128" y="94" width="32" height="18" fill="#193F70" />
            <rect x="122" y="91" width="44" height="4" fill="#F5BD4D" />
            {/* Logo tiga warna BPS di fasad */}
            <circle cx="214" cy="60" r="8" fill="#FFFFFF" fillOpacity="0.9" />
            <path d="M209,58 Q214,54 219,58" stroke="#0093DD" strokeWidth="2.2" fill="none" />
            <path d="M209,61 Q214,57 219,61" stroke="#68B92E" strokeWidth="2.2" fill="none" />
            <path d="M209,64 Q214,60 219,64" stroke="#EB891B" strokeWidth="2.2" fill="none" />
            {/* Pohon & taman */}
            <circle cx="22" cy="96" r="14" fill="#39AD82" />
            <circle cx="36" cy="102" r="10" fill="#2E8E68" />
            <circle cx="78" cy="103" r="9" fill="#39AD82" />
          </svg>
        )}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0F2C59]/90 via-[#0F2C59]/45 to-transparent px-3 pb-2 pt-5">
          <p className="text-[11px] font-semibold leading-tight text-white">BPS Kabupaten Bengkulu Tengah</p>
        </div>
      </div>
    </div>
  );
}

/** Tema Tera (utama): header gradasi navy-teal + sidebar navy 9 menu + gedung BPS di bawah. */
export function TeraBars(props: NavProps) {
  const { items, badges, name, role } = props;
  const [open, setOpen] = useState<"waiting" | "help" | "account" | null>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);
  const { pathname } = useLocation();
  const [confirmLogout, setConfirmLogout] = useState(false);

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
            sub ? "min-h-[38px] lg:min-h-[36px] lg:pl-9" : "min-h-[54px] lg:min-h-[42px]"
          } ${
            isActive
              ? "bg-gradient-to-r from-[#1D8FA3] to-[#2BB5C4] font-semibold text-white shadow-[0_0_16px_rgba(43,181,196,0.5)] ring-1 ring-[#67E8F9]/60 before:absolute before:inset-y-1.5 before:left-0 before:w-1 before:rounded-r before:bg-gold"
              : "font-medium text-shell-muted hover:bg-white/10 hover:text-white"
          }`
        }
      >
        <Icon name={i.icon} size={sub ? 16 : 19} />
        <span className="text-center leading-tight lg:hidden">{i.short}</span>
        <span className="hidden flex-1 truncate lg:block">{i.label}</span>
        {!!n && (
          <span
            aria-label={i.path === "/kejadian" ? `${n} insiden aktif` : `${n} menunggu audit`}
            className="absolute right-2 top-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-danger px-1.5 text-[11.5px] font-bold leading-none tabular-nums text-white shadow-sm lg:static"
          >
            {n}
          </span>
        )}
      </NavLink>
    );
  };

  return (
    <>
      <header className="no-print relative z-20 flex shrink-0 items-center gap-3 border-b-2 border-[#38BDF8]/80 bg-gradient-to-r from-[#0F2C59] via-[#193F70] to-[#1C6B82] px-3 py-2 pt-[max(8px,env(safe-area-inset-top))] text-white shadow-sm md:col-span-2 md:min-h-[68px] md:px-5">
        {/* Identitas instansi (BPS) */}
        <div className="hidden shrink-0 items-center gap-2.5 lg:flex">
          <span className="inline-flex items-center rounded-md bg-white/95 px-2 py-1 shadow-sm">
            <BpsLogo size={32} />
          </span>
          <span className="leading-tight">
            <span className="block text-[13.5px] font-bold tracking-tight text-white">Badan Pusat Statistik</span>
            <span className="block text-[12.5px] font-medium text-white/85">Kabupaten Bengkulu Tengah</span>
          </span>
        </div>
        <span aria-hidden="true" className="hidden h-9 w-px shrink-0 bg-white/30 lg:block" />

        {/* Identitas produk (TERA Benteng) */}
        <Link to="/beranda" aria-label="TERA Benteng, Dashboard" className="flex min-h-[44px] min-w-0 items-center gap-2.5 focus-visible:outline-white">
          <AppLogo size={36} clearSpace />
          <span className="min-w-0 leading-tight">
            <span className="block truncate font-head text-[20px] font-bold tracking-tight">
              <span className="text-white">TERA </span>
              <span className="italic text-gold">Benteng</span>
            </span>
            <span className="hidden truncate text-[12px] text-white/85 sm:block">Aplikasi Monitoring Alih Daya</span>
          </span>
        </Link>

        {/* Tagline tengah */}
        <p className="mx-auto hidden border-l border-white/30 pl-4 text-[13.5px] italic tracking-wide text-white/90 xl:block">
          Terpadu &bull; Evaluatif &bull; Responsif &bull; Akuntabel
        </p>

        {/* Kanan: Notifikasi, Bantuan, Profil */}
        <div className="ml-auto flex shrink-0 items-center gap-1.5 md:gap-2 xl:ml-0">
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
                <span className="absolute right-1 top-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-danger px-1 text-[11px] font-bold leading-none tabular-nums text-white shadow">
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
              className="grid h-11 w-11 cursor-pointer place-items-center rounded-full hover:bg-white/15 focus-visible:outline-white"
            >
              <Icon name="help" size={22} />
            </button>
            {open === "help" && (
              <Popover className="right-0 top-[calc(100%+6px)]" onClose={close}>
                <div className="space-y-1 px-4 py-3 text-sm">
                  <p className="font-semibold">Bantuan TERA Benteng</p>
                  <p className="text-muted">Hubungi Administrator TERA Benteng di BPS Kabupaten Bengkulu Tengah bila ada kendala akun atau data.</p>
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
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gold text-sm font-bold text-shell ring-2 ring-white/40">
                {initials(name)}
              </span>
              <span className="hidden max-w-[170px] leading-tight md:block">
                <span className="block truncate text-[13.5px] font-semibold text-white">{name}</span>
                <span className="block text-[12px] text-white/80">{role}</span>
              </span>
              <Icon name="chevronDown" size={18} className="hidden text-white/85 md:block" />
            </button>
            {open === "account" && (
              <Popover className="right-0 top-[calc(100%+6px)]" onClose={close}>
                <Account name={name} role={role} onRequestLogout={() => { setOpen(null); setConfirmLogout(true); }} />
              </Popover>
            )}
          </div>
        </div>
      </header>

      <aside className="no-print hidden w-[84px] shrink-0 flex-col overflow-y-auto bg-gradient-to-b from-[#11315E] via-[#193F70] to-[#13345F] text-white md:flex lg:w-[238px]">
        <nav aria-label="Menu utama" className="flex-1 space-y-1 px-1.5 py-3 lg:px-3">
          {main.map((i) => link(i))}
          {subs.length > 0 && (
            <div className="mt-1.5 space-y-0.5 border-t border-white/15 pt-2">
              <p className="hidden px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-shell-muted/80 lg:block">Lainnya</p>
              {subs.map((i) => link(i, true))}
            </div>
          )}
        </nav>
        <SidebarBuildingCard />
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
