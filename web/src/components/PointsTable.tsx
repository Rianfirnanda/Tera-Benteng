import { Link } from "react-router-dom";
import type { CheckpointDoc, ExecutionLogDoc, VerificationStatus, WithId } from "../lib/types";
import { clock } from "../utils/date";
import Icon, { type IconName } from "./Icon";
import { ColNumbers, Source, StatusChip, divisionLabel, type Tone } from "./ui";

type Point = WithId<CheckpointDoc>;
type Report = WithId<ExecutionLogDoc>;

// Bentuk ikonnya berbeda, supaya terbaca tanpa membedakan warna.
const MARK: Record<VerificationStatus, { label: string; icon: IconName; tone: Tone }> = {
  APPROVED: { label: "Diterima", icon: "tick", tone: "success" },
  PENDING: { label: "Perlu dicek", icon: "eye", tone: "warning" },
  REJECTED: { label: "Diminta ulang", icon: "redo", tone: "danger" },
};
const NONE = { label: "Belum dikerjakan", icon: "error" as IconName, tone: "danger" as Tone };

/** Jam satu laporan; ditekan untuk membuka fotonya. */
function Time({ report }: { report: Report }) {
  const m = MARK[report.verificationStatus];
  const text = `${report.locationName}, ${clock(report.timeLabel)}, ${report.userName}: ${m.label}`;
  return (
    <Link to={`/laporan-tugas?id=${report.id}`} title={text} aria-label={text} className={`status status-${m.tone} min-h-[44px] min-w-[44px] underline-offset-2 hover:underline md:min-h-[28px] md:min-w-0`}>
      <Icon name={m.icon} size={14} className="shrink-0" />
      {clock(report.timeLabel)}
    </Link>
  );
}

/** Titik yang dikerjakan hari ini: satu baris per titik, lengkap dengan semua jam laporannya. */
export default function PointsTable({ points, reports }: { points: Point[]; reports: Report[] }) {
  const byPoint = new Map<string, Report[]>();
  for (const r of [...reports].sort((a, b) => a.timeLabel.localeCompare(b.timeLabel)))
    byPoint.set(r.checkpointId, [...(byPoint.get(r.checkpointId) ?? []), r]);

  const groups = (["CLEANING", "SECURITY"] as const)
    .map((d) => ({ d, list: points.filter((p) => p.division === d).sort((a, b) => a.routeOrder - b.routeOrder) }))
    .filter((g) => g.list.length > 0);
  const rows = (p: Point) => {
    const list = byPoint.get(p.id) ?? [];
    const last = list.filter((r) => r.verificationStatus !== "REJECTED").pop();
    const result = last ? MARK[last.verificationStatus] : list.length ? MARK.REJECTED : NONE;
    return { list, result, officer: (last ?? list[list.length - 1])?.userName };
  };
  const shown = points.flatMap((p) => byPoint.get(p.id) ?? []);

  return (
    <>
      <table className="table-flat hidden md:table">
        <thead>
          <tr><th scope="col">Titik</th><th scope="col">Petugas terakhir</th><th scope="col">Jam laporan</th><th scope="col" className="text-right">Jumlah</th><th scope="col">Hasil</th></tr>
          <ColNumbers n={5} />
        </thead>
        {groups.map(({ d, list }) => (
          <tbody key={d}>
            <tr className="group"><th scope="rowgroup" colSpan={5}>{divisionLabel(d)}</th></tr>
            {list.map((p) => {
              const { list: done, result, officer } = rows(p);
              return (
                <tr key={p.id}>
                  <th scope="row" className="min-w-[150px]">
                    <span className="block font-bold leading-5">{p.title}</span>
                    <span className="block text-sm text-muted">{p.area}</span>
                  </th>
                  <td>{officer ?? "–"}</td>
                  <td><div className="flex flex-wrap gap-x-3">{done.length ? done.map((r) => <Time key={r.id} report={r} />) : "–"}</div></td>
                  <td className="text-right">{done.length}</td>
                  <td><StatusChip label={result.label} icon={result.icon} tone={result.tone} /></td>
                </tr>
              );
            })}
          </tbody>
        ))}
        <tfoot>
          <tr>
            <th scope="row" colSpan={3}>Jumlah</th>
            <td className="text-right">{shown.length}</td>
            <td>{shown.filter((r) => r.verificationStatus === "APPROVED").length} diterima</td>
          </tr>
        </tfoot>
      </table>

      <div className="md:hidden">
        {groups.map(({ d, list }) => (
          <section key={d}>
            <h3 className="border-y border-outline-variant bg-surface-2 px-4 py-2 text-sm font-extrabold text-shell">{divisionLabel(d)}</h3>
            <ul className="divide-y divide-outline-variant">
              {list.map((p) => {
                const { list: done, result } = rows(p);
                return (
                  <li key={p.id} className="px-4 py-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-bold">{p.title}</div>
                        <div className="text-sm text-muted">{p.area}</div>
                      </div>
                      <StatusChip label={result.label} icon={result.icon} tone={result.tone} />
                    </div>
                    {done.length > 0 && <div className="flex flex-wrap gap-x-5">{done.map((r) => <Time key={r.id} report={r} />)}</div>}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      <Source>pindaian QR petugas. Tekan jam untuk melihat fotonya.</Source>
    </>
  );
}
