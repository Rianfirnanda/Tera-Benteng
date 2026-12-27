import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import type { NavItem } from "../nav";
import type { Theme } from "../lib/theme";
import Icon from "./Icon";
import { BpsLogo, Tricolor } from "./ui";

interface Props {
  items: NavItem[];
  badges: Record<string, number>;
  name: string;
  role: string;
  onTheme: (t: Theme) => void;
  onLogout: () => void;
}

const Count = ({ n, urgent }: { n?: number; urgent: boolean }) =>
  n ? <span className={`min-w-[22px] rounded-sm px-1 text-center text-[13px] font-extrabold leading-[20px] ${urgent ? "bg-danger text-white" : "bg-warning text-ink"}`}>{n}</span> : null;

const Brand = () => (
  <Link to="/beranda" className="flex items-center gap-3 focus-visible:outline-white">
    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-sm bg-white"><BpsLogo size={28} /></span>
    <span className="leading-tight">
      <span className="block text-lg font-extrabold [font-stretch:112%]">Tera Benteng</span>
      <span className="block text-[13px] text-shell-muted">BPS Bengkulu Tengah</span>
    </span>
  </Link>
);

const RAIL_LINK = "flex min-h-[44px] items-center gap-3 px-5 focus-visible:-outline-offset-2 focus-visible:outline-white";
const SHEET_ROW = "flex min-h-[48px] w-full items-center gap-3 px-4 text-left hover:bg-surface-2";

/** Menu tema Modern: rel samping di laptop; kepala dan bilah bawah di HP. */
export function ModernBars({ items, badges, name, role, onTheme, onLogout }: Props) {
  const { pathname } = useLocation();
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [pathname]);

  const daily = items.filter((i) => i.group === "Harian");
  const manage = items.filter((i) => i.group === "Kelola");
  const onPhone = daily.slice(0, 4);
  const rest = [...daily.slice(4), ...manage];
  const logout = () => window.confirm("Keluar dari akun ini?") && onLogout();

  const railLink = (i: NavItem) => (
    <NavLink key={i.path} to={i.path} className={({ isActive }) => `${RAIL_LINK} ${isActive ? "bg-canvas font-extrabold text-shell" : "font-medium text-white hover:bg-white/10"}`}>
      <Icon name={i.icon} size={18} />
      <span className="flex-1 truncate">{i.label}</span>
      <Count n={badges[i.path]} urgent={i.path === "/kejadian"} />
    </NavLink>
  );

  return (
    <>
      <aside className="no-print hidden w-[232px] shrink-0 flex-col bg-shell text-white lg:flex">
        <div className="px-5 pt-5">
          <Brand />
          <Tricolor className="my-4" />
        </div>
        <nav aria-label="Menu utama" className="min-h-0 flex-1 overflow-y-auto">
          {daily.map(railLink)}
          <div className="px-5 pb-1 pt-4 text-[13px] font-bold text-shell-muted">Kelola</div>
          {manage.map(railLink)}
        </nav>
        <div className="border-t border-white/20 px-5 py-3 text-sm">
          <div className="truncate font-bold">{name}</div>
          <div className="text-[13px] text-shell-muted">{role}</div>
          <div className="mt-1 flex justify-between gap-2 font-semibold">
            <button type="button" onClick={() => onTheme("klasik")} className="min-h-[36px] underline-offset-4 hover:underline focus-visible:outline-white">Tampilan Klasik</button>
            <button type="button" onClick={logout} className="min-h-[36px] underline-offset-4 hover:underline focus-visible:outline-white">Keluar</button>
          </div>
        </div>
      </aside>

      <header className="no-print shrink-0 bg-shell text-white lg:hidden">
        <div className="px-4 py-2"><Brand /></div>
        <Tricolor />
      </header>

      {more && (
        <div className="fixed inset-0 z-30 flex flex-col justify-end lg:hidden">
          <button type="button" aria-label="Tutup menu" className="flex-1 bg-ink/50" onClick={() => setMore(false)} />
          <div className="max-h-[75dvh] overflow-y-auto rounded-t-lg bg-surface pb-[72px] pt-2">
            {rest.map((i) => (
              <NavLink key={i.path} to={i.path} className={({ isActive }) => `${SHEET_ROW} ${isActive ? "font-extrabold text-primary" : ""}`}>
                <Icon name={i.icon} size={20} />
                <span className="flex-1">{i.label}</span>
                <Count n={badges[i.path]} urgent={i.path === "/kejadian"} />
              </NavLink>
            ))}
            <div className="mt-1 border-t border-outline-variant pt-1">
              <div className="px-4 py-2"><div className="font-bold">{name}</div><div className="text-sm text-muted">{role}</div></div>
              <button type="button" className={SHEET_ROW} onClick={() => onTheme("klasik")}>Pakai tampilan Klasik</button>
              <button type="button" className={SHEET_ROW} onClick={logout}>Keluar</button>
            </div>
          </div>
        </div>
      )}
      <nav aria-label="Menu" className="no-print relative z-40 order-last flex shrink-0 bg-shell pb-[env(safe-area-inset-bottom)] lg:hidden">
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
