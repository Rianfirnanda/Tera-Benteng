import { useMemo, useState } from "react";
import { collection, query, where } from "firebase/firestore";
import {
  Bar,
  BarChart,
  CartesianGrid,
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

function escapeCsv(val: string | number): string {
  const s = String(val);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export default function LaporanPage() {
  const currentMonth = toDateKey().slice(0, 7);
  const initialBounds = monthBounds(currentMonth);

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
  const attendance = useCollection<AttendanceLogDoc>(
    () =>
      query(
        collection(db, COLLECTIONS.attendanceLogs),
        where("dateKey", ">=", startDate),
        where("dateKey", "<=", endDate),
      ),
    [startDate, endDate],
  );
  const executions = useCollection<ExecutionLogDoc>(
    () =>
      query(
        collection(db, COLLECTIONS.executionLogs),
        where("dateKey", ">=", startDate),
        where("dateKey", "<=", endDate),
      ),
    [startDate, endDate],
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
    () => attendance.data.filter((a) => (divFilter === "ALL" ? true : a.division === divFilter)),
    [attendance.data, divFilter],
  );
  const filteredExecutions = useMemo(
    () => executions.data.filter((e) => (divFilter === "ALL" ? true : e.division === divFilter)),
    [executions.data, divFilter],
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

  const breakdownChart = useMemo(
    () => [
      { komponen: "Kehadiran (25%)", skor: summary.attendanceScore },
      { komponen: "Tugas (35%)", skor: summary.taskScore },
      { komponen: "Kualitas Foto (25%)", skor: summary.photoScore },
      { komponen: "Respons Tiket (15%)", skor: summary.incidentScore },
    ],
    [summary],
  );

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

  const errors = [officers, attendance, executions, incidents].map((x) => x.error).filter(Boolean);
  const kpiTone =
    summary.totalScore >= 85 ? "success" : summary.totalScore >= 70 ? "warning" : "danger";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1>Laporan KPI &amp; SLA</h1>
          <p className="text-sm text-muted">
            Bobot penilaian: Kehadiran {KPI_WEIGHTS.attendance * 100}% · Tugas{" "}
            {KPI_WEIGHTS.tasks * 100}% · Kualitas foto {KPI_WEIGHTS.photoQuality * 100}% · Respons
            tiket {KPI_WEIGHTS.incidentResponse * 100}%.
          </p>
        </div>
        <button
          type="button"
          disabled={rows.length === 0}
          onClick={handleExportCsv}
          className="btn-primary btn-sm !min-h-[40px]"
        >
          <Icon name="download" size={16} />
          Export CSV
        </button>
      </div>

      {errors.length > 0 && (
        <div className="flex gap-2 rounded-md bg-warning-container p-3 text-sm text-warning-text">
          <Icon name="info" size={18} />
          Sebagian data gagal dimuat: {errors[0]}
        </div>
      )}

      {/* Filter periode & divisi */}
      <div className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="lap-month" className="label">
            Pilih Bulan (cepat)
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

      {/* Ringkasan KPI */}
      <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label="Skor Total KPI"
          icon="chart"
          value={`${summary.totalScore}%`}
          tone={kpiTone}
          progress={summary.totalScore}
          hint={`${elapsedDays} hari berjalan · ${filteredOfficers.length} petugas`}
        />
        <StatCard
          label="Kehadiran (25%)"
          icon="people"
          value={`${summary.attendanceScore}%`}
          progress={summary.attendanceScore}
          hint={`${summary.validAttendanceDays}/${summary.expectedAttendanceDays} hari-orang valid`}
        />
        <StatCard
          label="Tugas (35%)"
          icon="check"
          value={`${summary.taskScore}%`}
          progress={summary.taskScore}
          hint={`${summary.checklistDone}/${summary.checklistTotal} item checklist`}
        />
        <StatCard
          label="Kualitas Foto (25%)"
          icon="photo"
          value={`${summary.photoScore}%`}
          progress={summary.photoScore}
          hint={`${summary.approvedPhotos}/${summary.auditedPhotos} foto disetujui`}
        />
        <StatCard
          label="Respons Tiket (15%)"
          icon="siren"
          value={`${summary.incidentScore}%`}
          progress={summary.incidentScore}
          hint={
            summary.totalIncidents === 0
              ? "Tidak ada insiden"
              : `${summary.resolvedIncidents}/${summary.totalIncidents} tiket selesai`
          }
        />
      </div>

      {/* Grafik komponen KPI */}
      <section className="card">
        <SectionHeader title="Perbandingan Komponen KPI (%)" />
        <div className="h-64">
          <ResponsiveContainer>
            <BarChart data={breakdownChart}>
              <CartesianGrid strokeDasharray="3 3" stroke="#DDE3EC" vertical={false} />
              <XAxis dataKey="komponen" tick={{ fill: "#55627A", fontSize: 12 }} stroke="#DDE3EC" />
              <YAxis domain={[0, 100]} tick={{ fill: "#55627A", fontSize: 12 }} stroke="#DDE3EC" />
              <Tooltip cursor={{ fill: "#EEF2F7" }} contentStyle={{ borderRadius: 8, borderColor: "#DDE3EC" }} />
              <Bar dataKey="skor" name="Skor (%)" fill="#1E4B8F" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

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
