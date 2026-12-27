import { Link } from "react-router-dom";
import type { CheckpointDoc, ExecutionLogDoc, VerificationStatus, WithId } from "../lib/types";
import { clock } from "../utils/date";
import Icon, { type IconName } from "./Icon";
import { ColNumbers, Source, StatusChip, divisionLabel, type Tone } from "./ui";

export type Point = WithId<CheckpointDoc>;
export type Report = WithId<ExecutionLogDoc>;

// Bentuk ikonnya berbeda, supaya terbaca tanpa membedakan warna.
export const MARK: Record<VerificationStatus, { label: string; icon: IconName; tone: Tone }> = {
  APPROVED: { label: "Diterima", icon: "tick", tone: "success" },
  PENDING: { label: "Perlu dicek", icon: "eye", tone: "warning" },
  REJECTED: { label: "Diminta ulang", icon: "redo", tone: "danger" },
};
export const NONE = { label: "Belum dikerjakan", icon: "error" as IconName, tone: "danger" as Tone };

/** Jam satu laporan; ditekan untuk membuka fotonya. */
function Time({ report }: { report: Report }) {
  const m = MARK[report.verificationStatus];
  const text = `${report.locationName}, ${clock(report.timeLabel)}, ${report.userName}: ${m.label}`;
  return (
    <Link to={`/laporan-tugas?id=${report.id}`} title={text} aria-label={text} className={`status status-${m.tone} min-h-[44px] min-w-[44px] underline-offset-2 hover:underline @2xl:min-h-[28px] @2xl:min-w-0`}>
      <Icon name={m.icon} size={16} className="shrink-0" />
      {clock(report.timeLabel)}
    </Link>
  );
}

/** Titik per unit beserta laporan hari ini dan hasil terakhirnya. */
export function groupPoints(points: Point[], reports: Report[]) {
  const byPoint = new Map<string, Report[]>();
  for (const r of [...reports].sort((a, b) => a.timeLabel.localeCompare(b.timeLabel)))
    byPoint.set(r.checkpointId, [...(byPoint.get(r.checkpointId) ?? []), r]);
  return (["CLEANING", "SECURITY"] as const)
    .map((division) => ({
      division,
      rows: points.filter((p) => p.division === division).sort((a, b) => a.routeOrder - b.routeOrder).map((point) => {
        const done = byPoint.get(point.id) ?? [];
        const last = done.filter((r) => r.verificationStatus !== "REJECTED").pop();
        const result = last ? MARK[last.verificationStatus] : done.length ? MARK.REJECTED : NONE;
        return { point, done, result, latest: last ?? done[done.length - 1] };
      }),
    }))
    .filter((g) => g.rows.length > 0);
}

/** Titik yang dikerjakan hari ini: satu baris per titik, lengkap dengan semua jam laporannya. */
export default function PointsTable({ points, reports }: { points: Point[]; reports: Report[] }) {
  const groups = groupPoints(points, reports);
  const shown = groups.flatMap((g) => g.rows.flatMap((r) => r.done));

  return (
    <>
      <table className="table-flat hidden @2xl:table">
        <caption className="sr-only">Titik yang dikerjakan hari ini</caption>
        <thead>
          <tr><th scope="col">Titik</th><th scope="col">Petugas terakhir</th><th scope="col" className="w-[30%]">Jam laporan</th><th scope="col" className="text-right">Jumlah</th><th scope="col">Hasil</th></tr>
          <ColNumbers n={5} />
        </thead>
        {groups.map(({ division: d, rows }) => (
          <tbody key={d}>
            <tr className="group"><th scope="rowgroup" colSpan={5}>{divisionLabel(d)}</th></tr>
            {rows.map(({ point: p, done, result, latest }) => {
              return (
                <tr key={p.id}>
                  <th scope="row" className="min-w-[130px]">
                    <span className="block font-semibold leading-5">{p.title}</span>
                    <span className="block text-sm text-muted">{p.area}</span>
                  </th>
                  <td>{latest?.userName ?? "–"}</td>
                  <td><div className="flex flex-wrap gap-x-3">{done.length ? done.map((r) => <Time key={r.id} report={r} />) : "–"}</div></td>
                  <td className="text-right tabular-nums">{done.length}</td>
                  <td><StatusChip label={result.label} icon={result.icon} tone={result.tone} /></td>
                </tr>
              );
            })}
          </tbody>
        ))}
        <tfoot>
          <tr>
            <th scope="row" colSpan={3}>Jumlah</th>
            <td className="text-right tabular-nums">{shown.length}</td>
            <td className="tabular-nums">{shown.filter((r) => r.verificationStatus === "APPROVED").length} diterima</td>
          </tr>
        </tfoot>
      </table>

      <div className="@2xl:hidden">
        {groups.map(({ division: d, rows }) => (
          <section key={d}>
            <h3 className="border-y border-outline-variant bg-surface-2 px-4 py-2 text-sm font-bold text-shell">{divisionLabel(d)}</h3>
            <ul className="divide-y divide-outline-variant">
              {rows.map(({ point: p, done, result }) => {
                return (
                  <li key={p.id} className="px-4 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-semibold">{p.title}</div>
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
      <Source>pindaian QR petugas (tekan jam untuk melihat foto)</Source>
    </>
  );
}
