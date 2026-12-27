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
import { clock, formatDateKey, millis, toDateKey } from "../utils/date";
import BerandaKlasik from "../components/BerandaKlasik";
import DayTimeline from "../components/DayTimeline";
import { FortPlan, Seal } from "../components/Fort";
import Icon from "../components/Icon";
import PointsTable from "../components/PointsTable";
import { ColNumbers, Empty, Notice, SkeletonRows, Source, StatusChip, divisionLabel } from "../components/ui";

/** Satu hal yang menunggu keputusan; tidak ditampilkan kalau jumlahnya nol. */
function Waiting({ count, label, action, to }: { count: number; label: string; action: string; to: string }) {
  if (count === 0) return null;
  return (
    <Link to={to} className="group flex min-h-[80px] items-center gap-4 bg-shell px-5 py-3 text-white transition-colors duration-150 hover:bg-primary focus-visible:-outline-offset-4 focus-visible:outline-white">
      <span className="text-[44px] font-semibold leading-none tabular-nums [font-stretch:85%]">{count}</span>
      <span className="min-w-0 flex-1 font-medium leading-5">{label}</span>
      <span className="whitespace-nowrap rounded bg-white px-4 py-2 font-semibold text-shell transition-colors duration-150 group-hover:bg-primary-container">{action}</span>
    </Link>
  );
}

export default function BerandaPage() {
  const { role } = useAuth();
  const [theme] = useTheme();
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
  const latest = [...reports.data].sort((a, b) => millis(b.createdAt) - millis(a.createdAt))[0];
  const sos = incidents.data.filter((i) => i.priority === "SOS");
  const all = [users, checkpoints, attendance, reports, pending, incidents];
  const loading = all.some((c) => c.loading);

  const here = officers.filter((o) => present.has(o.id)).length;
  const home = officers.filter((o) => present.get(o.id)?.checkOutTimeLabel).length;
  const open = incidents.data.length - sos.length;
  const newOfficers = role === "MANAGER" ? waiting.length : 0;
  const nothing = !loading && incidents.data.length + pending.data.length + newOfficers === 0;
  const failed = all.some((c) => c.error) && <Notice tone="warning">Sebagian data gagal dimuat. Muat ulang halaman.</Notice>;
  const alarms = sos.map((i) => (
    <Link key={i.id} to="/kejadian" className="flex items-center gap-3 rounded-md bg-danger px-5 py-4 text-base font-semibold text-white transition-colors duration-150 hover:bg-danger-text">
      <Icon name="siren" size={20} className="shrink-0" />
      <span>Darurat: {i.title} di {i.location}, dilaporkan {i.pelaporNama}</span>
    </Link>
  ));
  const tasks = [
    { count: pending.data.length, label: "laporan perlu dicek", action: "Cek laporan", to: "/laporan-tugas" },
    { count: open, label: "kejadian belum selesai", action: "Tangani", to: "/kejadian" },
    { count: newOfficers, label: "petugas baru menunggu persetujuan", action: "Periksa", to: "/petugas" },
  ].filter((t) => t.count > 0);
  const noPoints = <Empty>Belum ada titik. <Link to="/titik-qr" className="tap text-primary underline">Tambah titik QR</Link></Empty>;

  if (theme === "klasik") {
    return (
      <BerandaKlasik
        today={today} loading={loading} officers={officers} points={checkpoints.data} reports={reports.data} attendance={attendance.data}
        incidents={incidents.data} pendingCount={pending.data.length} newOfficers={newOfficers} served={served} alerts={<>{failed}{alarms}</>}
      />
    );
  }

  if (theme === "bps") {
    const taskCols = tasks.length === 1 ? "@2xl:grid-cols-1" : tasks.length === 2 ? "@2xl:grid-cols-2" : "@2xl:grid-cols-3";
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h1>{formatDateKey(today, { weekday: "long", month: "long" })}</h1>
          {latest && <p className="text-muted tabular-nums">Laporan terakhir masuk {clock(latest.timeLabel)}</p>}
        </div>
        {failed}
        {alarms}
        {tasks.length > 0 && (
          <div className={`grid grid-cols-1 divide-y divide-white/20 overflow-hidden rounded bg-shell @2xl:divide-x @2xl:divide-y-0 ${taskCols}`}>
            {tasks.map((t) => <Waiting key={t.to} {...t} />)}
          </div>
        )}
        {nothing && <p className="status status-success !flex rounded border border-outline-variant bg-surface px-5 py-4"><Icon name="check" size={18} />Tidak ada yang menunggu Anda</p>}

        <div className="grid items-start gap-5 @5xl:grid-cols-[minmax(0,1fr)_352px]">
          <section className="panel">
            <div className="panel-title">
              <h2>Titik yang dikerjakan hari ini</h2>
              {!loading && checkpoints.data.length > 0 && <p className="text-sm text-muted tabular-nums">{servedCount} dari {checkpoints.data.length} titik sudah ada laporannya</p>}
            </div>
            {loading ? <SkeletonRows rows={6} /> : checkpoints.data.length === 0
              ? noPoints
              : <PointsTable points={checkpoints.data} reports={reports.data} />}
          </section>

          <section className="panel">
            <div className="panel-title">
              <h2>Kehadiran petugas</h2>
              {!loading && <p className="text-sm text-muted tabular-nums">{here} dari {officers.length} hadir</p>}
            </div>
            {loading ? (
              <SkeletonRows rows={5} />
            ) : (
              <table className="table-flat">
                <caption className="sr-only">Kehadiran petugas hari ini</caption>
                <thead>
                  <tr><th scope="col">Nama</th><th scope="col" className="w-20 text-right">Masuk</th><th scope="col" className="w-20 text-right">Pulang</th></tr>
                  <ColNumbers n={3} />
                </thead>
                <tbody>
                  {officers.map((o) => {
                    const a = present.get(o.id);
                    return (
                      <tr key={o.id}>
                        <th scope="row">
                          <span className="block font-semibold leading-5">{o.nama}</span>
                          <span className="block text-sm text-muted">{divisionLabel(o.divisi)}</span>
                        </th>
                        {a ? (
                          <>
                            <td className="text-right tabular-nums">{clock(a.checkInTimeLabel)}</td>
                            <td className="text-right tabular-nums">{clock(a.checkOutTimeLabel)}</td>
                          </>
                        ) : <td colSpan={2} className="text-right font-semibold text-warning-text">Belum absen</td>}
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr><th scope="row">Jumlah</th><td className="text-right tabular-nums">{here}</td><td className="text-right tabular-nums">{home}</td></tr>
                </tfoot>
              </table>
            )}
            {!loading && officers.length === 0 && <Empty>Belum ada petugas aktif</Empty>}
            <Source>absensi di aplikasi petugas</Source>
          </section>
        </div>
      </div>
    );
  }

  const left = checkpoints.data.filter((c) => !served.has(c.id)).map((c) => c.title);
  const total = checkpoints.data.length;
  return (
    <div className="space-y-4 @2xl:space-y-5">
      {failed}
      {alarms}
      <section className="relative isolate grid overflow-hidden rounded-lg bg-shell text-white @3xl:grid-cols-[minmax(0,1fr)_minmax(320px,400px)]">
        <FortPlan className="pointer-events-none absolute -right-28 -top-24 -z-10 w-[420px] text-primary @3xl:-top-36 @3xl:left-[30%] @3xl:right-auto @3xl:w-[620px]" />
        <div className="flex flex-col justify-between gap-6 p-5 @2xl:p-6 @5xl:p-8">
          <h1 className="!text-lg !font-medium !leading-6 !tracking-normal text-shell-muted">{formatDateKey(today, { weekday: "long", month: "long" })}</h1>
          <div>
            <p className="max-w-[15ch] text-[34px] font-semibold leading-[1.08] tracking-[-0.025em] [text-wrap:balance] tabular-nums @2xl:text-[44px] @5xl:text-[56px]">
              {loading ? "Memuat..." : total === 0 ? "Belum ada titik tugas" : left.length === 0 ? "Semua titik sudah dikerjakan" : `${servedCount} dari ${total} titik sudah dikerjakan`}
            </p>
            {!loading && left.length > 0 && left.length < total && (
              <p className="mt-3 max-w-[60ch] text-shell-muted">Belum: {left.slice(0, 3).join(", ")}{left.length > 3 && ` dan ${left.length - 3} lainnya`}</p>
            )}
          </div>
        </div>
        <div className="flex flex-col justify-end px-3 pb-4 @2xl:p-5 @3xl:justify-center @3xl:p-6">
          {tasks.map((t) => (
            <Link key={t.to} to={t.to} className="group flex min-h-[72px] items-center gap-3 rounded-md px-3 transition-colors duration-150 hover:bg-white/10 focus-visible:-outline-offset-2 focus-visible:outline-white @2xl:px-4">
              <span className="min-w-[1.05em] text-[40px] font-semibold leading-none tracking-[-0.03em] text-warning tabular-nums">{t.count}</span>
              <span className="min-w-0 flex-1 leading-5">{t.label}</span>
              <span className="flex items-center gap-1 whitespace-nowrap font-semibold">
                {t.action}<Icon name="chevronRight" size={18} />
              </span>
            </Link>
          ))}
          {nothing && <p className="flex items-center gap-3 px-4 py-5 font-semibold"><Seal kind="done" size={28} />Tidak ada yang menunggu Anda</p>}
        </div>
      </section>

      <div className="grid items-start gap-4 @2xl:gap-5 @5xl:grid-cols-[minmax(0,1fr)_344px]">
        <section className="panel">
          <div className="panel-title flex flex-wrap items-baseline justify-between gap-x-4">
            <h2>Kunjungan hari ini</h2>
            {latest && <p className="text-sm text-muted tabular-nums">Laporan terakhir masuk {clock(latest.timeLabel)}</p>}
          </div>
          {loading ? <SkeletonRows rows={6} /> : total === 0 ? noPoints : <DayTimeline points={checkpoints.data} reports={reports.data} />}
        </section>

        <section className="panel pb-2">
          <div className="panel-title flex items-baseline justify-between gap-4">
            <h2>Petugas</h2>
            {!loading && <p className="text-sm text-muted tabular-nums">{here} dari {officers.length} hadir</p>}
          </div>
          {loading ? (
            <SkeletonRows rows={5} />
          ) : (
            <ul className="@xl:grid @xl:grid-cols-2 @5xl:block">
              {officers.map((o) => {
                const a = present.get(o.id);
                return (
                  <li key={o.id} className="row flex min-h-[60px] items-center justify-between gap-4 !py-2">
                    <div className="min-w-0">
                      <div className="font-semibold leading-5">{o.nama}</div>
                      <div className="text-sm text-muted">{divisionLabel(o.divisi)}</div>
                    </div>
                    {a ? (
                      <div className="shrink-0 text-right tabular-nums">
                        <div className="font-semibold">{clock(a.checkInTimeLabel)}</div>
                        <div className="text-sm text-muted">{a.checkOutTimeLabel ? `Pulang ${clock(a.checkOutTimeLabel)}` : "Belum pulang"}</div>
                      </div>
                    ) : <StatusChip label="Belum absen" icon="schedule" tone="warning" />}
                  </li>
                );
              })}
            </ul>
          )}
          {!loading && officers.length === 0 && <Empty>Belum ada petugas aktif</Empty>}
        </section>
      </div>
    </div>
  );
}
