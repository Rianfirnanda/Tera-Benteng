import { Link } from "react-router-dom";
import type { CheckpointDoc, ExecutionLogDoc, VerificationStatus, WithId } from "../lib/types";
import Icon, { type IconName } from "./Icon";
import { divisionLabel } from "./ui";

type Point = WithId<CheckpointDoc>;
type Report = WithId<ExecutionLogDoc>;

// Bentuk ikonnya berbeda, supaya terbaca tanpa membedakan warna.
const MARK: Record<VerificationStatus, { label: string; icon: IconName; cls: string }> = {
  APPROVED: { label: "Diterima", icon: "tick", cls: "bg-success text-white" },
  PENDING: { label: "Perlu dicek", icon: "eye", cls: "bg-warning text-ink" },
  REJECTED: { label: "Diminta ulang", icon: "redo", cls: "border-2 border-danger bg-surface text-danger" },
};

const hourOf = (r: Report) => Number(r.timeLabel.slice(0, 2));
const clock = (label: string) => label.replace(/\s*WIB$/, "");

function Mark({ report }: { report: Report }) {
  const m = MARK[report.verificationStatus];
  const text = `${report.locationName}, ${clock(report.timeLabel)}, ${report.userName}: ${m.label}`;
  return (
    <Link to={`/laporan-tugas?id=${report.id}`} title={text} aria-label={text} className={`grid h-7 w-7 place-items-center rounded-sm hover:opacity-80 ${m.cls}`}>
      <Icon name={m.icon} size={16} />
    </Link>
  );
}

/** Lembar kontrol hari ini: baris = titik, kolom = jam, tanda = laporan masuk. */
export default function ControlSheet({ points, reports }: { points: Point[]; reports: Report[] }) {
  const byPoint = new Map<string, Report[]>();
  for (const r of [...reports].sort((a, b) => a.timeLabel.localeCompare(b.timeLabel)))
    byPoint.set(r.checkpointId, [...(byPoint.get(r.checkpointId) ?? []), r]);

  const now = Number(new Date().toLocaleString("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", hour12: false }));
  const used = reports.map(hourOf).filter(Number.isFinite);
  const first = Math.min(6, ...used);
  const last = Math.max(16, ...used);
  const hours = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  const groups = (["CLEANING", "SECURITY"] as const)
    .map((d) => ({ d, list: points.filter((p) => p.division === d).sort((a, b) => a.routeOrder - b.routeOrder) }))
    .filter((g) => g.list.length > 0);
  const lastTime = (p: Point) => {
    const ok = (byPoint.get(p.id) ?? []).filter((r) => r.verificationStatus !== "REJECTED").pop();
    return ok ? <span className="tabular-nums">{clock(ok.timeLabel)}</span> : <span className="font-semibold text-warning-text">Belum</span>;
  };

  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="sheet">
          <thead>
            <tr>
              <th scope="col" className="pr-3">Titik</th>
              {hours.map((h) => (
                <th key={h} scope="col" className={`slot ${h === now ? "slot-now" : ""}`}>{String(h).padStart(2, "0")}</th>
              ))}
              <th scope="col" className="w-24 border-l pr-2 text-right">Terakhir</th>
            </tr>
          </thead>
          {groups.map(({ d, list }) => (
            <tbody key={d}>
              <tr><th scope="rowgroup" colSpan={hours.length + 2} className="bg-surface-2 px-2 py-1.5 font-semibold">{divisionLabel(d)}</th></tr>
              {list.map((p) => (
                <tr key={p.id}>
                  <th scope="row" className="py-1.5 pl-2 pr-3 font-normal">
                    <span className="block font-semibold leading-5">{p.title}</span>
                    <span className="block text-muted">{p.area}</span>
                  </th>
                  {hours.map((h) => (
                    <td key={h} className={`slot ${h === now ? "slot-now" : ""}`}>
                      <div className="flex flex-wrap justify-center gap-0.5 p-0.5">
                        {(byPoint.get(p.id) ?? []).filter((r) => hourOf(r) === h).map((r) => <Mark key={r.id} report={r} />)}
                      </div>
                    </td>
                  ))}
                  <td className="border-l pl-3 pr-2 text-right">{lastTime(p)}</td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>

      <div className="md:hidden">
        {groups.map(({ d, list }) => (
          <section key={d}>
            <h3 className="bg-surface-2 px-2 py-1.5 text-sm font-semibold">{divisionLabel(d)}</h3>
            <ul className="divide-y divide-outline-variant">
              {list.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 px-2 py-2.5">
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{p.title}</div>
                    <div className="truncate text-sm text-muted">{p.area}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 text-sm">
                    <span className="flex gap-1">{(byPoint.get(p.id) ?? []).slice(-3).map((r) => <Mark key={r.id} report={r} />)}</span>
                    <span className="w-12 text-right">{lastTime(p)}</span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
        {Object.values(MARK).map((m) => (
          <li key={m.label} className="flex items-center gap-2">
            <span className={`grid h-5 w-5 place-items-center rounded-sm ${m.cls}`}><Icon name={m.icon} size={12} /></span>
            {m.label}
          </li>
        ))}
      </ul>
    </>
  );
}
