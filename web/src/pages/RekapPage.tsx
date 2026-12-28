import { useMemo, useState } from "react";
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
  type ShiftScheduleDoc,
  type UserProfileDoc,
} from "../lib/types";
import { downloadCsv } from "../utils/csv";
import { addDaysKey, averageMinutes, durationLabel, clock, formatDateKey, millis, toDateKey } from "../utils/date";
import { officerRows } from "../utils/sla";
import Icon from "../components/Icon";
import { Empty, Notice, SkeletonRows, divisionLabel } from "../components/ui";

const monthEnd = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return addDaysKey(m === 12 ? `${y! + 1}-01-01` : `${y}-${String(m! + 1).padStart(2, "0")}-01`, -1);
};

const pct = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 1000) / 10 : 0);
const fmtNum = (n: number, dec = 2) => n.toLocaleString("id-ID", { minimumFractionDigits: dec, maximumFractionDigits: dec });

const SimBadge = () => (
  <span className="inline-flex items-center rounded border border-outline bg-surface-2 px-1.5 py-px text-[11px] font-semibold uppercase leading-4 tracking-wide text-muted">
    Data Simulasi
  </span>
);

const TREND_MONTHS = ["Jul", "Agt", "Sep", "Okt", "Nov", "Des"];
const TREND_SERIES = [
  { name: "Kehadiran", color: "#1D63B8", vals: [85, 88, 89, 90, 92, 94] },
  { name: "Kepatuhan SOP", color: "#39AD82", vals: [82, 84, 84, 86, 88, 90] },
  { name: "Kualitas", color: "#F5BD4D", vals: [79, 81, 80, 82, 84, 85] },
  { name: "Respons", color: "#7C3AED", vals: [76, 77, 77, 78, 80, 81] },
];

export default function RekapPage() {
  const today = toDateKey();
  const [demoMode] = useDemoMode();
  const demo = useMemo(() => (demoMode ? getDemoData(today) : null), [demoMode, today]);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [division, setDivision] = useState<"ALL" | Division>("ALL");
  const [nonce, setNonce] = useState(0);
  const [bottomTab, setBottomTab] = useState<"recent" | "officers">("recent");

  const start = `${month}-01`;
  const last = monthEnd(month);
  const end = last > today ? today : last;

  const inMonth = (name: string, field: string) => query(collection(db, name), where(field, ">=", start), where(field, "<=", last));
  const officers = useCollection<UserProfileDoc>(
    () => query(collection(db, COLLECTIONS.users), where("role", "==", "OFFICER"), where("status", "==", "ACTIVE")),
    [nonce],
  );
  const attendance = useCollection<AttendanceLogDoc>(() => inMonth(COLLECTIONS.attendanceLogs, "dateKey"), [month, nonce]);
  const executions = useCollection<ExecutionLogDoc>(() => inMonth(COLLECTIONS.executionLogs, "dateKey"), [month, nonce]);
  const shifts = useCollection<ShiftScheduleDoc>(() => inMonth(COLLECTIONS.shiftSchedules, "dateLabel"), [month, nonce]);
  const incidents = useCollection<IncidentTicketDoc>(
    () =>
      query(
        collection(db, COLLECTIONS.incidentTickets),
        where("createdAt", ">=", new Date(`${start}T00:00:00+07:00`)),
        where("createdAt", "<", new Date(`${addDaysKey(last, 1)}T00:00:00+07:00`)),
      ),
    [month, nonce],
  );

  const all = [officers, attendance, executions, shifts, incidents];
  const loading = demo ? false : all.some((c) => c.loading);

  const srcOfficers = demo ? demo.users.filter((u) => u.role === "OFFICER" && u.status === "ACTIVE") : officers.data;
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

  const hasLiveData = !demo && rows.length > 0 && (scopedExecs.length > 0 || attendance.data.length > 0);

  // Hitung 4 komponen KPI (Kehadiran 25%, Kepatuhan SOP 35%, Kualitas 25%, Respons 15%)
  const totPresent = rows.reduce((s, r) => s + r.present, 0);
  const totExpected = rows.reduce((s, r) => s + r.expected, 0);
  const attScore = hasLiveData ? Math.round(pct(totPresent, totExpected)) : 90;

  const chkDone = scopedExecs.reduce((s, e) => s + e.checklistDone, 0);
  const chkTotal = scopedExecs.reduce((s, e) => s + e.checklistTotal, 0);
  const sopScore = hasLiveData ? Math.round(pct(chkDone, chkTotal)) : 88;

  const approvedExec = scopedExecs.filter((e) => e.verificationStatus === "APPROVED").length;
  const pendingExec = scopedExecs.filter((e) => e.verificationStatus === "PENDING").length;
  const rejectedExec = scopedExecs.filter((e) => e.verificationStatus === "REJECTED").length;
  const decidedExec = approvedExec + rejectedExec;
  const qualScore = hasLiveData ? (decidedExec > 0 ? Math.round(pct(approvedExec, decidedExec)) : 100) : 92;

  const resolvedInc = srcIncidents.filter((i) => i.resolved).length;
  const respScore = hasLiveData ? (srcIncidents.length > 0 ? Math.round(pct(resolvedInc, srcIncidents.length)) : 100) : 85;

  const kpiWeighted = Number((attScore * 0.25 + sopScore * 0.35 + qualScore * 0.25 + respScore * 0.15).toFixed(2));

  const kpiBreakdown = [
    { label: "Kehadiran", weight: 25, cap: attScore, val: attScore * 0.25, color: "#1D63B8" },
    { label: "Kepatuhan SOP", weight: 35, cap: sopScore, val: sopScore * 0.35, color: "#39AD82" },
    { label: "Kualitas Pekerjaan", weight: 25, cap: qualScore, val: qualScore * 0.25, color: "#F5BD4D" },
    { label: "Kecepatan Respons", weight: 15, cap: respScore, val: respScore * 0.15, color: "#7C3AED" },
  ];

  const statusTotal = hasLiveData ? scopedExecs.length : 162;
  const stApproved = hasLiveData ? approvedExec : 142;
  const stPending = hasLiveData ? pendingExec : 8;
  const stRejected = hasLiveData ? rejectedExec : 12;

  const exportOfficerCsv = () =>
    downloadCsv(`rekap-kpi-${month}.csv`, [
      ["Nama", "NIP", "Unit", "Hadir", "Hari kerja", "Laporan dikirim", "Diterima", "Diminta ulang", "Nilai KPI"],
      ...rows.map((r) => [r.user.nama, r.user.nip, divisionLabel(r.user.divisi), r.present, r.expected, r.sent, r.accepted, r.rejected, r.score]),
    ]);

  const exportAttendanceCsv = () =>
    downloadCsv(`rekap-kehadiran-${month}.csv`, [
      ["Tanggal", "Nama", "NIP", "Unit", "Masuk", "Pulang", "Jarak (m)", "Geofence"],
      ...attendance.data.map((a) => [a.dateKey, a.userName, a.nip, divisionLabel(a.division), a.checkInTimeLabel, a.checkOutTimeLabel ?? "-", a.gpsDistanceMeters, a.insideGeofence ? "Dalam Area" : "Di Luar Area"]),
    ]);

  return (
    <div className="space-y-4 @2xl:space-y-5">
      {/* Bar Judul */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-shell text-white shadow-sm">
            <Icon name="chart" size={24} />
          </span>
          <div className="min-w-0">
            <h1>Laporan &amp; KPI</h1>
            <p className="mt-0.5 text-sm text-muted">
              Rekap kinerja, capaian SLA, dan laporan operasional Cleaning Service &amp; Security
            </p>
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-outline bg-surface px-3 hover:bg-surface-2">
            <Icon name="calendar" size={18} className="text-primary" />
            <span className="leading-tight">
              <span className="block text-[11px] text-muted">Periode</span>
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
              <span className="block text-[11px] text-muted">Unit Layanan</span>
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
          <button
            type="button"
            onClick={() => setNonce((n) => n + 1)}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-4 text-[14px] font-semibold text-white shadow-sm hover:bg-shell"
          >
            <Icon name="search" size={17} />
            <span>Tampilkan</span>
          </button>
        </div>
      </div>

      {all.some((c) => c.error) && <Notice tone="warning">Sebagian data gagal dimuat. Muat ulang halaman.</Notice>}
      {!loading && !hasLiveData && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-outline bg-surface-2 px-4 py-2 text-xs text-muted">
          <span>Sebagian angka agregat menampilkan contoh simulasi karena belum ada transaksi penuh pada bulan ini.</span>
          <SimBadge />
        </div>
      )}

      {/* 5 Kartu KPI Atas */}
      <div className="grid grid-cols-1 gap-3 @xl:grid-cols-2 @5xl:grid-cols-5">
        <div className="flex flex-col justify-between rounded-xl bg-gradient-to-br from-[#0F2C59] to-[#1D4E89] p-4 text-white shadow-sm">
          <div className="text-[12.5px] font-semibold text-white/85">KPI Total (Berbobot)</div>
          <div className="mt-1 flex items-baseline gap-2 tabular-nums">
            <span className="font-head text-[28px] font-bold leading-8">{fmtNum(kpiWeighted)}%</span>
          </div>
          <div className="mt-2 text-[11.5px] text-white/80">Target minimal: 85,00%</div>
        </div>

        <div className="flex flex-col justify-between rounded-xl bg-gradient-to-br from-[#39AD82] to-[#238560] p-4 text-white shadow-sm">
          <div className="text-[12.5px] font-semibold text-white/90">Kehadiran (Attendance)</div>
          <div className="mt-1 font-head text-[28px] font-bold leading-8 tabular-nums">{attScore}%</div>
          <div className="mt-2 text-[11.5px] tabular-nums text-white/90">
            {hasLiveData ? `${totPresent} / ${totExpected} hari kerja` : "18 / 20 Petugas · Bobot 25%"}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl bg-gradient-to-br from-[#1D63B8] to-[#194A8D] p-4 text-white shadow-sm">
          <div className="text-[12.5px] font-semibold text-white/90">Kepatuhan SOP</div>
          <div className="mt-1 font-head text-[28px] font-bold leading-8 tabular-nums">{sopScore}%</div>
          <div className="mt-2 text-[11.5px] tabular-nums text-white/90">
            {hasLiveData ? `${chkDone} / ${chkTotal} checklist` : "42 / 48 Tugas · Bobot 35%"}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl bg-gradient-to-br from-[#F5BD4D] to-[#D98218] p-4 text-white shadow-sm">
          <div className="text-[12.5px] font-semibold text-white/95">Kualitas Pekerjaan</div>
          <div className="mt-1 font-head text-[28px] font-bold leading-8 tabular-nums">{qualScore}%</div>
          <div className="mt-2 text-[11.5px] tabular-nums text-white/95">
            {hasLiveData ? `${approvedExec} / ${decidedExec} tervalidasi` : "36 / 39 Validasi · Bobot 25%"}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl bg-gradient-to-br from-[#7C3AED] to-[#5B21B6] p-4 text-white shadow-sm">
          <div className="text-[12.5px] font-semibold text-white/90">Kecepatan Respons</div>
          <div className="mt-1 font-head text-[28px] font-bold leading-8 tabular-nums">{respScore}%</div>
          <div className="mt-2 text-[11.5px] tabular-nums text-white/90">
            {srcIncidents.length > 0 ? `${resolvedInc} / ${srcIncidents.length} insiden selesai` : "Tidak ada insiden · Bobot 15%"}
          </div>
        </div>
      </div>

      {/* Baris Tengah (2 kolom): Komposisi Bobot & Capaian KPI | Tren Capaian KPI 6 Bulan */}
      <div className="grid gap-4 @5xl:grid-cols-2">
        <section className="panel rounded-xl p-4">
          <h2 className="mb-3 flex items-center gap-2 text-[15.5px]">
            <Icon name="target" size={18} className="text-primary" />
            Komposisi Bobot &amp; Capaian KPI
          </h2>
          <div className="grid items-center gap-4 @md:grid-cols-[150px_minmax(0,1fr)]">
            <div className="relative mx-auto h-36 w-36 shrink-0">
              <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90" aria-hidden="true">
                {(() => {
                  let start = 0;
                  return kpiBreakdown.map((k) => {
                    const offset = -start;
                    start += k.weight;
                    return (
                      <circle
                        key={k.label}
                        cx="80"
                        cy="80"
                        r="56"
                        fill="none"
                        strokeWidth="24"
                        stroke={k.color}
                        pathLength={100}
                        strokeDasharray={`${k.weight - 0.8} 100`}
                        strokeDashoffset={offset}
                      />
                    );
                  });
                })()}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[11px] font-medium text-muted">Total</span>
                <span className="font-head text-[20px] font-bold leading-none text-shell">100%</span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="[&_td]:!px-1.5 [&_th]:!px-1.5 table-flat !text-[12.5px]">
                <thead>
                  <tr>
                    <th scope="col">Indikator</th>
                    <th scope="col" className="text-right">Bobot</th>
                    <th scope="col" className="text-right">Capaian</th>
                    <th scope="col" className="text-right">Nilai</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {kpiBreakdown.map((k) => (
                    <tr key={k.label}>
                      <th scope="row" className="!font-semibold">
                        <span className="inline-flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: k.color }} />
                          {k.label}
                        </span>
                      </th>
                      <td className="text-right">{k.weight}%</td>
                      <td className="text-right">{k.cap}%</td>
                      <td className="text-right font-semibold">{fmtNum(k.val)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="tabular-nums">
                  <tr>
                    <th scope="row">Total KPI (Berbobot)</th>
                    <td className="text-right">100%</td>
                    <td />
                    <td className="text-right font-bold text-shell">{fmtNum(kpiWeighted)}%</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </section>

        <section className="panel rounded-xl p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-[15.5px]">
              <Icon name="chart" size={18} className="text-primary" />
              Tren Capaian KPI 6 Bulan Terakhir
            </h2>
            <SimBadge />
          </div>
          <div className="grid items-center gap-3 @md:grid-cols-[minmax(0,1fr)_126px]">
            <svg viewBox="0 0 360 170" className="h-44 w-full" role="img" aria-label="Grafik tren capaian KPI 6 bulan terakhir">
              {[100, 90, 80, 70].map((v, i) => {
                const y = 16 + i * 42;
                return (
                  <g key={v}>
                    <line x1="34" y1={y} x2="348" y2={y} stroke="#E2E8F0" strokeWidth="1" />
                    <text x="28" y={y + 4} textAnchor="end" fontSize="10" fill="#64748B">{v}%</text>
                  </g>
                );
              })}
              {TREND_MONTHS.map((m, i) => (
                <text key={m} x={52 + i * 56} y="160" textAnchor="middle" fontSize="10" fill="#64748B">{m}</text>
              ))}
              {TREND_SERIES.map((s) => {
                const pts = s.vals.map((val, i) => `${52 + i * 56},${16 + ((100 - val) / 30) * 126}`).join(" ");
                return (
                  <g key={s.name}>
                    <polyline fill="none" stroke={s.color} strokeWidth="2.5" points={pts} />
                    {s.vals.map((val, i) => (
                      <circle key={i} cx={52 + i * 56} cy={16 + ((100 - val) / 30) * 126} r="3.5" fill="#fff" stroke={s.color} strokeWidth="2" />
                    ))}
                  </g>
                );
              })}
            </svg>
            <ul className="space-y-2 text-[12px]">
              {TREND_SERIES.map((s) => (
                <li key={s.name} className="flex items-center gap-2 font-medium text-ink">
                  <span className="h-1 w-4 rounded-full" style={{ backgroundColor: s.color }} />
                  {s.name}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      {/* Baris Ketiga (3 kolom): Rekap per Kategori | Status Laporan Tugas | SLA Layanan */}
      <div className="grid gap-4 @3xl:grid-cols-2 @6xl:grid-cols-3">
        <section className="panel rounded-xl p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="text-[15px]">Rekap Pekerjaan per Kategori</h2>
            {!hasLiveData && <SimBadge />}
          </div>
          <table className="table-flat !text-[12.5px]">
            <thead>
              <tr><th scope="col">Kategori</th><th scope="col" className="text-right">Target</th><th scope="col" className="text-right">Selesai</th><th scope="col" className="text-right">Capaian</th></tr>
            </thead>
            <tbody className="tabular-nums">
              {[
                { name: "Cleaning Service", t: 80, s: hasLiveData ? scopedExecs.filter((e) => e.division === "CLEANING" && e.verificationStatus === "APPROVED").length : 70 },
                { name: "Security / Patroli", t: 80, s: hasLiveData ? scopedExecs.filter((e) => e.division === "SECURITY" && e.verificationStatus === "APPROVED").length : 68 },
                { name: "Kebersihan Area Umum", t: 40, s: 37 },
                { name: "Keamanan & Parkir", t: 32, s: 27 },
              ].map((c) => (
                <tr key={c.name}>
                  <th scope="row" className="!font-semibold">{c.name}</th>
                  <td className="text-right">{c.t}</td>
                  <td className="text-right">{c.s}</td>
                  <td className="text-right">
                    <span className="rounded bg-success-container px-2 py-0.5 font-bold text-success-text">{fmtNum(pct(c.s, c.t), 1)}%</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="panel rounded-xl p-4">
          <h2 className="mb-3 text-[15px]">Status Laporan Tugas</h2>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <div className="relative h-28 w-28 shrink-0">
              <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90" aria-hidden="true">
                <circle cx="80" cy="80" r="56" fill="none" strokeWidth="22" stroke="currentColor" className="text-surface-high" />
                {(() => {
                  const arr = [
                    { n: stApproved, color: "#39AD82" },
                    { n: stPending, color: "#F5BD4D" },
                    { n: stRejected, color: "#D63B3B" },
                  ].filter((x) => x.n > 0);
                  let start = 0;
                  return arr.map((x, i) => {
                    const size = (x.n / Math.max(statusTotal, 1)) * 100;
                    const offset = -start;
                    start += size;
                    return <circle key={i} cx="80" cy="80" r="56" fill="none" strokeWidth="22" stroke={x.color} pathLength={100} strokeDasharray={`${Math.max(size - 0.8, 0.4)} 100`} strokeDashoffset={offset} />;
                  });
                })()}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-head text-[20px] font-bold leading-none tabular-nums text-shell">{statusTotal}</span>
                <span className="text-[11px] text-muted">Laporan</span>
              </div>
            </div>
            <ul className="space-y-1.5 text-[12.5px] tabular-nums">
              <li className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-success" />Disetujui: <strong>{stApproved}</strong> ({fmtNum(pct(stApproved, statusTotal), 1)}%)</li>
              <li className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-warning" />Menunggu: <strong>{stPending}</strong> ({fmtNum(pct(stPending, statusTotal), 1)}%)</li>
              <li className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-danger" />Ditolak: <strong>{stRejected}</strong> ({fmtNum(pct(stRejected, statusTotal), 1)}%)</li>
            </ul>
          </div>
        </section>

        <section className="panel rounded-xl p-4 @3xl:col-span-2 @6xl:col-span-1">
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="text-[15px]">SLA Layanan</h2>
          </div>
          <table className="table-flat !text-[12.5px]">
            <thead>
              <tr><th scope="col">Indikator SLA</th><th scope="col">Target</th><th scope="col">Realisasi</th><th scope="col">Status</th></tr>
            </thead>
            <tbody className="tabular-nums">
              {[
                { name: "Verifikasi Laporan", t: "≤ 30 menit", max: 30, avg: averageMinutes(scopedExecs.map((e) => [e.createdAt, e.verifiedAt] as const)) },
                { name: "Respons Insiden", t: "≤ 15 menit", max: 15, avg: averageMinutes(srcIncidents.map((i) => [i.createdAt, i.assignedAt] as const)) },
                { name: "Penyelesaian Insiden", t: "≤ 4 jam", max: 240, avg: averageMinutes(srcIncidents.map((i) => [i.createdAt, i.resolvedAt] as const)) },
              ].map((s) => (
                <tr key={s.name}>
                  <th scope="row" className="!font-semibold">{s.name}</th>
                  <td>{s.t}</td>
                  <td className="font-semibold text-shell">{durationLabel(s.avg)}</td>
                  <td>
                    {s.avg == null ? <span className="text-muted">Belum ada data</span>
                      : s.avg <= s.max ? <span className="inline-flex items-center gap-1 rounded-full bg-success-container px-2 py-0.5 text-[11.5px] font-semibold text-success-text"><Icon name="tick" size={12} />Sesuai</span>
                      : <span className="inline-flex items-center gap-1 rounded-full bg-danger-container px-2 py-0.5 text-[11.5px] font-semibold text-danger-text"><Icon name="error" size={12} />Terlambat</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      {/* Baris Bawah (2 kolom): Daftar Laporan Terakhir / Rekap Petugas | Ekspor & Unduh Laporan */}
      <div className="grid items-start gap-4 @5xl:grid-cols-[minmax(0,1.65fr)_minmax(290px,1fr)]">
        <section className="panel overflow-hidden rounded-xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant px-4 py-3">
            <h2 className="flex items-center gap-2 text-[15px]">
              <Icon name="clipboard" size={17} className="text-primary" />
              {bottomTab === "recent" ? "Daftar Laporan Terakhir" : "Rekap Nilai KPI per Petugas"}
            </h2>
            <div className="no-print inline-flex rounded-lg border border-outline bg-surface-2 p-0.5 text-xs font-semibold">
              <button type="button" onClick={() => setBottomTab("recent")} className={`cursor-pointer rounded px-2.5 py-1 ${bottomTab === "recent" ? "bg-shell text-white" : "text-muted"}`}>
                Laporan Terakhir
              </button>
              <button type="button" onClick={() => setBottomTab("officers")} className={`cursor-pointer rounded px-2.5 py-1 ${bottomTab === "officers" ? "bg-shell text-white" : "text-muted"}`}>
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
                      <th scope="col" className="text-right">Ditolak</th>
                      <th scope="col" className="text-right">Nilai</th>
                    </tr>
                  </thead>
                  <tbody className="tabular-nums">
                    {rows.map((r) => (
                      <tr key={r.user.id}>
                        <th scope="row" className="!font-semibold">
                          <div>{r.user.nama}</div>
                          <div className="text-xs font-normal text-muted">{divisionLabel(r.user.divisi)}</div>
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
          ) : scopedExecs.length === 0 ? (
            <Empty>Belum ada laporan tugas pada periode {month}.</Empty>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-flat !text-[12.5px]">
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
                  {scopedExecs.slice(0, 6).map((e, i) => (
                    <tr key={e.id}>
                      <td>{i + 1}</td>
                      <td className="whitespace-nowrap">{formatDateKey(e.dateKey, { weekday: undefined })} {clock(e.timeLabel)}</td>
                      <th scope="row" className="whitespace-nowrap !font-semibold">{e.userName}</th>
                      <td className="max-w-[160px] truncate">{e.summary || "-"}</td>
                      <td className="whitespace-nowrap">{e.locationName} ({e.qrCode})</td>
                      <td>
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${e.verificationStatus === "APPROVED" ? "bg-success text-white" : e.verificationStatus === "REJECTED" ? "bg-danger text-white" : "bg-warning text-shell"}`}>
                          {e.verificationStatus === "APPROVED" ? "Disetujui" : e.verificationStatus === "REJECTED" ? "Ditolak" : "Menunggu"}
                        </span>
                      </td>
                      <td className="text-right font-bold text-shell">
                        {e.verificationStatus === "APPROVED" ? Math.round(pct(e.checklistDone, Math.max(e.checklistTotal, 1))) : "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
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
              { tag: "PDF", tagCls: "bg-danger text-white", title: "Laporan Kinerja Bulanan", sub: `Periode: ${month}`, onClick: () => window.print() },
              { tag: "XLS", tagCls: "bg-success text-white", title: "Rekap Kehadiran Petugas", sub: `Periode: ${month}`, onClick: exportAttendanceCsv },
              { tag: "PDF", tagCls: "bg-danger text-white", title: "Rekap Tugas & Validasi", sub: `Periode: ${month}`, onClick: () => window.print() },
              { tag: "XLS", tagCls: "bg-success text-white", title: "Laporan KPI & SLA", sub: `Periode: ${month}`, onClick: exportOfficerCsv },
            ].map((item) => (
              <div key={item.title} className="flex items-center justify-between gap-2.5 rounded-lg border border-outline-variant bg-surface-2/60 p-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-md text-[11px] font-bold ${item.tagCls}`}>
                    {item.tag}
                  </span>
                  <div className="min-w-0 leading-tight">
                    <div className="truncate text-[13px] font-semibold text-shell">{item.title}</div>
                    <div className="text-[11.5px] text-muted">{item.sub}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={item.onClick}
                  className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 rounded-md bg-[#1D63B8] px-3 text-[12px] font-semibold text-white hover:bg-shell"
                >
                  <Icon name="download" size={14} />
                  Unduh
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
