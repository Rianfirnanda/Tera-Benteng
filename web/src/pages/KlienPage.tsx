import { useState } from "react";
import { collection } from "firebase/firestore";
import MonthlyReport, { monthName } from "../components/MonthlyReport";
import { Empty, Notice, SkeletonRows, StatusChip, divisionLabel } from "../components/ui";
import { db } from "../lib/firebase";
import { useCollection } from "../lib/hooks/useCollection";
import { COLLECTIONS, type PortalMonth, type PortalToday } from "../lib/types";
import { formatDateKey, formatDateTime, toDateKey } from "../utils/date";

/** Portal klien: hanya membaca ringkasan yang disusun server, tanpa data pribadi petugas. */
export default function KlienPage() {
  const docs = useCollection<PortalToday | PortalMonth>(() => collection(db, COLLECTIONS.clientPortal), []);
  const today = docs.data.find((d) => d.id === "today") as PortalToday | undefined;
  const months = docs.data.filter((d) => d.id !== "today").map((d) => d as PortalMonth).sort((a, b) => b.month.localeCompare(a.month));
  const [picked, setPicked] = useState("");
  const month = picked || months[0]?.month || toDateKey().slice(0, 7);

  return (
    <div className="space-y-4 @2xl:space-y-5">
      <h1>Portal Klien</h1>
      {docs.error && <Notice tone="danger">Data gagal dimuat. Muat ulang halaman.</Notice>}
      <section className="panel no-print p-4 @2xl:p-6">
        {docs.loading ? <SkeletonRows rows={3} /> : !today ? <Empty>Data hari ini belum tersedia.</Empty> : (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2>{formatDateKey(today.dateKey, { weekday: "long", month: "long", year: "numeric" })}</h2>
              <p className="text-sm text-muted">Diperbarui {formatDateTime(today.updatedAt)}</p>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="table-flat no-stack !text-sm">
                <thead><tr><th scope="col">Unit</th><th scope="col" className="text-right">Hadir</th><th scope="col" className="text-right">Titik selesai</th></tr></thead>
                <tbody className="tabular-nums">
                  {today.units.map((u) => <tr key={u.division}><th scope="row" className="!font-semibold">{divisionLabel(u.division)}</th><td className="text-right">{u.present}{u.scheduled > 0 && ` dari ${u.scheduled}`}</td><td className="text-right">{u.points > 0 ? `${u.done} dari ${u.points}` : "–"}</td></tr>)}
                </tbody>
              </table>
            </div>
            <div className="mt-5 grid gap-5 @3xl:grid-cols-2">
              <div>
                <h3 className="mb-1 font-semibold">Pekerjaan terakhir</h3>
                {today.recent.length === 0 ? <p className="text-sm text-muted">Belum ada pekerjaan hari ini.</p> : (
                  <ul className="divide-y divide-outline-variant text-sm">
                    {today.recent.map((r, i) => <li key={i} className="flex min-h-[44px] items-center gap-3 py-1.5"><span className="tabular-nums text-muted">{r.time}</span><span className="min-w-0 flex-1 break-words">{r.place}</span>{r.accepted ? <StatusChip label="Diperiksa" icon="tick" tone="success" /> : <StatusChip label="Terkirim" icon="schedule" tone="warning" />}</li>)}
                  </ul>
                )}
              </div>
              <div>
                <h3 className="mb-1 font-semibold">Insiden yang belum selesai</h3>
                {today.openIncidents.length === 0 ? <p className="text-sm text-muted">Tidak ada insiden.</p> : (
                  <ul className="divide-y divide-outline-variant text-sm">
                    {today.openIncidents.map((r, i) => <li key={i} className="flex min-h-[44px] items-center gap-3 py-1.5"><span className="min-w-0 flex-1 break-words">{r.title}<span className="block tabular-nums text-muted">{formatDateKey(r.day, { weekday: undefined })}, {r.time}</span></span>{r.handled ? <StatusChip label="Ditangani" icon="schedule" tone="warning" /> : <StatusChip label="Menunggu" icon="error" tone="danger" />}</li>)}
                  </ul>
                )}
              </div>
            </div>
          </>
        )}
      </section>
      {months.length > 1 && (
        <label className="no-print block max-w-xs"><span className="label">Laporan bulan</span>
          <select className="input" value={month} onChange={(e) => setPicked(e.target.value)}>{months.map((m) => <option key={m.month} value={m.month}>{monthName(m.month)}</option>)}</select>
        </label>
      )}
      <MonthlyReport report={months.find((m) => m.month === month)} loading={docs.loading} />
    </div>
  );
}
