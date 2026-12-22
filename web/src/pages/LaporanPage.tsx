import { useMemo, useState } from "react";
import { collection, query, where } from "firebase/firestore";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { db } from "../lib/firebase";
import { useCollection } from "../lib/hooks/useCollection";
import {
  COLLECTIONS,
  type AttendanceLogDoc,
  type Division,
  type ExecutionLogDoc,
  type IncidentTicketDoc,
  type UserProfileDoc,
} from "../lib/types";
import { toDateKey } from "../utils/date";
import {
  KPI_WEIGHTS,
  computeKpiSummary,
  computeOfficerKpiRows,
  countElapsedDays,
} from "../utils/sla";
import StatCard from "../components/StatCard";
import Icon from "../components/Icon";
import { DivisionChip, FlatProgressBar, SectionHeader, StatusChip } from "../components/ui";

function monthBounds(ym: string): { start: string; end: string } {
  const [y, m] = ym.split("-").map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  return {
    start: `${ym}-01`,
    end: `${ym}-${String(lastDay).padStart(2, "0")}`,
  };
}

function getLast6Months(): string[] {
  const now = new Date();
  const res: string[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    res.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  return res;
}

function escapeCsv(val: string | number): string {
  const s = String(val);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

const WEIGHT_SLICES = [
  { name: "Kehadiran", value: 25, color: "#1E4B8F" },
  { name: "Kepatuhan SOP", value: 35, color: "#2E7D5B" },
  { name: "Kualitas Foto", value: 25, color: "#B7791F" },
  { name: "Kecepatan Respons", value: 15, color: "#2B7A8C" },
];

export default function LaporanPage() {
  const currentMonth = toDateKey().slice(0, 7);
  const initialBounds = monthBounds(currentMonth);
  const last6Months = useMemo(() => getLast6Months(), []);
  const sixMonthStart = `${last6Months[0]}-01`;

  const [month, setMonth] = useState(currentMonth);
  const [startDate, setStartDate] = useState(initialBounds.start);
  const [endDate, setEndDate] = useState(initialBounds.end);
  const [divFilter, setDivFilter] = useState<"ALL" | Division>("ALL");

  const officers = useCollection<UserProfileDoc>(
    () =>
      query(
        collection(db, COLLECTIONS.users),
        where("role", "==", "OFFICER"),
        where("status", "==", "ACTIVE"),
      ),
    [],
  );
  const attendance6m = useCollection<AttendanceLogDoc>(
    () => query(collection(db, COLLECTIONS.attendanceLogs), where("dateKey", ">=", sixMonthStart)),
    [sixMonthStart],
  );
  const executions6m = useCollection<ExecutionLogDoc>(
    () => query(collection(db, COLLECTIONS.executionLogs), where("dateKey", ">=", sixMonthStart)),
    [sixMonthStart],
  );
  const incidents = useCollection<IncidentTicketDoc>(
    () => query(collection(db, COLLECTIONS.incidentTickets)),
    [],
  );

  function onMonthChange(ym: string) {
    setMonth(ym);
    if (/^\d{4}-\d{2}$/.test(ym)) {
      const b = monthBounds(ym);
      setStartDate(b.start);
      setEndDate(b.end);
    }
  }

  const filteredOfficers = useMemo(
    () => officers.data.filter((u) => (divFilter === "ALL" ? true : u.divisi === divFilter)),
    [officers.data, divFilter],
  );
  const filteredAttendance = useMemo(
    () =>
      attendance6m.data.filter(
        (a) =>
          a.dateKey >= startDate &&
          a.dateKey <= endDate &&
          (divFilter === "ALL" ? true : a.division === divFilter),
      ),
    [attendance6m.data, startDate, endDate, divFilter],
  );
  const filteredExecutions = useMemo(
    () =>
      executions6m.data.filter(
        (e) =>
          e.dateKey >= startDate &&
          e.dateKey <= endDate &&
          (divFilter === "ALL" ? true : e.division === divFilter),
      ),
    [executions6m.data, startDate, endDate, divFilter],
  );
  const filteredIncidents = useMemo(
    () =>
      incidents.data.filter((t) => {
        const key = t.createdAt?.toDate ? toDateKey(t.createdAt.toDate()) : "";
        return key >= startDate && key <= endDate;
      }),
    [incidents.data, startDate, endDate],
  );

  const elapsedDays = useMemo(() => countElapsedDays(startDate, endDate), [startDate, endDate]);

  const summary = useMemo(
    () =>
      computeKpiSummary({
        officers: filteredOfficers,
        attendance: filteredAttendance,
        executions: filteredExecutions,
        incidents: filteredIncidents,
        elapsedDays,
      }),
    [filteredOfficers, filteredAttendance, filteredExecutions, filteredIncidents, elapsedDays],
  );

  const rows = useMemo(
    () =>
      computeOfficerKpiRows({
        officers: filteredOfficers,
        attendance: filteredAttendance,
        executions: filteredExecutions,
        incidentScore: summary.incidentScore,
        elapsedDays,
      }),
    [filteredOfficers, filteredAttendance, filteredExecutions, summary.incidentScore, elapsedDays],
  );

  const pendingCount = useMemo(
    () => filteredExecutions.filter((e) => e.verificationStatus === "PENDING").length,
    [filteredExecutions],
  );
  const rejectedCount = useMemo(
    () => filteredExecutions.filter((e) => e.verificationStatus === "REJECTED").length,
    [filteredExecutions],
  );

  const breakdownChart = useMemo(
    () => [
      { komponen: "Kehadiran (25%)", skor: summary.attendanceScore, color: "#1E4B8F" },
      { komponen: "Kepatuhan (35%)", skor: summary.taskScore, color: "#2E7D5B" },
      { komponen: "Kualitas (25%)", skor: summary.photoScore, color: "#B7791F" },
      { komponen: "Respons (15%)", skor: summary.incidentScore, color: "#2B7A8C" },
    ],
    [summary],
  );

  // Tren Kinerja 6 Bulan Terakhir (Hal. 6)
  const trend6m = useMemo(() => {
    return last6Months.map((ym) => {
      const b = monthBounds(ym);
      const days = Math.max(1, countElapsedDays(b.start, b.end));
      const att = attendance6m.data.filter(
        (a) =>
          a.dateKey >= b.start &&
          a.dateKey <= b.end &&
          (divFilter === "ALL" ? true : a.division === divFilter),
      );
      const exec = executions6m.data.filter(
        (e) =>
          e.dateKey >= b.start &&
          e.dateKey <= b.end &&
          (divFilter === "ALL" ? true : e.division === divFilter),
      );
      const inc = incidents.data.filter((t) => {
        const key = t.createdAt?.toDate ? toDateKey(t.createdAt.toDate()) : "";
        return key >= b.start && key <= b.end;
      });
      const kpi = computeKpiSummary({
        officers: filteredOfficers,
        attendance: att,
        executions: exec,
        incidents: inc,
        elapsedDays: days,
      });
      return {
        bulan: ym,
        Kehadiran: kpi.attendanceScore,
        Kepatuhan: kpi.taskScore,
        Kualitas: kpi.photoScore,
        Total: kpi.totalScore,
      };
    });
  }, [last6Months, attendance6m.data, executions6m.data, incidents.data, filteredOfficers, divFilter]);

  // Rekap Tugas per Kategori (Cleaning vs Security)
  const categoryRecap = useMemo(() => {
    const build = (div: Division, label: string) => {
      const list = filteredExecutions.filter((e) => e.division === div);
      const done = list.reduce((s, e) => s + e.checklistDone, 0);
      const total = list.reduce((s, e) => s + e.checklistTotal, 0);
      const pct = total > 0 ? Math.round((done / total) * 100) : 0;
      return { div, label, reports: list.length, done, total, pct };
    };
    return [build("CLEANING", "Cleaning Service"), build("SECURITY", "Security / Patroli")];
  }, [filteredExecutions]);

  function handleExportCsv() {
    const headers = [
      "Periode",
      "NIP",
      "Nama Petugas",
      "Divisi",
      "Hadir (Hari)",
      "Target (Hari)",
      "Skor Kehadiran (25%)",
      "Checklist Selesai",
      "Checklist Total",
      "Skor Tugas (35%)",
      "Foto Disetujui",
      "Foto Ditolak",
      "Skor Kualitas Foto (25%)",
      "Skor Respons Tiket (15%)",
      "Skor Total KPI",
    ];
    const periode = `${startDate} s/d ${endDate}`;
    const body = rows.map((r) => [
      periode,
      r.nip,
      r.nama,
      r.divisi,
      r.hadirHari,
      r.targetHari,
      r.attendanceScore,
      r.checklistDone,
      r.checklistTotal,
      r.taskScore,
      r.approvedPhotos,
      r.rejectedPhotos,
      r.photoScore,
      summary.incidentScore,
      r.totalScore,
    ]);
    const csv =
      "\uFEFF" +
      [headers, ...body].map((row) => row.map(escapeCsv).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `laporan-kpi-${startDate}_${endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const errors = [officers, attendance6m, executions6m, incidents].map((x) => x.error).filter(Boolean);
  const kpiTone =
    summary.totalScore >= 85 ? "success" : summary.totalScore >= 70 ? "warning" : "danger";
  const kpiPredicate =
    summary.totalScore >= 90
      ? "Sangat Baik"
      : summary.totalScore >= 80
        ? "Baik"
        : summary.totalScore >= 70
          ? "Cukup"
          : "Perlu Evaluasi";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1>Dashboard Kinerja, KPI &amp; SLA</h1>
          <p className="text-sm text-muted">
            Bobot: Kehadiran {KPI_WEIGHTS.attendance * 100}% · Kepatuhan {KPI_WEIGHTS.tasks * 100}% ·
            Kualitas Foto {KPI_WEIGHTS.photoQuality * 100}% · Respons {KPI_WEIGHTS.incidentResponse * 100}%.
          </p>
        </div>
        <div className="no-print flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="btn-secondary btn-sm !min-h-[40px]"
          >
            <Icon name="print" size={16} />
            Cetak / PDF
          </button>
          <button
            type="button"
            disabled={rows.length === 0}
            onClick={handleExportCsv}
            className="btn-primary btn-sm !min-h-[40px]"
          >
            <Icon name="download" size={16} />
            Export Excel / CSV
          </button>
        </div>
      </div>

      {errors.length > 0 && (
        <div className="flex gap-2 rounded-md bg-warning-container p-3 text-sm text-warning-text">
          <Icon name="info" size={18} />
          Sebagian data gagal dimuat: {errors[0]}
        </div>
      )}

      {/* Filter periode & divisi */}
      <div className="no-print card grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="lap-month" className="label">
            Periode Bulan
          </label>
          <input
            id="lap-month"
            type="month"
            value={month}
            onChange={(e) => onMonthChange(e.target.value)}
            className="input !min-h-[40px]"
          />
        </div>
        <div>
          <label htmlFor="lap-start" className="label">
            Dari Tanggal
          </label>
          <input
            id="lap-start"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="input !min-h-[40px]"
          />
        </div>
        <div>
          <label htmlFor="lap-end" className="label">
            Sampai Tanggal
          </label>
          <input
            id="lap-end"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="input !min-h-[40px]"
          />
        </div>
        <div>
          <label htmlFor="lap-div" className="label">
            Divisi
          </label>
          <select
            id="lap-div"
            value={divFilter}
            onChange={(e) => setDivFilter(e.target.value as "ALL" | Division)}
            className="input !min-h-[40px]"
          >
            <option value="ALL">Semua divisi</option>
            <option value="CLEANING">Cleaning</option>
            <option value="SECURITY">Security</option>
          </select>
        </div>
      </div>

      {/* Baris 5 Kartu Metrik Atas (Hal. 6) */}
      <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
        <StatCard
          label="Total Petugas Aktif"
          icon="people"
          value={filteredOfficers.length}
          hint={`${elapsedDays} hari berjalan`}
        />
        <StatCard
          label="Kehadiran Valid"
          icon="check"
          value={`${summary.attendanceScore}%`}
          tone="success"
          hint={`${summary.validAttendanceDays}/${summary.expectedAttendanceDays} hari-orang`}
        />
        <StatCard
          label="Tugas Selesai"
          icon="check"
          value={summary.checklistDone}
          hint={`Dari ${summary.checklistTotal} item (${summary.taskScore}%)`}
        />
        <StatCard
          label="Menunggu Audit"
          icon="schedule"
          value={pendingCount}
          tone={pendingCount > 0 ? "warning" : "default"}
          hint="Laporan belum diverifikasi"
        />
        <StatCard
          label="Perlu Perbaikan"
          icon="error"
          value={rejectedCount}
          tone={rejectedCount > 0 ? "danger" : "success"}
          hint={`${summary.approvedPhotos} foto disetujui`}
        />
      </div>

      {/* Baris Visualisasi 3 Kolom: Bobot KPI | Capaian Bar | Skor Kinerja Total (Hal. 6) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-12">
        <section className="card min-w-0 overflow-hidden 2xl:col-span-4">
          <SectionHeader title="Komposisi Bobot KPI" />
          <div className="flex flex-col items-center gap-4">
            <div className="relative h-40 w-40 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={WEIGHT_SLICES} dataKey="value" innerRadius={42} outerRadius={64} stroke="none">
                    {WEIGHT_SLICES.map((s) => (
                      <Cell key={s.name} fill={s.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    wrapperStyle={{ zIndex: 20, maxWidth: "200px" }}
                    contentStyle={{ borderRadius: 8, borderColor: "#DDE3EC", fontSize: 12 }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-base font-bold text-ink">100%</span>
                <span className="text-[10px] text-muted">Total</span>
              </div>
            </div>
            <div className="w-full space-y-2 text-xs">
              {WEIGHT_SLICES.map((s) => (
                <div key={s.name} className="flex items-center justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-2 text-muted">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
                    <span className="truncate">{s.name}</span>
                  </span>
                  <span className="shrink-0 whitespace-nowrap font-semibold text-ink tabular-nums">{s.value}%</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="card min-w-0 overflow-hidden 2xl:col-span-5">
          <SectionHeader title="Capaian KPI Periode Ini (%)" />
          <div className="h-52 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={breakdownChart} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DDE3EC" vertical={false} />
                <XAxis dataKey="komponen" tick={{ fill: "#55627A", fontSize: 11 }} stroke="#DDE3EC" />
                <YAxis domain={[0, 100]} tick={{ fill: "#55627A", fontSize: 11 }} stroke="#DDE3EC" />
                <Tooltip cursor={{ fill: "#EEF2F7" }} contentStyle={{ borderRadius: 8, borderColor: "#DDE3EC" }} />
                <Bar dataKey="skor" name="Skor (%)" radius={[4, 4, 0, 0]}>
                  {breakdownChart.map((b) => (
                    <Cell key={b.komponen} fill={b.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card flex min-w-0 flex-col items-center justify-center bg-bps text-center text-white lg:col-span-2 2xl:col-span-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-white/80">
            Skor Kinerja (KPI)
          </div>
          <div className="mt-2 text-5xl font-bold tracking-display tabular-nums">
            {summary.totalScore}%
          </div>
          <div className="mt-3">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                kpiTone === "success"
                  ? "bg-success text-white"
                  : kpiTone === "warning"
                    ? "bg-warning text-white"
                    : "bg-danger text-white"
              }`}
            >
              {kpiPredicate}
            </span>
          </div>
          <div className="mt-3 text-[11px] text-white/75 tabular-nums">
            {startDate} s/d {endDate}
          </div>
        </section>
      </div>

      {/* Tren 6 Bulan & Rekap Kategori (Hal. 6) */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <section className="card min-w-0 overflow-hidden xl:col-span-7">
          <SectionHeader title="Tren Kinerja 6 Bulan Terakhir" />
          <div className="h-60 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trend6m} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DDE3EC" vertical={false} />
                <XAxis dataKey="bulan" tick={{ fill: "#55627A", fontSize: 11 }} stroke="#DDE3EC" />
                <YAxis domain={[0, 100]} tick={{ fill: "#55627A", fontSize: 11 }} stroke="#DDE3EC" />
                <Tooltip contentStyle={{ borderRadius: 8, borderColor: "#DDE3EC" }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="Total" stroke="#0D3B7A" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="Kehadiran" stroke="#1E4B8F" strokeWidth={1.5} dot={{ r: 2.5 }} />
                <Line type="monotone" dataKey="Kepatuhan" stroke="#2E7D5B" strokeWidth={1.5} dot={{ r: 2.5 }} />
                <Line type="monotone" dataKey="Kualitas" stroke="#B7791F" strokeWidth={1.5} dot={{ r: 2.5 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card min-w-0 overflow-hidden xl:col-span-5">
          <SectionHeader title="Rekap Tugas per Kategori" />
          <div className="space-y-4">
            {categoryRecap.map((c) => (
              <div key={c.div} className="rounded-md border border-outline bg-canvas p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <DivisionChip division={c.div} />
                  <span className="whitespace-nowrap text-sm font-bold text-ink tabular-nums">{c.pct}%</span>
                </div>
                <div className="mt-2">
                  <FlatProgressBar value={c.pct} tone={c.div === "CLEANING" ? "primary" : "success"} />
                </div>
                <div className="mt-1.5 flex justify-between text-xs text-muted tabular-nums">
                  <span>{c.reports} laporan</span>
                  <span>
                    {c.done}/{c.total} checklist selesai
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Tabel rekap per petugas */}
      <section className="card overflow-x-auto !p-0">
        <div className="border-b border-outline px-4 py-3">
          <h2>Rekap KPI per Petugas</h2>
        </div>
        <table className="table-flat min-w-[820px]">
          <thead>
            <tr>
              <th>Petugas</th>
              <th>Divisi</th>
              <th>Kehadiran (25%)</th>
              <th>Tugas (35%)</th>
              <th>Kualitas Foto (25%)</th>
              <th>Skor Total</th>
            </tr>
          </thead>
          <tbody>
            {officers.loading && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-muted">
                  Menghitung KPI...
                </td>
              </tr>
            )}
            {!officers.loading && rows.length === 0 && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-muted">
                  Belum ada petugas aktif untuk periode ini.
                </td>
              </tr>
            )}
            {rows.map((r) => {
              const tone = r.totalScore >= 85 ? "success" : r.totalScore >= 70 ? "warning" : "danger";
              return (
                <tr key={r.userId} className="hover:bg-canvas/70">
                  <td>
                    <div className="font-semibold text-ink">{r.nama}</div>
                    <div className="text-xs text-muted tabular-nums">{r.nip}</div>
                  </td>
                  <td>
                    <DivisionChip division={r.divisi} />
                  </td>
                  <td className="tabular-nums">
                    <div className="font-semibold">{r.attendanceScore}%</div>
                    <div className="text-xs text-muted">
                      {r.hadirHari}/{r.targetHari} hari
                    </div>
                  </td>
                  <td className="tabular-nums">
                    <div className="font-semibold">{r.taskScore}%</div>
                    <div className="text-xs text-muted">
                      {r.checklistDone}/{r.checklistTotal} item
                    </div>
                  </td>
                  <td className="tabular-nums">
                    <div className="font-semibold">{r.photoScore}%</div>
                    <div className="text-xs text-muted">
                      {r.approvedPhotos} OK · {r.rejectedPhotos} ditolak
                    </div>
                  </td>
                  <td className="w-40">
                    <div className="flex items-center gap-2">
                      <StatusChip label={`${r.totalScore}%`} icon="chart" tone={tone} />
                      <div className="flex-1">
                        <FlatProgressBar
                          value={r.totalScore}
                          tone={tone === "danger" ? "danger" : "success"}
                        />
                      </div>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
