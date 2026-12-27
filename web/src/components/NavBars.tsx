import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import type { NavItem } from "../nav";
import { useTheme } from "../lib/theme";
import { TeraMark } from "./Fort";
import Icon from "./Icon";
import { BpsLogo, Tricolor } from "./ui";

export interface NavProps {
  items: NavItem[];
  badges: Record<string, number>;
  name: string;
  role: string;
  onLogout: () => void;
}

const Count = ({ n, path }: { n?: number; path: string }) =>
  n ? <span className={`count ${path === "/kejadian" ? "bg-danger text-white" : "bg-warning text-ink"}`}>{n}</span> : null;

/** Menu yang sedang terbuka; menutup sendiri saat pindah halaman atau menekan Esc. */
function useOpenMenu<T extends string>() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState<T | null>(null);
  useEffect(() => setOpen(null), [pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return [open, setOpen] as const;
}

function ThemeSwitch() {
  const [theme, setTheme] = useTheme();
  return (
    <div className="theme-switch" role="group" aria-label="Tampilan">
      {([["tera", "Tera"], ["bps", "BPS"]] as const).map(([value, label]) => (
        <button key={value} type="button" aria-pressed={value === theme} onClick={() => setTheme(value)}>{label}</button>
      ))}
    </div>
  );
}

const MENU_ROW = "flex min-h-[48px] w-full items-center gap-3 px-4 text-left hover:bg-surface-2 focus-visible:-outline-offset-2";

const MenuLink = ({ item, badge }: { item: NavItem; badge?: number }) => (
  <NavLink to={item.path} className={({ isActive }) => `${MENU_ROW} ${isActive ? "font-bold text-primary" : ""}`}>
    <Icon name={item.icon} size={20} />
    <span className="flex-1">{item.label}</span>
    <Count n={badge} path={item.path} />
  </NavLink>
);

function Account({ name, role, onLogout }: Pick<NavProps, "name" | "role" | "onLogout">) {
  return (
    <>
      <div className="px-4 pb-3 pt-3">
        <div className="font-bold">{name}</div>
        <div className="text-sm text-muted">{role}</div>
        <div className="mb-1.5 mt-3 text-sm text-muted">Tampilan</div>
        <ThemeSwitch />
      </div>
      <button type="button" className={`${MENU_ROW} border-t border-outline-variant`} onClick={() => window.confirm("Keluar dari akun ini?") && onLogout()}>
        <Icon name="logout" size={20} />Keluar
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

/** Bilah bawah dan lembar "Lainnya" di HP, sama untuk kedua tema. */
function PhoneNav({ items, badges, ...account }: NavProps) {
  const { pathname } = useLocation();
  const [open, setOpen] = useOpenMenu<"more">();
  const daily = items.filter((i) => i.group === "Harian").slice(0, 4);
  const rest = items.filter((i) => !daily.includes(i));
  return (
    <>
      {open && (
        <div className="fixed inset-0 z-30 flex flex-col justify-end md:hidden">
          <button type="button" aria-label="Tutup menu" className="flex-1 bg-ink/55" onClick={() => setOpen(null)} />
          <div className="sheet-up max-h-[80dvh] overflow-y-auto rounded-t-lg bg-surface pb-[calc(68px+env(safe-area-inset-bottom))] pt-2">
            {rest.map((i) => <MenuLink key={i.path} item={i} badge={badges[i.path]} />)}
            <div className="mt-1 border-t border-outline-variant"><Account {...account} /></div>
          </div>
        </div>
      )}
      <nav aria-label="Menu" className="phone-nav no-print">
        {daily.map((i) => (
          <NavLink key={i.path} to={i.path} className={({ isActive }) => `phone-tab ${isActive && !open ? "phone-tab-on" : ""}`}>
            <span className="relative">
              <Icon name={i.icon} size={24} />
              <span className="absolute -right-4 -top-2"><Count n={badges[i.path]} path={i.path} /></span>
            </span>
            {i.short}
          </NavLink>
        ))}
        <button type="button" aria-expanded={!!open} onClick={() => setOpen(open ? null : "more")} className={`phone-tab ${open || rest.some((i) => i.path === pathname) ? "phone-tab-on" : ""}`}>
          <Icon name="menu" size={24} />Lainnya
        </button>
      </nav>
    </>
  );
}

const BpsBrand = ({ compact = false }: { compact?: boolean }) => (
  <Link to="/beranda" aria-label="Tera Benteng, Beranda" className={`flex items-center gap-3 focus-visible:outline-white ${compact ? "justify-center lg:justify-start" : ""}`}>
    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-sm bg-white"><BpsLogo size={28} /></span>
    <span className={`leading-tight ${compact ? "hidden lg:block" : ""}`}>
      <span className="block text-lg font-extrabold [font-stretch:112%]">Tera Benteng</span>
      <span className="block text-[13px] text-shell-muted">BPS Bengkulu Tengah</span>
    </span>
  </Link>
);

/** Tema BPS: rel biru tua; ringkas di tablet, lengkap di laptop. */
export function BpsBars(props: NavProps) {
  const { items, badges, name, role } = props;
  const [open, setOpen] = useOpenMenu<"account">();
  const link = (i: NavItem) => (
    <NavLink
      key={i.path} to={i.path}
      className={({ isActive }) =>
        `relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 text-[13px] focus-visible:-outline-offset-2 focus-visible:outline-white lg:min-h-[44px] lg:flex-row lg:justify-start lg:gap-3 lg:px-5 lg:text-base ${
          isActive ? "bg-canvas font-extrabold text-shell" : "font-medium text-white hover:bg-white/10"
        }`
      }
    >
      <Icon name={i.icon} size={19} />
      <span className="lg:hidden">{i.short}</span>
      <span className="hidden flex-1 truncate lg:block">{i.label}</span>
      <span className="absolute right-3 top-1 lg:static"><Count n={badges[i.path]} path={i.path} /></span>
    </NavLink>
  );
  return (
    <>
      <aside className="no-print relative z-20 hidden w-[92px] shrink-0 flex-col bg-shell text-white md:flex lg:w-[232px]">
        <div className="px-3 pt-4 lg:px-5 lg:pt-5"><BpsBrand compact /><Tricolor className="my-3 lg:my-4" /></div>
        <nav aria-label="Menu utama" className="min-h-0 flex-1 overflow-y-auto">
          {items.filter((i) => i.group === "Harian").map(link)}
          <div className="mx-3 my-2 border-t border-white/25 lg:mx-5" />
          {items.filter((i) => i.group === "Kelola").map(link)}
        </nav>
        <button type="button" aria-expanded={!!open} onClick={() => setOpen(open ? null : "account")} className="flex min-h-[60px] items-center justify-center gap-3 border-t border-white/25 px-3 text-left hover:bg-white/10 focus-visible:-outline-offset-2 focus-visible:outline-white lg:justify-start lg:px-5">
          <span className="text-[13px] font-bold lg:hidden">Akun</span>
          <span className="hidden min-w-0 flex-1 lg:block">
            <span className="block truncate text-[15px] font-bold leading-5">{name}</span>
            <span className="block text-[13px] text-shell-muted">{role}</span>
          </span>
          <Icon name="chevron" size={20} className="hidden rotate-180 lg:block" />
        </button>
        {open && <Popover className="bottom-2 left-full ml-2" onClose={() => setOpen(null)}><Account {...props} /></Popover>}
      </aside>
      <header className="no-print shrink-0 bg-shell pt-[env(safe-area-inset-top)] text-white md:hidden">
        <div className="px-4 py-2"><BpsBrand /></div>
        <Tricolor />
      </header>
      <PhoneNav {...props} />
    </>
  );
}

const initials = (name: string) => name.split(/\s+/).slice(0, 2).map((w) => w[0] ?? "").join("").toUpperCase();

/** Tema Tera: menu satu baris di atas, jadi seluruh lebar layar dipakai isi. */
export function TeraBars(props: NavProps) {
  const { items, badges, name } = props;
  const { pathname } = useLocation();
  const [open, setOpen] = useOpenMenu<"manage" | "account">();
  const daily = items.filter((i) => i.group === "Harian");
  const manage = items.filter((i) => i.group === "Kelola");
  const link = (i: NavItem) => (
    <NavLink key={i.path} to={i.path} className={({ isActive }) => `top-link ${isActive ? "top-link-on" : ""}`}>
      {i.short}<Count n={badges[i.path]} path={i.path} />
    </NavLink>
  );
  return (
    <>
      <header className="no-print relative z-20 flex min-h-[56px] shrink-0 items-stretch gap-5 border-b border-outline-variant bg-surface px-4 pt-[env(safe-area-inset-top)] md:min-h-[68px] md:px-6 xl:gap-8">
        <Link to="/beranda" aria-label="Tera Benteng, Beranda" className="flex items-center gap-2.5 text-shell">
          <TeraMark />
          <span className="whitespace-nowrap text-lg font-bold tracking-[-0.01em] md:hidden lg:block">Tera Benteng</span>
        </Link>
        <nav aria-label="Menu utama" className="hidden flex-1 items-stretch gap-1 md:flex">
          {daily.map(link)}
          <span className="my-6 hidden w-px bg-outline xl:mx-2 xl:block" />
          <span className="hidden items-stretch gap-1 xl:flex">{manage.map(link)}</span>
          <span className="relative flex xl:hidden">
            <button type="button" aria-expanded={open === "manage"} onClick={() => setOpen(open === "manage" ? null : "manage")} className={`top-link ${manage.some((i) => i.path === pathname) ? "top-link-on" : ""}`}>
              Kelola<Icon name="chevron" size={18} className="-mr-1" />
            </button>
            {open === "manage" && (
              <Popover className="right-0 top-[calc(100%-4px)] lg:left-0 lg:right-auto" onClose={() => setOpen(null)}>
                {manage.map((i) => <MenuLink key={i.path} item={i} badge={badges[i.path]} />)}
              </Popover>
            )}
          </span>
        </nav>
        <div className="relative hidden items-center md:flex">
          <button type="button" aria-label={`Akun ${name}`} aria-expanded={open === "account"} onClick={() => setOpen(open === "account" ? null : "account")} className="grid h-11 w-11 place-items-center rounded bg-primary-container text-[15px] font-bold text-primary hover:bg-surface-highest">
            {initials(name)}
          </button>
          {open === "account" && <Popover className="right-0 top-[calc(100%-4px)]" onClose={() => setOpen(null)}><Account {...props} /></Popover>}
        </div>
      </header>
      <PhoneNav {...props} />
    </>
  );
}
