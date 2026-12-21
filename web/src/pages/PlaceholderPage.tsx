import { useLocation } from "react-router-dom";
import { NAV_ITEMS } from "../nav";
import Icon from "../components/Icon";

export default function PlaceholderPage() {
  const { pathname } = useLocation();
  const item = NAV_ITEMS.find((i) => i.path === pathname);
  return (
    <div className="card flex flex-col items-center gap-2 py-12 text-center">
      <div className="grid h-12 w-12 place-items-center rounded-full bg-primary-container text-primary">
        <Icon name={item?.icon ?? "info"} size={24} />
      </div>
      <h1>{item?.label ?? "Halaman"}</h1>
      <p className="text-sm text-muted">Modul {item?.module} belum diimplementasikan (sprint berikutnya).</p>
    </div>
  );
}
