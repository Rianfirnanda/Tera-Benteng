import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { collection, query, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useDemoMode } from "../lib/demoMode";
import { useCollection } from "../lib/hooks/useCollection";
import { getDemoData } from "../data/dummyData";
import {
  COLLECTIONS,
  type AttendanceLogDoc,
  type Division,
  type ExecutionLogDoc,
  type IncidentTicketDoc,
  type PortalMonth,
  type ShiftScheduleDoc,
  type UserProfileDoc,
} from "../lib/types";
import { downloadCsv } from "../utils/csv";
import { addDaysKey, averageMinutes, durationLabel, clock, formatDateKey, millis, toDateKey } from "../utils/date";
import { KPI_WEIGHTS, monthScores, officerRows, respondedInTime } from "../utils/sla";
import { useAuth } from "../lib/AuthContext";
import MonthlyReport from "../components/MonthlyReport";
import KpiTrend from "../components/KpiTrend";
import Icon from "../components/Icon";
import { Avatar, Donut, Empty, Notice, SkeletonRows, divisionLabel } from "../components/ui";

const monthEnd = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return addDaysKey(m === 12 ? `${y! + 1}-01-01` : `${y}-${String(m! + 1).padStart(2, "0")}-01`, -1);
};

const pct = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 1000) / 10 : 0);
const fmtNum = (n: number, dec = 2) => n.toLocaleString("id-ID", { minimumFractionDigits: dec, maximumFractionDigits: dec });

const show = (n: number | null) => (n === null ? "–" : `${Math.round(n)}%`);

export default function RekapPage() {
  const today = toDateKey();
  const { isField } = useAuth();
  const [demoMode] = useDemoMode();
  const go = useNavigate();
  const demo = useMemo(() => (demoMode ? getDemoData(today) : null), [demoMode, today]);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [division, setDivision] = useState<"ALL" | Division>("ALL");
  const [bottomTab, setBottomTab] = useState<"recent" | "officers">("recent");

  const start = `${month}-01`;
  const last = monthEnd(month);
  const end = last > today ? today : last;

  const inMonth = (name: string, field: string) => query(collection(db, name), where(field, ">=", start), where(field, "<=", last));
  const officers = useCollection<UserProfileDoc>(
    () => query(collection(db, COLLECTIONS.users), where("status", "==", "ACTIVE")),
    [],
  );
  const attendance = useCollection<AttendanceLogDoc>(() => inMonth(COLLECTIONS.attendanceLogs, "dateKey"), [month]);
  const executions = useCollection<ExecutionLogDoc>(() => inMonth(COLLECTIONS.executionLogs, "dateKey"), [month]);
  const shifts = useCollection<ShiftScheduleDoc>(() => inMonth(COLLECTIONS.shiftSchedules, "dateLabel"), [month]);
  const incidents = useCollection<IncidentTicketDoc>(
    () =>
      query(
        collection(db, COLLECTIONS.incidentTickets),
        where("createdAt", ">=", new Date(`${start}T00:00:00+07:00`)),
        where("createdAt", "<", new Date(`${addDaysKey(last, 1)}T00:00:00+07:00`)),
      ),
    [month],
  );

  const all = [officers, attendance, executions, shifts, incidents];
  const loading = demo ? false : all.some((c) => c.loading);

  const srcOfficers = useMemo(() => (demo ? demo.users : officers.data).filter((u) => u.status === "ACTIVE" && isField(u)), [demo, officers.data, isField]);
  const srcAttendance = demo ? demo.attendance : attendance.data;
  const srcExecutions = demo ? demo.executions : executions.data;
  const srcShifts = demo ? demo.shifts : shifts.data;
  const srcIncidents = demo ? demo.incidents : incidents.data;

  const rows = useMemo(
    () =>
      officerRows({
        officers: srcOfficers.filter((o) => division === "ALL" || o.divisi === division),
        attendance: srcAttendance,
        executions: srcExecutions,
        incidents: srcIncidents,
        shifts: srcShifts,
        start,
        end,
      }),
    [srcOfficers, srcAttendance, srcExecutions, srcIncidents, srcShifts, division, start, end],
  );

  const scopedExecs = useMemo(
    () => srcExecutions.filter((e) => division === "ALL" || e.division === division).sort((a, b) => millis(b.createdAt) - millis(a.createdAt)),
    [srcExecutions, division],
  );

  const score = useMemo(() => monthScores({ rows, executions: scopedExecs, incidents: srcIncidents }), [rows, scopedExecs, srcIncidents]);
  const totPresent = rows.reduce((n, r) => n + r.present, 0);
  const totExpected = rows.reduce((n, r) => n + r.expected, 0);
  const chkDone = scopedExecs.reduce((n, e) => n + e.checklistDone, 0);
  const chkTotal = scopedExecs.reduce((n, e) => n + e.checklistTotal, 0);
  const approvedExec = scopedExecs.filter((e) => e.verificationStatus === "APPROVED").length;
  const pendingExec = scopedExecs.filter((e) => e.verificationStatus === "PENDING").length;
  const rejectedExec = scopedExecs.filter((e) => e.verificationStatus === "REJECTED").length;
  const response = useMemo(() => respondedInTime(srcIncidents), [srcIncidents]);
  // Dari diminta ulang sampai laporan pengganti di titik yang sama.
  const corrections = useMemo(() => scopedExecs.filter((e) => e.verificationStatus === "REJECTED" && e.verifiedAt).map((e) => {
    const from = Date.parse(e.verifiedAt!);
    const later = scopedExecs.filter((x) => x.checkpointId === e.checkpointId && x.userId === e.userId && millis(x.createdAt) > from);
    const next = later[later.length - 1]; // urutannya dari yang terbaru
    return [e.verifiedAt, next?.createdAt] as const;
  }), [scopedExecs]);
  const portal = useCollection<PortalMonth>(() => query(collection(db, COLLECTIONS.clientPortal), where("month", "==", month)), [month]);
  const [official, setOfficial] = useState(false);

  const kpis = [
    { key: "attendance", label: "Kehadiran", detail: `${totPresent} dari ${totExpected} hari kerja`, color: "#1D63B8", cls: "from-[#1D63B8] to-[#194A8D]", open: () => setBottomTab("officers") },
    { key: "tasks", label: "Kepatuhan SOP", detail: `${chkDone} dari ${chkTotal} butir pekerjaan`, color: "#1F8460", cls: "from-[#1F8460] to-[#17694C]", open: () => setBottomTab("recent") },
    { key: "quality", label: "Kualitas pekerjaan", detail: `${approvedExec} dari ${approvedExec + rejectedExec} laporan diterima`, color: "#C27A0E", cls: "from-[#B36A10] to-[#945307]", open: () => setBottomTab("recent") },
    { key: "incidents", label: "Respons insiden", detail: response.total ? `${response.done} dari ${response.total} ditangani dalam 15 menit` : "Tidak ada insiden", color: "#7C3AED", cls: "from-[#7C3AED] to-[#5B21B6]", open: () => go("/kejadian") },
  ] as const;
  const units = (["CLEANING", "SECURITY"] as const).filter((d) => division === "ALL" || d === division).map((d) => {
    const mine = scopedExecs.filter((e) => e.division === d);
    return { name: d === "SECURITY" ? "Security" : "Cleaning Service", sent: mine.length, ok: mine.filter((e) => e.verificationStatus === "APPROVED").length };
  });
  const [status, setStatus] = useState<"ALL" | "APPROVED" | "PENDING" | "REJECTED">("ALL");
  const [showAll, setShowAll] = useState(false);
  const listed = scopedExecs.filter((e) => status === "ALL" || e.verificationStatus === status);
  const pick = (v: typeof status) => () => { setStatus(status === v ? "ALL" : v); setBottomTab("recent"); };

  const exportOfficerCsv = () =>
    downloadCsv(`rekap-kpi-${month}.csv`, [
      ["Nama", "NIP", "Unit", "Hadir", "Hari kerja", "Laporan dikirim", "Diterima", "Diminta ulang", "Nilai KPI"],
      ...rows.map((r) => [r.user.nama, r.user.nip, divisionLabel(r.user.divisi), r.present, r.expected, r.sent, r.accepted, r.rejected, r.score]),
    ]);

  const exportAttendanceCsv = () =>
    downloadCsv(`rekap-kehadiran-${month}.csv`, [
      ["Tanggal", "Nama", "NIP", "Unit", "Masuk", "Pulang", "Jarak (m)", "Geofence"],
      ...srcAttendance.filter((a) => division === "ALL" || a.division === division).map((a) => [a.dateKey, a.userName, a.nip, divisionLabel(a.division), a.checkInTimeLabel, a.checkOutTimeLabel ?? "-", a.gpsDistanceMeters, a.insideGeofence ? "Dalam Area" : "Di Luar Area"]),
    ]);

  return (
    <div className="space-y-4 @2xl:space-y-5">
      {/* Bar Judul */}
      <div className={`flex flex-wrap items-start justify-between gap-3 ${official ? "no-print" : ""}`}>
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-shell text-white shadow-sm">
            <Icon name="chart" size={24} />
          </span>
          <div className="min-w-0">
            <h1>Laporan &amp; KPI</h1>
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-outline bg-surface px-3 hover:bg-surface-2">
            <Icon name="calendar" size={18} className="text-primary" />
            <span className="leading-tight">
              <span className="block text-[13px] text-muted">Periode</span>
              <input
                type="month"
                aria-label="Periode bulan laporan"
                max={today.slice(0, 7)}
                value={month}
                onChange={(e) => e.target.value && setMonth(e.target.value)}
                className="bg-transparent text-[13.5px] font-semibold tabular-nums text-ink focus:outline-none"
              />
            </span>
          </label>
          <label className="flex min-h-[44px] items-center rounded-lg border border-outline bg-surface px-3">
            <span className="leading-tight">
              <span className="block text-[13px] text-muted">Unit Layanan</span>
              <select
                aria-label="Filter unit layanan"
                value={division}
                onChange={(e) => setDivision(e.target.value as "ALL" | Division)}
                className="bg-transparent text-[13.5px] font-semibold text-ink focus:outline-none"
              >
                <option value="ALL">Semua Unit</option>
                <option value="CLEANING">Cleaning Service</option>
                <option value="SECURITY">Security</option>
              </select>
            </span>
          </label>
        </div>
      </div>

      <div className="no-print inline-flex flex-wrap rounded-lg border border-outline bg-surface p-0.5 text-sm font-semibold" role="tablist" aria-label="Jenis laporan">
        {([[false, "Pantauan"], [true, "Laporan resmi"]] as const).map(([v, label]) => (
          <button key={label} type="button" role="tab" aria-selected={official === v} onClick={() => setOfficial(v)} className={`min-h-[44px] cursor-pointer rounded px-4 ${official === v ? "bg-shell text-white" : "text-muted"}`}>{label}</button>
        ))}
      </div>
      {official ? <MonthlyReport report={portal.data[0]} loading={portal.loading} /> : <>
      {all.some((c) => c.error) && <Notice tone="warning">Sebagian data gagal dimuat. Muat ulang halaman.</Notice>}
      <div className="grid grid-cols-2 gap-3 @5xl:grid-cols-5">
        <div className="rounded-lg bg-gradient-to-br from-[#0F2C59] to-[#1D4E89] p-4 text-white col-span-2 @5xl:col-span-1">
          <div className="text-sm font-semibold text-white/90">Nilai KPI</div>
          <div className="mt-1 font-head text-[30px] font-bold leading-9 tabular-nums">{score.total === null ? "–" : `${fmtNum(score.total, 1)}%`}</div>
          <div className="mt-1 text-sm text-white/85">{score.total === null ? "Belum ada data bulan ini" : "Target 85%"}</div>
        </div>
        {kpis.map((k) => (
          <button key={k.key} type="button" onClick={k.open} className={`lift rounded-lg bg-gradient-to-br p-4 text-left text-white ${k.cls}`}>
            <span className="block text-sm font-semibold text-white/95">{k.label}</span>
            <span className="mt-1 block font-head text-[30px] font-bold leading-9 tabular-nums">{show(score[k.key])}</span>
            <span className="mt-1 block text-sm tabular-nums text-white/95">{k.detail}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-4 @5xl:grid-cols-2">
        <section className="panel p-4">
          <h2 className="mb-3 flex items-center gap-2"><Icon name="target" size={18} className="text-primary" />Susunan nilai</h2>
          <ul className="space-y-4">
            {kpis.map((k) => {
              const v = score[k.key];
              return (
                <li key={k.key}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-semibold">{k.label} <span className="font-normal text-muted">bobot {Math.round(KPI_WEIGHTS[k.key] * 100)}%</span></span>
                    <span className="font-semibold tabular-nums">{show(v)}</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-surface-high"><div className="bar-in h-full rounded-full" style={{ width: `${v ?? 0}%`, background: k.color }} /></div>
                </li>
              );
            })}
          </ul>
        </section>
        <KpiTrend month={month} division={division} officers={srcOfficers} />
      </div>

      <div className="grid gap-4 @3xl:grid-cols-2 @6xl:grid-cols-3">
        <section className="panel p-4">
          <h2 className="mb-2.5">Laporan per unit</h2>
          <div className="overflow-x-auto">
            <table className="table-flat !text-sm">
              <thead><tr><th scope="col">Unit</th><th scope="col" className="text-right">Dikirim</th><th scope="col" className="text-right">Diterima</th><th scope="col" className="text-right">Bagian</th></tr></thead>
              <tbody className="tabular-nums">
                {units.map((u) => (
                  <tr key={u.name}><th scope="row" className="!font-semibold">{u.name}</th><td className="text-right">{u.sent}</td><td className="text-right">{u.ok}</td><td className="text-right font-semibold">{u.sent ? `${Math.round(pct(u.ok, u.sent))}%` : "–"}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel flex flex-col p-4">
          <h2 className="mb-3">Status laporan</h2>
          <Donut unit="Laporan" size={128} slices={[
            { label: "Diterima", n: approvedExec, color: "#1F8460", onClick: pick("APPROVED") },
            { label: "Menunggu", n: pendingExec, color: "#F5BD4D", onClick: pick("PENDING") },
            { label: "Diulang", n: rejectedExec, color: "#D63B3B", onClick: pick("REJECTED") },
          ]} />
        </section>

        <section className="panel rounded-xl p-4 @3xl:col-span-2 @6xl:col-span-1">
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="text-[15px]">SLA Layanan</h2>
          </div>
          <div className="overflow-x-auto"><table className="table-flat !text-[13px]">
            <thead>
              <tr><th scope="col">Indikator SLA</th><th scope="col">Target</th><th scope="col">Realisasi</th><th scope="col">Status</th></tr>
            </thead>
            <tbody className="tabular-nums">
              {[
                { name: "Verifikasi Laporan", t: "≤ 30 menit", max: 30, avg: averageMinutes(scopedExecs.map((e) => [e.createdAt, e.verifiedAt] as const)) },
                { name: "Koreksi Pekerjaan", t: "≤ 30 menit", max: 30, avg: averageMinutes(corrections) },
                { name: "Respons Insiden", t: "≤ 15 menit", max: 15, avg: averageMinutes(srcIncidents.map((i) => [i.createdAt, i.assignedAt] as const)) },
                { name: "Penyelesaian Insiden", t: "≤ 4 jam", max: 240, avg: averageMinutes(srcIncidents.map((i) => [i.createdAt, i.resolvedAt] as const)) },
              ].map((s) => (
                <tr key={s.name}>
                  <th scope="row" className="!font-semibold">{s.name}</th>
                  <td>{s.t}</td>
                  <td className="font-semibold text-shell">{durationLabel(s.avg)}</td>
                  <td>
                    {s.avg == null ? <span className="text-muted">Belum ada data</span>
                      : s.avg <= s.max ? <span className="inline-flex items-center gap-1 rounded-full bg-success-container px-2 py-0.5 text-[13px] font-semibold text-success-text"><Icon name="tick" size={12} />Sesuai</span>
                      : <span className="inline-flex items-center gap-1 rounded-full bg-danger-container px-2 py-0.5 text-[13px] font-semibold text-danger-text"><Icon name="error" size={12} />Terlambat</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </section>
      </div>

      {/* Baris Bawah (2 kolom): Daftar Laporan Terakhir / Rekap Petugas | Ekspor & Unduh Laporan */}
      <div className="grid items-start gap-4 @5xl:grid-cols-[minmax(0,1.65fr)_minmax(290px,1fr)]">
        <section className="panel overflow-hidden rounded-xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant px-4 py-3">
            <h2 className="flex items-center gap-2 text-[15px]">
              <Icon name="clipboard" size={17} className="text-primary" />
              {bottomTab === "recent" ? status === "ALL" ? "Laporan terakhir" : `Laporan ${status === "APPROVED" ? "diterima" : status === "PENDING" ? "menunggu" : "diulang"}` : "Nilai per petugas"}
            </h2>
            <div className="no-print inline-flex rounded-lg border border-outline bg-surface-2 p-0.5 text-xs font-semibold">
              <button type="button" onClick={() => setBottomTab("recent")} className={`cursor-pointer rounded min-h-[40px] px-3 ${bottomTab === "recent" ? "bg-shell text-white" : "text-muted"}`}>
                Laporan Terakhir
              </button>
              <button type="button" onClick={() => setBottomTab("officers")} className={`cursor-pointer rounded min-h-[40px] px-3 ${bottomTab === "officers" ? "bg-shell text-white" : "text-muted"}`}>
                Rekap Petugas ({rows.length})
              </button>
            </div>
          </div>

          {loading ? (
            <SkeletonRows rows={5} />
          ) : bottomTab === "officers" ? (
            rows.length === 0 ? (
              <Empty>Belum ada data rekap petugas pada bulan ini.</Empty>
            ) : (
              <div className="overflow-x-auto">
                <table className="table-flat !text-[13px]">
                  <thead>
                    <tr>
                      <th scope="col">Nama</th>
                      <th scope="col" className="text-right">Hadir</th>
                      <th scope="col" className="text-right">Laporan</th>
                      <th scope="col" className="text-right">Diterima</th>
                      <th scope="col" className="text-right">Diulang</th>
                      <th scope="col" className="text-right">Nilai</th>
                    </tr>
                  </thead>
                  <tbody className="tabular-nums">
                    {rows.map((r) => (
                      <tr key={r.user.id}>
                        <th scope="row" className="!font-semibold">
                          <span className="flex items-center gap-2.5"><Avatar name={r.user.nama} photo={r.user.photoRef} />
                            <span><span className="block">{r.user.nama}</span><span className="block text-xs font-normal text-muted">{divisionLabel(r.user.divisi)}</span></span>
                          </span>
                        </th>
                        <td className="text-right">{r.present} / {r.expected} hari</td>
                        <td className="text-right">{r.sent}</td>
                        <td className="text-right">{r.accepted}</td>
                        <td className="text-right">{r.rejected}</td>
                        <td className="text-right font-bold text-shell">{r.score}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : listed.length === 0 ? (
            <Empty>Belum ada laporan pada pilihan ini.</Empty>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-flat !text-[13px]">
                <thead>
                  <tr>
                    <th scope="col" className="w-10">No</th>
                    <th scope="col">Tanggal &amp; Waktu</th>
                    <th scope="col">Petugas</th>
                    <th scope="col">Kegiatan</th>
                    <th scope="col">Lokasi / QR</th>
                    <th scope="col">Status</th>
                    <th scope="col" className="text-right">Nilai</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {listed.slice(0, showAll ? 200 : 8).map((e, i) => (
                    <tr key={e.id}>
                      <td>{i + 1}</td>
                      <td className="whitespace-nowrap">{formatDateKey(e.dateKey, { weekday: undefined })} {clock(e.timeLabel)}</td>
                      <th scope="row" className="whitespace-nowrap !font-semibold">{e.userName}</th>
                      <td className="max-w-[160px] truncate">{e.summary || "-"}</td>
                      <td className="whitespace-nowrap">{e.locationName} ({e.qrCode})</td>
                      <td>
                        <span className={`rounded-full px-2 py-0.5 text-[13px] font-semibold ${e.verificationStatus === "APPROVED" ? "bg-success text-white" : e.verificationStatus === "REJECTED" ? "bg-danger text-white" : "bg-warning text-shell"}`}>
                          {e.verificationStatus === "APPROVED" ? "Diterima" : e.verificationStatus === "REJECTED" ? "Diulang" : "Menunggu"}
                        </span>
                      </td>
                      <td className="text-right font-bold text-shell">
                        {e.verificationStatus === "APPROVED" ? Math.round(pct(e.checklistDone, Math.max(e.checklistTotal, 1))) : "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {listed.length > 8 && <button type="button" onClick={() => setShowAll(!showAll)} className="min-h-[48px] w-full cursor-pointer border-t border-outline-variant text-sm font-semibold text-primary hover:bg-surface-2">{showAll ? "Ringkas" : `Lihat semua (${listed.length})`}</button>}
            </div>
          )}
        </section>

        {/* Ekspor & Unduh Laporan */}
        <section className="panel no-print rounded-xl p-4">
          <h2 className="mb-3 flex items-center gap-2 text-[15px]">
            <Icon name="download" size={17} className="text-primary" />
            Ekspor &amp; Unduh Laporan
          </h2>
          <div className="space-y-2.5">
            {[
              { tag: "PDF", tagCls: "bg-danger text-white", title: "Cetak halaman ini", sub: formatDateKey(`${month}-01`, { weekday: undefined, day: undefined, month: "long", year: "numeric" }), onClick: () => window.print() },
              { tag: "XLS", tagCls: "bg-success text-white", title: "Kehadiran petugas", sub: formatDateKey(`${month}-01`, { weekday: undefined, day: undefined, month: "long", year: "numeric" }), onClick: exportAttendanceCsv },
              { tag: "XLS", tagCls: "bg-success text-white", title: "Nilai per petugas", sub: formatDateKey(`${month}-01`, { weekday: undefined, day: undefined, month: "long", year: "numeric" }), onClick: exportOfficerCsv },
            ].map((item) => (
              <div key={item.title} className="flex items-center justify-between gap-2.5 rounded-lg border border-outline-variant bg-surface-2/60 p-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-md text-[13px] font-bold ${item.tagCls}`}>
                    {item.tag}
                  </span>
                  <div className="min-w-0 leading-tight">
                    <div className="truncate text-[13px] font-semibold text-shell">{item.title}</div>
                    <div className="text-[13px] text-muted">{item.sub}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={item.onClick}
                  className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1 rounded-md bg-[#1D63B8] px-3 text-[13px] font-semibold text-white hover:bg-shell"
                >
                  <Icon name="download" size={14} />
                  Unduh
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
      </>}
    </div>
  );
}
