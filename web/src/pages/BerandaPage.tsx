import { useEffect, useState } from "react";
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
import BerandaTera from "../components/BerandaTera";
import Icon from "../components/Icon";
import PointsTable from "../components/PointsTable";
import { ColNumbers, Empty, Notice, SkeletonRows, Source, divisionLabel } from "../components/ui";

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
  // Periode (default hari ini) dan penanda "Perbarui"; data tetap realtime dari Firestore.
  const [today, setToday] = useState(toDateKey);
  const [nonce, setNonce] = useState(0);
  const [updatedAt, setUpdatedAt] = useState(() => new Date());
  const users = useCollection<UserProfileDoc>(() => collection(db, COLLECTIONS.users), []);
  const checkpoints = useCollection<CheckpointDoc>(() => collection(db, COLLECTIONS.checkpoints), []);
  const attendance = useCollection<AttendanceLogDoc>(
    () => query(collection(db, COLLECTIONS.attendanceLogs), where("dateKey", "==", today)),
    [today, nonce],
  );
  const reports = useCollection<ExecutionLogDoc>(
    () => query(collection(db, COLLECTIONS.executionLogs), where("dateKey", "==", today)),
    [today, nonce],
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
  useEffect(() => {
    if (!loading) setUpdatedAt(new Date());
  }, [loading, attendance.data, reports.data, pending.data, incidents.data]);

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

  return (
    <BerandaTera
      date={today}
      onDateChange={setToday}
      onRefresh={() => {
        setNonce((n) => n + 1);
        setUpdatedAt(new Date());
      }}
      updatedAt={updatedAt}
      loading={loading}
      officers={officers}
      points={checkpoints.data}
      reports={reports.data}
      attendance={attendance.data}
      incidents={incidents.data}
      pendingCount={pending.data.length}
      newOfficers={newOfficers}
      alerts={<>{failed}{alarms}</>}
    />
  );
}
