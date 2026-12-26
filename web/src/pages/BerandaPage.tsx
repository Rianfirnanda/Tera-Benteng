import { Link } from "react-router-dom";
import { collection, query, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useTheme } from "../lib/theme";
import { useCollection } from "../lib/hooks/useCollection";
import {
  COLLECTIONS,
  type AttendanceLogDoc,
  type CheckpointDoc,
  type ExecutionLogDoc,
  type IncidentTicketDoc,
  type UserProfileDoc,
} from "../lib/types";
import { formatDateKey, millis, toDateKey } from "../utils/date";
import { Empty, Notice, PageHeader, VerificationChip, divisionLabel } from "../components/ui";

function Stat({ label, value, to, alert, tint }: { label: string; value: string; to: string; alert?: boolean; tint: string }) {
  const [theme] = useTheme();
  if (theme === "klasik") {
    return (
      <Link to={to} className={`block rounded-md p-4 text-white hover:opacity-95 ${tint}`}>
        <div className="text-xs font-medium text-white/85">{label}</div>
        <div className="mt-1 text-[28px] font-bold leading-8 tabular-nums">{value}</div>
      </Link>
    );
  }
  return (
    <Link to={to} className={`card block hover:border-primary ${alert ? "!border-danger" : ""}`}>
      <div className="text-sm text-muted">{label}</div>
      <div className={`mt-1 text-3xl font-bold tabular-nums ${alert ? "text-danger" : ""}`}>{value}</div>
    </Link>
  );
}

export default function BerandaPage() {
  const { role } = useAuth();
  const today = toDateKey();
  const users = useCollection<UserProfileDoc>(() => collection(db, COLLECTIONS.users), []);
  const checkpoints = useCollection<CheckpointDoc>(() => collection(db, COLLECTIONS.checkpoints), []);
  const attendance = useCollection<AttendanceLogDoc>(
    () => query(collection(db, COLLECTIONS.attendanceLogs), where("dateKey", "==", today)),
    [today],
  );
  const reports = useCollection<ExecutionLogDoc>(
    () => query(collection(db, COLLECTIONS.executionLogs), where("dateKey", "==", today)),
    [today],
  );
  const pending = useCollection<ExecutionLogDoc>(
    () => query(collection(db, COLLECTIONS.executionLogs), where("verificationStatus", "==", "PENDING")),
    [],
  );
  const incidents = useCollection<IncidentTicketDoc>(
    () => query(collection(db, COLLECTIONS.incidentTickets), where("resolved", "==", false)),
    [],
  );

  const officers = users.data
    .filter((u) => u.role === "OFFICER" && u.status === "ACTIVE")
    .sort((a, b) => a.divisi.localeCompare(b.divisi) || a.nama.localeCompare(b.nama));
  const waiting = users.data.filter((u) => u.status === "PENDING");
  const present = new Map(attendance.data.map((a) => [a.userId, a]));
  const served = new Set(reports.data.filter((r) => r.verificationStatus !== "REJECTED").map((r) => r.checkpointId));
  const servedCount = checkpoints.data.filter((c) => served.has(c.id)).length;
  const latest = [...reports.data].sort((a, b) => millis(b.createdAt) - millis(a.createdAt)).slice(0, 8);
  const sos = incidents.data.filter((i) => i.priority === "SOS");
  const all = [users, checkpoints, attendance, reports, pending, incidents];
  const loading = all.some((c) => c.loading);
  const n = (v: string) => (loading ? "–" : v);

  return (
    <div className="space-y-5">
      <div>
        <PageHeader title="Hari ini" />
        <p className="text-muted">{formatDateKey(today, { weekday: "long", month: "long", year: "numeric" })}</p>
      </div>

      {all.some((c) => c.error) && <Notice tone="warning">Sebagian data gagal dimuat. Muat ulang halaman.</Notice>}
      {sos.map((i) => (
        <Link key={i.id} to="/kejadian" className="block rounded-md bg-danger px-4 py-3 font-semibold text-white">
          DARURAT: {i.title} di {i.location} ({i.pelaporNama})
        </Link>
      ))}
      {role === "MANAGER" && waiting.length > 0 && (
        <Link to="/petugas" className="block rounded-md bg-warning-container px-4 py-3 text-sm font-semibold text-warning-text">
          {waiting.length} petugas baru menunggu persetujuan
        </Link>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat tint="bg-primary" label="Petugas hadir" value={n(`${officers.filter((o) => present.has(o.id)).length} / ${officers.length}`)} to={role === "MANAGER" ? "/petugas" : "/rekap"} />
        <Stat tint="bg-success" label="Titik sudah dikerjakan" value={n(`${servedCount} / ${checkpoints.data.length}`)} to="/laporan-tugas" />
        <Stat tint="bg-warning" label="Laporan perlu dicek" value={n(String(pending.data.length))} to="/laporan-tugas" />
        <Stat tint="bg-danger" label="Kejadian belum selesai" value={n(String(incidents.data.length))} to="/kejadian" alert={incidents.data.length > 0} />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <section className="card overflow-x-auto !p-0">
          <h2 className="px-4 pt-4">Kehadiran</h2>
          <table className="table-flat">
            <thead>
              <tr><th>Nama</th><th>Masuk</th><th>Pulang</th><th className="text-right">Tugas dikirim</th></tr>
            </thead>
            <tbody>
              {officers.map((o) => {
                const a = present.get(o.id);
                return (
                  <tr key={o.id}>
                    <td>
                      <div className="font-semibold">{o.nama}</div>
                      <div className="text-xs text-muted">{divisionLabel(o.divisi)}</div>
                    </td>
                    <td className="tabular-nums">{a ? a.checkInTimeLabel : <span className="text-muted">Belum absen</span>}</td>
                    <td className="tabular-nums">{a?.checkOutTimeLabel ?? "–"}</td>
                    <td className="text-right tabular-nums">{reports.data.filter((r) => r.userId === o.id).length}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!loading && officers.length === 0 && <Empty>Belum ada petugas aktif.</Empty>}
        </section>

        <section className="card !p-0">
          <h2 className="px-4 pt-4">Laporan terbaru</h2>
          <ul className="mt-2 divide-y divide-outline-variant">
            {latest.map((r) => (
              <li key={r.id}>
                <Link to={`/laporan-tugas?id=${r.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-canvas">
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{r.locationName}</div>
                    <div className="truncate text-xs text-muted">{r.userName}, {r.timeLabel}</div>
                  </div>
                  <VerificationChip status={r.verificationStatus} />
                </Link>
              </li>
            ))}
          </ul>
          {!loading && latest.length === 0 && <Empty>Belum ada laporan hari ini.</Empty>}
        </section>
      </div>
    </div>
  );
}
