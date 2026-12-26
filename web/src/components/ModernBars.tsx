import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import type { NavItem } from "../nav";
import type { Theme } from "../lib/theme";
import Icon from "./Icon";
import { BpsLogo } from "./ui";

interface Props {
  items: NavItem[];
  badges: Record<string, number>;
  name: string;
  role: string;
  onTheme: (t: Theme) => void;
  onLogout: () => void;
}

const Count = ({ n, urgent }: { n?: number; urgent: boolean }) =>
  n ? <span className={`min-w-[22px] rounded-sm px-1 text-center text-sm font-bold leading-[22px] ${urgent ? "bg-danger text-white" : "bg-warning text-ink"}`}>{n}</span> : null;

function Dropdown({ label, active, children }: { label: string; active?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative flex self-stretch">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={`top-tab ${active ? "top-tab-on" : ""}`}>
        <span className="max-w-[150px] truncate">{label}</span>
        <Icon name="chevron" size={18} />
      </button>
      {open && <div className="absolute right-0 top-full z-30 w-60 rounded-b border border-t-0 border-outline bg-surface py-1 text-ink">{children}</div>}
    </div>
  );
}

const MENU_ROW = "flex min-h-[48px] w-full items-center gap-3 px-4 text-left hover:bg-surface-2";

/** Menu tema Modern: bilah atas di laptop, bilah bawah di HP. */
export function ModernBars({ items, badges, name, role, onTheme, onLogout }: Props) {
  const { pathname } = useLocation();
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [pathname]);

  const daily = items.filter((i) => i.group === "Harian");
  const manage = items.filter((i) => i.group === "Kelola");
  const onPhone = daily.slice(0, 4);
  const rest = [...daily.slice(4), ...manage];
  const row = (i: NavItem) => (
    <NavLink key={i.path} to={i.path} className={({ isActive }) => `${MENU_ROW} ${isActive ? "font-semibold text-primary" : ""}`}>
      <Icon name={i.icon} size={20} />{i.label}
    </NavLink>
  );
  const account = (
    <>
      <button type="button" className={MENU_ROW} onClick={() => onTheme("klasik")}>Pakai tampilan Klasik</button>
      <button type="button" className={MENU_ROW} onClick={() => window.confirm("Keluar dari akun ini?") && onLogout()}>Keluar</button>
    </>
  );

  return (
    <>
      <header className="no-print shrink-0 bg-primary px-4 text-white lg:px-6">
        <div className="mx-auto flex w-full max-w-[1360px] items-center gap-6 lg:h-16 lg:items-stretch">
        <Link to="/beranda" className="flex items-center gap-3 py-2 lg:h-[52px] lg:self-end">
          <span className="grid h-9 w-9 place-items-center rounded-sm bg-white"><BpsLogo size={24} /></span>
          <span className="font-head font-medium lg:hidden xl:inline">Tera Benteng</span>
        </Link>
        <nav aria-label="Menu utama" className="hidden flex-1 items-end gap-1 lg:flex">
          {daily.map((i) => (
            <NavLink key={i.path} to={i.path} className={({ isActive }) => `top-tab ${isActive ? "top-tab-on" : ""}`}>
              {i.label}<Count n={badges[i.path]} urgent={i.path === "/kejadian"} />
            </NavLink>
          ))}
          <Dropdown label="Kelola" active={manage.some((i) => i.path === pathname)}>{manage.map(row)}</Dropdown>
        </nav>
        <div className="hidden items-end lg:flex">
          <Dropdown label={name.split(" ")[0] || role}>
            <div className="border-b border-outline-variant px-4 py-2"><div className="font-semibold">{name}</div><div className="text-sm text-muted">{role}</div></div>
            {account}
          </Dropdown>
        </div>
        </div>
      </header>

      {more && (
        <div className="fixed inset-0 z-30 flex flex-col justify-end lg:hidden">
          <button type="button" aria-label="Tutup menu" className="flex-1 bg-ink/50" onClick={() => setMore(false)} />
          <div className="max-h-[75dvh] overflow-y-auto rounded-t-lg bg-surface pb-[72px] pt-2">
            {rest.map(row)}
            <div className="mt-1 border-t border-outline-variant pt-1">{account}</div>
          </div>
        </div>
      )}
      <nav aria-label="Menu" className="no-print relative z-40 order-last flex shrink-0 border-t border-outline bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        {onPhone.map((i) => (
          <NavLink key={i.path} to={i.path} className={({ isActive }) => `phone-tab ${isActive && !more ? "phone-tab-on" : ""}`}>
            <span className="relative"><Icon name={i.icon} size={24} /><span className="absolute -right-4 -top-2"><Count n={badges[i.path]} urgent={i.path === "/kejadian"} /></span></span>
            {i.label.split(" ")[0] === "Buku" ? "Tamu" : i.label.split(" ")[0]}
          </NavLink>
        ))}
        <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className={`phone-tab ${more || rest.some((i) => i.path === pathname) ? "phone-tab-on" : ""}`}>
          <Icon name="menu" size={24} />Lainnya
        </button>
      </nav>
    </>
  );
}
