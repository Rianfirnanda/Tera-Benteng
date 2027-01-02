import { useMemo, useState } from "react";
import { collection, doc, getDocs, query, serverTimestamp, where, writeBatch } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useDemoMode } from "../lib/demoMode";
import { getDemoData } from "../data/dummyData";
import { useCollection } from "../lib/hooks/useCollection";
import {
  COLLECTIONS,
  type AttendanceLogDoc,
  type CheckpointDoc,
  type Division,
  type ExecutionLogDoc,
  type ShiftScheduleDoc,
  type UserProfileDoc,
  type WithId,
} from "../lib/types";
import { errorText } from "../lib/errors";
import { downloadCsv } from "../utils/csv";
import { addDaysKey, clock, formatDateKey, toDateKey, weekdayOf } from "../utils/date";
import Icon, { type IconName } from "../components/Icon";
import AssignmentPanel from "../components/AssignmentPanel";
import ScheduleImport from "../components/ScheduleImport";
import ShiftForm, { type ShiftPlan } from "../components/ShiftForm";
import ShiftTypesPanel from "../components/ShiftTypesPanel";
import { useShiftTypes } from "../lib/hooks/useShiftTypes";
import { notify } from "../lib/toast";
import { hoursOf, isOff, shiftLabel, shiftShort, shiftTone, shortRange } from "../utils/shift";
import { Avatar, Donut, Empty, Notice, SkeletonRows, StatusChip, divisionLabel } from "../components/ui";

const mondayOf = (key: string) => addDaysKey(key, -((weekdayOf(key) + 6) % 7));
const DAY = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const WEEK_HEADERS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const MONTH_NAMES = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const pct = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 1000) / 10 : 0);
const fmtPct = (n: number) => `${n.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;
function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y!, m! - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function buildMonthGrid(ym: string): { key: string; inMonth: boolean; dayNum: number; isSunday: boolean }[] {
  const [y, m] = ym.split("-").map(Number);
  const firstKey = `${y}-${String(m).padStart(2, "0")}-01`;
  const startKey = mondayOf(firstKey);
  return Array.from({ length: 42 }, (_, i) => {
    const key = addDaysKey(startKey, i);
    const inMonth = key.startsWith(ym);
    return {
      key,
      inMonth,
      dayNum: Number(key.slice(8)),
      isSunday: weekdayOf(key) === 0,
    };
  });
}

function monthLabel(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return `${MONTH_NAMES[(m ?? 1) - 1] ?? ""} ${y ?? ""}`;
}

function SummaryCard({
  title,
  value,
  sub,
  icon,
  iconColor,
  cardClass,
}: {
  title: string;
  value: string;
  sub: string;
  icon: IconName;
  iconColor: string;
  cardClass: string;
}) {
  return (
    <div className={`flex items-center gap-3.5 rounded-xl border p-4 shadow-sm ${cardClass}`}>
      <span className={`hidden @md:grid h-12 w-12 shrink-0 place-items-center rounded-xl text-white shadow-sm ${iconColor}`}>
        <Icon name={icon} size={24} />
      </span>
      <div className="min-w-0">
        <div className="text-[13px] font-semibold text-ink/80">{title}</div>
        <div className="mt-0.5 font-head text-[23px] font-bold leading-7 tabular-nums text-shell">{value}</div>
        <div className="mt-0.5 truncate text-[13px] font-medium tabular-nums text-muted">{sub}</div>
      </div>
    </div>
  );
}

interface DailyShiftRow {
  id: string;
  officer?: WithId<UserProfileDoc>;
  nama: string;
  divisi: Division;
  shiftName: string;
  shiftShort: string;
  timeRange: string;
  status: "Hadir" | "Terlaksana" | "Terjadwal" | "Libur" | "Belum dijadwalkan";
  taskCount: number;
  photo?: string;
}

export default function JadwalPage() {
  const { can, isField } = useAuth();
  const { types } = useShiftTypes();
  const [demoMode] = useDemoMode();
  const canEdit = can("schedules") && !demoMode;
  const today = toDateKey();

  const [selectedDate, setSelectedDate] = useState(today);
  const demo = useMemo(() => (demoMode ? getDemoData(selectedDate) : null), [demoMode, selectedDate]);
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const [monday, setMonday] = useState(() => mondayOf(today));
  const [activeTab, setActiveTab] = useState<"shift" | "assign" | "tasks" | "types">("shift");
  const [shiftView, setShiftView] = useState<"daily" | "matrix">("daily");
  const [division, setDivision] = useState<"ALL" | Division>("ALL");
  const [shiftFilter, setShiftFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");

  const [busy, setBusy] = useState(false);
  const [importing, setImporting] = useState(false);
  const [form, setForm] = useState<{ day: string; person?: string; schedule?: ShiftScheduleDoc } | null>(null);

  const lastMonday = addDaysKey(monday, -7);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDaysKey(monday, i)), [monday]);
  const monthGrid = useMemo(() => buildMonthGrid(month), [month]);
  const queryStart = lastMonday < monthGrid[0]!.key ? lastMonday : monthGrid[0]!.key;
  const queryEnd = days[6]! > monthGrid[monthGrid.length - 1]!.key ? days[6]! : monthGrid[monthGrid.length - 1]!.key;
  const monthStart = `${month}-01`;
  const monthEnd = `${month}-31`;

  // Firestore real-time collections
  const officers = useCollection<UserProfileDoc>(
    () => query(collection(db, COLLECTIONS.users), where("status", "==", "ACTIVE")),
    [],
  );
  const shifts = useCollection<ShiftScheduleDoc>(
    () => query(collection(db, COLLECTIONS.shiftSchedules), where("dateLabel", ">=", queryStart), where("dateLabel", "<=", queryEnd)),
    [queryStart, queryEnd],
  );
  const checkpoints = useCollection<CheckpointDoc>(() => collection(db, COLLECTIONS.checkpoints), []);
  const attendance = useCollection<AttendanceLogDoc>(
    () => query(collection(db, COLLECTIONS.attendanceLogs), where("dateKey", "==", selectedDate)),
    [selectedDate],
  );
  const dayReports = useCollection<ExecutionLogDoc>(
    () => query(collection(db, COLLECTIONS.executionLogs), where("dateKey", "==", selectedDate)),
    [selectedDate],
  );
  const monthReports = useCollection<ExecutionLogDoc>(
    () => query(collection(db, COLLECTIONS.executionLogs), where("dateKey", ">=", monthStart), where("dateKey", "<=", monthEnd)),
    [monthStart, monthEnd],
  );

  const officersData = useMemo(() => (demo ? demo.users : officers.data).filter((u) => u.status === "ACTIVE" && isField(u)), [demo, officers.data, isField]);
  const shiftsData = demo ? demo.shifts : shifts.data;
  const checkpointsData = demo ? demo.checkpoints : checkpoints.data;
  const attendanceData = demo ? demo.attendance : attendance.data;
  const dayReportsData = demo ? demo.executions : dayReports.data;
  const monthReportsData = demo ? demo.executions : monthReports.data;

  const byCell = useMemo(() => {
    const m = new Map<string, WithId<ShiftScheduleDoc>[]>();
    for (const s of shiftsData) {
      m.set(`${s.userId}|${s.dateLabel}`, [...(m.get(`${s.userId}|${s.dateLabel}`) ?? []), s]);
    }
    return m;
  }, [shiftsData]);

  const scheduledDates = useMemo(() => {
    const set = new Set<string>();
    for (const s of shiftsData) {
      if (!isOff(s)) set.add(s.dateLabel);
    }
    return set;
  }, [shiftsData]);

  const presentIds = useMemo(() => new Set(attendanceData.map((a) => a.userId)), [attendanceData]);

  const people = useMemo(
    () =>
      officersData
        .filter((o) => division === "ALL" || o.divisi === division)
        .sort((a, b) => a.divisi.localeCompare(b.divisi) || a.nama.localeCompare(b.nama)),
    [officersData, division],
  );

  // Pilih tanggal di kalender -> sinkronkan minggu aktif
  const handleSelectDate = (d: string) => {
    setSelectedDate(d);
    setMonday(mondayOf(d));
    if (!d.startsWith(month)) setMonth(d.slice(0, 7));
  };

  function entry(o: WithId<UserProfileDoc>, dayKey: string, shiftName: string, timeRange: string) {
    return {
      userId: o.id,
      dayLabel: DAY[weekdayOf(dayKey)]!,
      dateLabel: dayKey,
      timeRange,
      shiftName,
      division: o.divisi,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
  }

  async function run(fill: (batch: ReturnType<typeof writeBatch>) => number, done?: (n: number) => string) {
    setBusy(true);
    try {
      const batch = writeBatch(db);
      const n = fill(batch);
      if (n > 0) await batch.commit();
      if (done) notify(done(n));
      return true;
    } catch (e) {
      notify(errorText(e, "Jadwal gagal disimpan. Coba lagi."), "danger");
      return false;
    } finally {
      setBusy(false);
    }
  }

  const setShift = (o: WithId<UserProfileDoc>, dayKey: string, name: string) =>
    run((batch) => {
      byCell.get(`${o.id}|${dayKey}`)?.forEach((s) => batch.delete(doc(db, COLLECTIONS.shiftSchedules, s.id)));
      const shift = types.find((s) => s.name === name);
      if (shift) batch.set(doc(collection(db, COLLECTIONS.shiftSchedules)), entry(o, dayKey, shift.name, shift.timeRange));
      return 1;
    }, () => `Jadwal ${o.nama}, ${formatDateKey(dayKey)}, disimpan.`);

  /** Jadwal lama pada hari yang sama diganti. Jadwal di luar rentang yang sedang dimuat tidak terlihat di sini, jadi diambil dulu. */
  const savePlan = async (p: ShiftPlan) => {
    const first = p.days[0]!;
    const lastDay = p.days[p.days.length - 1]!;
    let old = shifts.data;
    if (first < queryStart || lastDay > queryEnd) {
      try {
        old = (await getDocs(query(collection(db, COLLECTIONS.shiftSchedules), where("dateLabel", ">=", first), where("dateLabel", "<=", lastDay)))).docs.map((d) => ({ id: d.id, ...(d.data() as ShiftScheduleDoc) }));
      } catch (e) {
        notify(errorText(e, "Jadwal gagal disimpan. Coba lagi."), "danger");
        return;
      }
    }
    const ids = new Set(p.people.map((o) => o.id));
    const dates = new Set(p.days);
    const ok = await run((batch) => {
      old.filter((s) => ids.has(s.userId) && dates.has(s.dateLabel)).forEach((s) => batch.delete(doc(db, COLLECTIONS.shiftSchedules, s.id)));
      for (const o of p.people) for (const d of p.days) batch.set(doc(collection(db, COLLECTIONS.shiftSchedules)), entry(o, d, p.shiftName, p.timeRange));
      return p.people.length * p.days.length;
    }, (n) => `${n} jadwal ${p.shiftName} disimpan.`);
    if (ok) setForm(null);
  };

  const copyLastWeek = () =>
    run(
      (batch) => {
        let n = 0;
        for (const o of people)
          for (const d of days) {
            const old = byCell.get(`${o.id}|${addDaysKey(d, -7)}`)?.[0];
            if (!old || byCell.has(`${o.id}|${d}`)) continue;
            batch.set(doc(collection(db, COLLECTIONS.shiftSchedules)), entry(o, d, old.shiftName, old.timeRange));
            n++;
          }
        return n;
      },
      (n) => (n ? `${n} jadwal disalin dari minggu lalu` : "Tidak ada jadwal minggu lalu yang bisa disalin"),
    );

  const handleExportCsv = () => {
    const header = ["Nama Petugas", "Unit", ...days.map((d) => `${DAY[weekdayOf(d)]!.slice(0, 3)} ${d}`)];
    const rows = people.map((o) => [
      o.nama,
      divisionLabel(o.divisi),
      ...days.map((d) => byCell.get(`${o.id}|${d}`)?.[0]?.shiftName ?? "-"),
    ]);
    downloadCsv(`jadwal-shift-${days[0]}-sd-${days[6]}.csv`, [header, ...rows], ";");
  };

  const totalOfficers = officersData.length;
  const csOfficers = officersData.filter((o) => o.divisi === "CLEANING").length;
  const secOfficers = officersData.filter((o) => o.divisi === "SECURITY").length;

  const cpTotal = checkpointsData.length;
  const cpCs = checkpointsData.filter((c) => c.division === "CLEANING").length;
  const cpSec = checkpointsData.filter((c) => c.division === "SECURITY").length;

  // Status pengerjaan titik hari terpilih
  const cpStates = useMemo(() => {
    return checkpointsData.map((cp) => {
      const mine = dayReportsData.filter((r) => r.checkpointId === cp.id);
      const latest = mine[0];
      const status: "done" | "proc" | "none" = mine.some((r) => r.verificationStatus === "APPROVED")
        ? "done"
        : mine.some((r) => r.verificationStatus === "PENDING")
          ? "proc"
          : "none";
      return { cp, status, latest };
    });
  }, [checkpointsData, dayReportsData]);

  const doneToday = cpStates.filter((x) => x.status === "done").length;
  const procToday = cpStates.filter((x) => x.status === "proc").length;
  const noneToday = Math.max(cpTotal - doneToday - procToday, 0);

  const monthTaskTotal = monthReportsData.length > 0 ? monthReportsData.length : cpTotal;
  const monthTaskCs = monthReportsData.length > 0
      ? monthReportsData.filter((r) => r.division === "CLEANING").length
      : cpCs;
  const monthTaskSec = monthReportsData.length > 0
      ? monthReportsData.filter((r) => r.division === "SECURITY").length
      : cpSec;

  const scheduledTodayCount = useMemo(() => {
    return officersData.filter((o) => {
      const s = byCell.get(`${o.id}|${selectedDate}`)?.[0];
      return s && !isOff(s);
    }).length;
  }, [officersData, byCell, selectedDate]);

  const distributedTasks = scheduledTodayCount > 0 ? cpTotal : 0;
  const coveragePct = cpTotal > 0 ? Math.round((distributedTasks / cpTotal) * 100) : 0;

  // Bangun baris harian untuk tab "Jadwal Shift"
  const dailyRows = useMemo<DailyShiftRow[]>(() => {
    const perCs = csOfficers > 0 ? Math.max(1, Math.round(cpCs / csOfficers)) : 0;
    const perSec = secOfficers > 0 ? Math.max(1, Math.round(cpSec / secOfficers)) : 0;
    return officersData
      .slice()
      .sort((a, b) => a.divisi.localeCompare(b.divisi) || a.nama.localeCompare(b.nama))
      .map((o) => {
        const s = byCell.get(`${o.id}|${selectedDate}`)?.[0];
        const shiftName = s ? shiftLabel(s.shiftName, s.timeRange) : "";
        const shiftShortName = s ? shiftShort(s.shiftName, s.timeRange) : "–";
        const timeRange = s?.timeRange ?? "";
        const isPresent = presentIds.has(o.id);
        const hasExec = dayReportsData.some((r) => r.userId === o.id);
        const status: DailyShiftRow["status"] =
          isPresent ? "Hadir" : isOff(s) ? "Libur" : hasExec ? "Terlaksana" : s ? "Terjadwal" : "Belum dijadwalkan";
        return {
          id: o.id,
          officer: demo ? undefined : o,
          nama: o.nama,
          divisi: o.divisi,
          shiftName,
          shiftShort: shiftShortName,
          timeRange,
          status,
          taskCount: !s || isOff(s) ? 0 : o.divisi === "SECURITY" ? perSec : perCs,
          photo: o.photoRef,
        };
      });
  }, [officersData, byCell, selectedDate, presentIds, dayReportsData, csOfficers, secOfficers, cpCs, cpSec, demo]);

  const filteredDailyRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dailyRows.filter((r) => {
      if (division !== "ALL" && r.divisi !== division) return false;
      if (shiftFilter !== "ALL" && r.shiftShort !== shiftFilter) return false;
      if (q && !r.nama.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [dailyRows, division, shiftFilter, search]);

  // Rincian per jenis shift pada tanggal terpilih, termasuk shift buatan sendiri.
  const shiftSummaryCards = useMemo(() => {
    const groups = new Map<string, DailyShiftRow[]>();
    for (const r of dailyRows) if (r.shiftName && r.status !== "Libur" && r.timeRange !== "Libur") groups.set(r.shiftName, [...(groups.get(r.shiftName) ?? []), r]);
    return [...groups].map(([title, rows]) => ({
      title, short: rows[0]!.shiftShort, range: rows[0]!.timeRange, officers: rows.length,
      present: rows.filter((r) => r.status === "Hadir" || r.status === "Terlaksana").length,
    })).sort((a, b) => (hoursOf(a.range)?.[0] ?? "").localeCompare(hoursOf(b.range)?.[0] ?? ""));
  }, [dailyRows]);
  const shiftNames = useMemo(() => [...new Set(dailyRows.map((r) => r.shiftShort))].filter((n) => n !== "–"), [dailyRows]);
  const unscheduled = dailyRows.filter((r) => r.status === "Belum dijadwalkan").length;

  function shiftCell(o: WithId<UserProfileDoc>, d: string) {
    const s = byCell.get(`${o.id}|${d}`)?.[0];
    const known = types.find((x) => x.name === s?.shiftName);
    const cls = s ? shiftTone(s.timeRange) : "bg-surface text-muted";
    if (!canEdit) {
      return <span className={`block rounded px-2 py-2 text-center text-sm font-semibold ${cls}`}>{s ? shiftShort(s.shiftName, s.timeRange) : "–"}</span>;
    }
    return (
      <select
        aria-label={`${o.nama}, ${formatDateKey(d)}`}
        disabled={busy}
        value={s?.shiftName ?? ""}
        title={s?.timeRange}
        onChange={(e) => void setShift(o, d, e.target.value)}
        className={`min-h-[44px] w-full min-w-[76px] cursor-pointer rounded border border-outline px-1.5 text-sm font-semibold ${cls}`}
      >
        <option value="">–</option>
        {s && !known && <option value={s.shiftName}>{shiftShort(s.shiftName, s.timeRange)}</option>}
        {types.map((x) => <option key={x.id} value={x.name}>{shiftShort(x.name)}</option>)}
      </select>
    );
  }


  return (
    <>
    <div className="no-print space-y-4 @2xl:space-y-5">
      {/* Bar Judul */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-shell text-white shadow-sm">
            <Icon name="calendar" size={24} />
          </span>
          <div className="min-w-0">
            <h1>Jadwal &amp; Penugasan</h1>
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-outline bg-surface px-3 hover:bg-surface-2">
            <Icon name="calendar" size={18} className="text-primary" />
            <span className="leading-tight">
              <span className="block text-[13px] text-muted">Periode</span>
              <input
                type="month"
                aria-label="Periode bulan"
                value={month}
                onChange={(e) => {
                  if (e.target.value) {
                    setMonth(e.target.value);
                    const first = `${e.target.value}-01`;
                    setSelectedDate(first);
                    setMonday(mondayOf(first));
                  }
                }}
                className="bg-transparent text-[13.5px] font-semibold tabular-nums text-ink focus:outline-none"
              />
            </span>
          </label>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border border-outline bg-surface px-3.5 text-[14px] font-semibold text-shell hover:bg-surface-2"
          >
            <Icon name="print" size={18} />
            <span>Cetak</span>
          </button>
          {canEdit && <button type="button" onClick={() => setImporting(true)} className="btn-secondary btn-sm !min-h-[44px]"><Icon name="download" size={18} />Impor jadwal</button>}
          {canEdit && (
            <button type="button" onClick={() => setForm({ day: selectedDate })} className="btn-primary btn-sm !min-h-[44px]">
              <Icon name="plus" size={18} />Atur jadwal
            </button>
          )}
        </div>
      </div>

      {(officers.error || shifts.error) && (
        <Notice tone="warning">Sebagian data jadwal gagal dimuat. Muat ulang halaman.</Notice>
      )}

      {/* 4 Kartu Ringkasan Gradien */}
      <div className="grid grid-cols-2 gap-3 @5xl:grid-cols-4 @5xl:gap-4">
        <SummaryCard
          title="Total Petugas"
          value={`${totalOfficers} Orang`}
          sub={`Cleaning: ${csOfficers} | Security: ${secOfficers}`}
          icon="people"
          iconColor="bg-[#1D63B8]"
          cardClass="border-[#C9DCF2] bg-gradient-to-br from-[#F3F8FE] to-[#E2EEFC]"
        />
        <SummaryCard
          title="Total Tugas Bulan Ini"
          value={`${monthTaskTotal} Tugas`}
          sub={`Cleaning: ${monthTaskCs} | Security: ${monthTaskSec}`}
          icon="calendar"
          iconColor="bg-success"
          cardClass="border-[#C3E8D8] bg-gradient-to-br from-[#F2FBF7] to-[#E1F5EC]"
        />
        <SummaryCard
          title="Tugas Terjadwal Hari Ini"
          value={`${cpTotal} Tugas`}
          sub={`Selesai: ${doneToday} | Proses: ${procToday}`}
          icon="target"
          iconColor="bg-[#E59A1B]"
          cardClass="border-[#F5DDA7] bg-gradient-to-br from-[#FFFDF5] to-[#FEF3D8]"
        />
        <SummaryCard
          title="Cakupan Penugasan"
          value={`${coveragePct}%`}
          sub={`${distributedTasks} / ${cpTotal} Tugas Terdistribusi`}
          icon="check"
          iconColor="bg-[#7C3AED]"
          cardClass="border-[#DDD6FE] bg-gradient-to-br from-[#F9F7FF] to-[#EDE9FE]"
        />
      </div>

      {/* Baris Tengah: Kalender Penugasan | Rincian Shift Hari Ini | Distribusi Tugas per Unit */}
      <div className="grid gap-4 @3xl:grid-cols-2 @6xl:grid-cols-3">
        {/* 1. Kalender Penugasan */}
        <section className="panel flex flex-col rounded-lg p-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-[15.5px]">
              <Icon name="calendar" size={18} className="text-primary" />
              Kalender Penugasan
            </h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Bulan sebelumnya"
                onClick={() => setMonth((m) => shiftMonth(m, -1))}
                className="grid h-10 w-10 cursor-pointer place-items-center rounded hover:bg-surface-2"
              >
                <Icon name="chevronLeft" size={18} />
              </button>
              <span className="min-w-[116px] text-center text-[13.5px] font-semibold text-shell">
                {monthLabel(month)}
              </span>
              <button
                type="button"
                aria-label="Bulan berikutnya"
                onClick={() => setMonth((m) => shiftMonth(m, 1))}
                className="grid h-10 w-10 cursor-pointer place-items-center rounded hover:bg-surface-2"
              >
                <Icon name="chevronRight" size={18} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[13px] font-semibold text-muted">
            {WEEK_HEADERS.map((h) => (
              <div key={h} className={`py-1 ${h === "Min" ? "text-danger" : ""}`}>
                {h}
              </div>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1 text-center text-[13px] tabular-nums">
            {monthGrid.map((cell) => {
              const isSelected = cell.key === selectedDate;
              const hasSchedule = scheduledDates.has(cell.key);
              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => handleSelectDate(cell.key)}
                  className={`relative flex h-10 cursor-pointer flex-col items-center justify-center rounded-md font-medium transition-colors ${
                    isSelected
                      ? "bg-[#1D63B8] font-bold text-white shadow-sm"
                      : !cell.inMonth
                        ? "text-muted/45 hover:bg-surface-2"
                        : cell.isSunday
                          ? "text-danger hover:bg-danger-container/50"
                          : "text-ink hover:bg-surface-2"
                  }`}
                >
                  <span>{cell.dayNum}</span>
                  {cell.inMonth && !isSelected && (
                    <span
                      aria-hidden="true"
                      className={`h-1 w-1 rounded-full ${hasSchedule ? "bg-success" : "bg-outline"}`}
                    />
                  )}
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex items-center justify-center gap-5 border-t border-outline-variant pt-2.5 text-[13px] text-muted">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-success" />
              Ada Penugasan
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-outline" />
              Tanpa Penugasan
            </span>
          </div>
        </section>

        {/* 2. Rincian Shift Hari Ini */}
        <section className="panel flex flex-col rounded-lg p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-[15.5px]">
              <Icon name="people" size={18} className="text-primary" />
              Rincian Shift Hari Ini
            </h2>
            <span className="text-[13px] font-medium text-muted">
              {formatDateKey(selectedDate, { year: "numeric" })}
            </span>
          </div>
          <div className="flex flex-1 flex-col gap-2">
            {shiftSummaryCards.length === 0 && <Empty>Belum ada jadwal pada tanggal ini.</Empty>}
            {shiftSummaryCards.map((c) => (
              <button
                key={c.title}
                type="button"
                aria-pressed={shiftFilter === c.short}
                onClick={() => { setActiveTab("shift"); setShiftView("daily"); setShiftFilter(shiftFilter === c.short ? "ALL" : c.short); }}
                className={`lift flex w-full flex-wrap items-center justify-between gap-3 rounded border p-3 text-left ${shiftFilter === c.short ? "border-primary bg-primary-container" : "border-outline-variant bg-surface"}`}
              >
                <span className="leading-tight">
                  <span className={`inline-block rounded px-2 py-0.5 text-sm font-semibold ${shiftTone(c.range)}`}>{c.title}</span>
                  <span className="mt-1 block text-sm tabular-nums text-muted">{shortRange(c.range)}</span>
                </span>
                <span className="text-sm font-semibold tabular-nums">{c.present} / {c.officers} hadir</span>
              </button>
            ))}
            {unscheduled > 0 && shiftSummaryCards.length > 0 && <p className="pt-1 text-sm text-muted">{unscheduled} petugas belum dijadwalkan.</p>}
          </div>
        </section>

        {/* 3. Distribusi Tugas per Unit */}
        <section className="panel flex flex-col rounded-lg p-4 @3xl:col-span-2 @6xl:col-span-1">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-[15.5px]">
              <Icon name="chart" size={18} className="text-primary" />
              Distribusi Tugas per Unit
            </h2>
          </div>
          <Donut unit="Titik" slices={[
            { label: "Cleaning Service", n: cpCs, color: "#1D63B8", onClick: () => { setDivision("CLEANING"); setActiveTab("tasks"); } },
            { label: "Security", n: cpSec, color: "#1F8460", onClick: () => { setDivision("SECURITY"); setActiveTab("tasks"); } },
          ]} />
        </section>
      </div>

      {/* Area Utama: Kiri (Tabs & Tabel) | Kanan (Aksi Cepat & Rekap Penugasan Hari Ini) */}
      <div className="grid items-start gap-4 @6xl:grid-cols-[minmax(0,1fr)_280px]">
        {/* Kolom Kiri */}
        <div className="min-w-0 space-y-0">
          {/* Tab Header */}
          <div className="no-print flex flex-wrap items-center justify-between gap-2">
            <div className="flex max-w-full items-end gap-1.5 overflow-x-auto [&>button]:shrink-0" role="tablist" aria-label="Tampilan jadwal dan penugasan">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "shift"}
                onClick={() => setActiveTab("shift")}
                className={`inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-t-lg border border-b-0 px-4 text-[14px] font-semibold transition-colors ${
                  activeTab === "shift"
                    ? "border-[#1D63B8] bg-[#1D63B8] text-white"
                    : "border-outline bg-surface text-shell hover:bg-surface-2"
                }`}
              >
                <Icon name="calendar" size={17} />
                Jadwal Shift
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "assign"}
                onClick={() => setActiveTab("assign")}
                className={`inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-t-lg border border-b-0 px-4 text-[14px] font-semibold transition-colors ${
                  activeTab === "assign"
                    ? "border-[#1D63B8] bg-[#1D63B8] text-white"
                    : "border-outline bg-surface text-shell hover:bg-surface-2"
                }`}
              >
                <Icon name="clipboard" size={17} />
                Pembagian Tugas
              </button>
            <button
                type="button"
                role="tab"
                aria-selected={activeTab === "tasks"}
                onClick={() => setActiveTab("tasks")}
                className={`inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-t-lg border border-b-0 px-4 text-[14px] font-semibold transition-colors ${
                  activeTab === "tasks"
                    ? "border-[#1D63B8] bg-[#1D63B8] text-white"
                    : "border-outline bg-surface text-shell hover:bg-surface-2"
                }`}
              >
                <Icon name="clipboard" size={17} />
                Status Tugas
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "types"}
                onClick={() => setActiveTab("types")}
                className={`inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-t-lg border border-b-0 px-4 text-[14px] font-semibold transition-colors ${
                  activeTab === "types" ? "border-[#1D63B8] bg-[#1D63B8] text-white" : "border-outline bg-surface text-shell hover:bg-surface-2"
                }`}
              >
                <Icon name="schedule" size={17} />
                Jenis Shift
              </button>
            </div>

            {activeTab === "shift" && (
              <div className="mb-1 inline-flex rounded-lg border border-outline bg-surface p-0.5 text-[13px] font-semibold">
                <button
                  type="button"
                  onClick={() => setShiftView("daily")}
                  className={`cursor-pointer rounded-md px-3 py-1.5 transition-colors ${
                    shiftView === "daily" ? "bg-shell text-white" : "text-muted hover:text-ink"
                  }`}
                >
                  Harian
                </button>
                <button
                  type="button"
                  onClick={() => setShiftView("matrix")}
                  className={`cursor-pointer rounded-md px-3 py-1.5 transition-colors ${
                    shiftView === "matrix" ? "bg-shell text-white" : "text-muted hover:text-ink"
                  }`}
                >
                  Mingguan
                </button>
              </div>
            )}
          </div>

          {activeTab === "types" ? <ShiftTypesPanel /> : activeTab === "assign" ? <AssignmentPanel points={checkpointsData} officers={officersData} canEdit={can("points") && !demoMode} /> : <section className="panel overflow-hidden rounded-b-lg rounded-tr-lg">
            {activeTab === "shift" && shiftView === "daily" && (
              <>
                <div className="no-print flex flex-wrap items-center justify-between gap-2.5 border-b border-outline-variant px-4 py-3">
                  <h2 className="flex items-center gap-2 text-[15px]">
                    <Icon name="people" size={18} className="text-primary" />
                    <span>
                      Jadwal Shift Petugas{" "}
                      <span className="font-normal text-muted">({formatDateKey(selectedDate, { year: "numeric" })})</span>
                    </span>
                  </h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Filter unit"
                      value={division}
                      onChange={(e) => setDivision(e.target.value as "ALL" | Division)}
                      className="input !min-h-[36px] !w-auto py-1 text-[13px]"
                    >
                      <option value="ALL">Semua Unit</option>
                      <option value="CLEANING">Cleaning Service</option>
                      <option value="SECURITY">Security</option>
                    </select>
                    <select
                      aria-label="Filter shift"
                      value={shiftFilter}
                      onChange={(e) => setShiftFilter(e.target.value)}
                      className="input !min-h-[36px] !w-auto py-1 text-[13px]"
                    >
                      <option value="ALL">Semua Shift</option>
                      {shiftNames.map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                    <div className="relative">
                      <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted">
                        <Icon name="search" size={15} />
                      </span>
                      <input
                        type="search"
                        aria-label="Cari petugas"
                        placeholder="Cari petugas..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="input !min-h-[36px] w-40 pl-8 text-[13px]"
                      />
                    </div>
                  </div>
                </div>

                {officers.loading ? (
                  <SkeletonRows rows={6} />
                ) : filteredDailyRows.length === 0 ? (
                  <Empty>
                    {officers.data.length === 0 ? (
                      "Belum ada petugas aktif."
                    ) : (
                      "Tidak ada petugas yang cocok dengan filter."
                    )}
                  </Empty>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="table-flat !text-[13.5px]">
                      <caption className="sr-only">Jadwal shift petugas harian</caption>
                      <thead>
                        <tr className="bg-shell text-white [&>th]:!border-b-0 [&>th]:!py-2.5 [&>th]:!font-semibold [&>th]:!text-white">
                          <th scope="col" className="w-11 text-center">No</th>
                          <th scope="col">Nama Petugas</th>
                          <th scope="col">Unit</th>
                          <th scope="col" className="text-center">Shift</th>
                          <th scope="col">Waktu</th>
                          <th scope="col">Status</th>
                          <th scope="col">Penugasan</th>
                          <th scope="col" className="w-14 text-center">Aksi</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredDailyRows.map((row, idx) => (
                          <tr key={row.id}>
                            <td className="text-center font-semibold tabular-nums">{idx + 1}</td>
                            <th scope="row" className="!font-semibold">
                              <span className="flex items-center gap-2.5 whitespace-nowrap">
                                <Avatar name={row.nama} photo={row.photo} />
                                <span>{row.nama}</span>
                              </span>
                            </th>
                            <td className="whitespace-nowrap">{row.divisi === "SECURITY" ? "Security" : "Cleaning Service"}</td>
                            <td className="whitespace-nowrap text-center">
                              <span className={`inline-flex min-w-[66px] items-center justify-center rounded-md px-2.5 py-0.5 text-[13px] font-semibold ${shiftTone(row.timeRange || "Libur")}`}>{row.shiftShort}</span>
                            </td>
                            <td className="whitespace-nowrap tabular-nums text-muted">{shortRange(row.timeRange) || "–"}</td>
                            <td className="whitespace-nowrap">
                              {row.status === "Hadir" ? (
                                <StatusChip label="Hadir" icon="check" tone="success" />
                              ) : row.status === "Terlaksana" ? (
                                <StatusChip label="Terlaksana" icon="check" tone="primary" />
                              ) : row.status === "Belum dijadwalkan" ? (
                                <StatusChip label="Belum dijadwalkan" icon="error" tone="neutral" />
                              ) : row.status === "Libur" ? (
                                <StatusChip label="Libur" icon="schedule" tone="neutral" />
                              ) : (
                                <StatusChip label="Terjadwal" icon="schedule" tone="warning" />
                              )}
                            </td>
                            <td className="whitespace-nowrap font-semibold tabular-nums">{row.taskCount} Tugas</td>
                            <td className="text-center">
                              <button
                                type="button"
                                disabled={!canEdit || !row.officer}
                                onClick={() => setForm({ day: selectedDate, person: row.id, schedule: byCell.get(`${row.id}|${selectedDate}`)?.[0] })}
                                aria-label={`Ubah jadwal ${row.nama}`}
                                title="Ubah jadwal"
                                className="inline-grid h-11 w-11 cursor-pointer place-items-center rounded-md text-[#1D63B8] hover:bg-[#E3EFFC] disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                <Icon name="edit" size={18} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}

            {/* Mode Matriks Mingguan (Edit Shift 7 Hari + Salin Minggu Lalu) */}
            {activeTab === "shift" && shiftView === "matrix" && (
              <>
                <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant px-4 py-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Minggu sebelumnya"
                      onClick={() => setMonday(lastMonday)}
                      className="btn-secondary btn-sm !min-h-[40px] !px-2.5"
                    >
                      <Icon name="chevronLeft" size={18} />
                    </button>
                    <span className="min-w-[140px] text-center text-sm font-semibold tabular-nums">
                      {formatDateKey(days[0]!, { weekday: undefined })} – {formatDateKey(days[6]!, { weekday: undefined })}
                    </span>
                    <button
                      type="button"
                      aria-label="Minggu berikutnya"
                      onClick={() => setMonday(addDaysKey(monday, 7))}
                      className="btn-secondary btn-sm !min-h-[40px] !px-2.5"
                    >
                      <Icon name="chevronRight" size={18} />
                    </button>
                    {monday !== mondayOf(today) && (
                      <button
                        type="button"
                        onClick={() => setMonday(mondayOf(today))}
                        className="btn-secondary btn-sm !min-h-[40px]"
                      >
                        Minggu ini
                      </button>
                    )}
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      disabled={busy || shifts.loading}
                      onClick={copyLastWeek}
                      className="btn-secondary btn-sm !min-h-[40px]"
                    >
                      Salin minggu lalu
                    </button>
                  )}
                </div>

                {officers.loading ? (
                  <SkeletonRows rows={5} />
                ) : people.length === 0 ? (
                  <Empty>Belum ada petugas aktif untuk diatur jadwal mingguannya.</Empty>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="no-stack table-flat min-w-[780px] !text-[13.5px]">
                      <caption className="sr-only">Matriks jadwal shift mingguan</caption>
                      <thead>
                        <tr className="bg-shell text-white [&>th]:!border-b-0 [&>th]:!py-2.5 [&>th]:!font-semibold [&>th]:!text-white">
                          <th scope="col">Petugas</th>
                          {days.map((d) => (
                            <th scope="col" key={d} className={d === today ? "bg-primary !text-white" : ""}>
                              {formatDateKey(d, { month: undefined })}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {people.map((o) => (
                          <tr key={o.id}>
                            <th scope="row">
                              <div className="whitespace-nowrap font-semibold">{o.nama}</div>
                              <div className="text-xs text-muted">{divisionLabel(o.divisi)}</div>
                            </th>
                            {days.map((d) => (
                              <td key={d} className="!px-1.5">
                                {shiftCell(o, d)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <p className="flex flex-wrap gap-x-4 gap-y-1 border-t border-outline-variant px-4 py-2.5 text-sm tabular-nums text-muted">
                  {types.filter((x) => x.timeRange !== "Libur").map((x) => <span key={x.id}>{shiftShort(x.name)} {shortRange(x.timeRange)}</span>)}
                </p>
              </>
            )}

            {/* Tab Penugasan Tugas */}
            {activeTab === "tasks" && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant px-4 py-3">
                  <h2 className="flex items-center gap-2 text-[15px]">
                    <Icon name="clipboard" size={18} className="text-primary" />
                    <span>
                      Daftar Penugasan Titik{" "}
                      <span className="font-normal text-muted">({formatDateKey(selectedDate, { year: "numeric" })})</span>
                    </span>
                  </h2>
                  <select
                    aria-label="Filter unit penugasan"
                    value={division}
                    onChange={(e) => setDivision(e.target.value as "ALL" | Division)}
                    className="input !min-h-[36px] !w-auto py-1 text-[13px]"
                  >
                    <option value="ALL">Semua Unit</option>
                    <option value="CLEANING">Cleaning Service</option>
                    <option value="SECURITY">Security</option>
                  </select>
                </div>

                {checkpoints.loading ? (
                  <SkeletonRows rows={5} />
                ) : cpStates.filter((x) => division === "ALL" || x.cp.division === division).length === 0 ? (
                  <Empty>Belum ada titik penugasan QR untuk unit ini.</Empty>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="table-flat !text-[13.5px]">
                      <caption className="sr-only">Daftar penugasan tugas per titik</caption>
                      <thead>
                        <tr className="bg-shell text-white [&>th]:!border-b-0 [&>th]:!py-2.5 [&>th]:!font-semibold [&>th]:!text-white">
                          <th scope="col" className="w-11 text-center">No</th>
                          <th scope="col">Titik / Lokasi</th>
                          <th scope="col">Unit</th>
                          <th scope="col">Jadwal</th>
                          <th scope="col">Pelaksana Terakhir</th>
                          <th scope="col">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {cpStates
                          .filter((x) => division === "ALL" || x.cp.division === division)
                          .map(({ cp, status, latest }, idx) => (
                            <tr key={cp.id}>
                              <td className="text-center font-semibold tabular-nums">{idx + 1}</td>
                              <th scope="row" className="!font-semibold">
                                <div>{cp.title}</div>
                                <div className="text-xs font-normal text-muted">{cp.area} &bull; {cp.qrCode}</div>
                              </th>
                              <td className="whitespace-nowrap">{divisionLabel(cp.division)}</td>
                              <td className="whitespace-nowrap tabular-nums text-muted">{cp.scheduleWindow || "-"}</td>
                              <td className="whitespace-nowrap">
                                {latest ? (
                                  <span>
                                    {latest.userName}{" "}
                                    <span className="text-xs tabular-nums text-muted">({clock(latest.timeLabel)})</span>
                                  </span>
                                ) : (
                                  <span className="text-muted">-</span>
                                )}
                              </td>
                              <td className="whitespace-nowrap">
                                {status === "done" ? (
                                  <StatusChip label="Selesai" icon="check" tone="success" />
                                ) : status === "proc" ? (
                                  <StatusChip label="Proses" icon="schedule" tone="warning" />
                                ) : (
                                  <StatusChip label="Belum Dikerjakan" icon="error" tone="danger" />
                                )}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </section>}
        </div>

        {/* Kolom Kanan: Aksi Cepat & Rekap Penugasan Hari Ini */}
        <div className="space-y-4">
          <section className="panel no-print rounded-lg p-4">
            <h2 className="mb-3 flex items-center gap-2 text-[15.5px]">
              <Icon name="sparkle" size={18} className="text-[#E59A1B]" />
              Aksi Cepat
            </h2>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  setActiveTab("shift");
                  setShiftView("matrix");
                }}
                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-outline-variant bg-surface px-3 py-2.5 text-left text-[13.5px] font-semibold text-shell transition-colors hover:border-primary hover:bg-surface-2"
              >
                <span className="flex items-center gap-2.5">
                  <Icon name="calendar" size={17} className="text-[#1D63B8]" />
                  Lihat Jadwal Mingguan
                </span>
                <Icon name="chevronRight" size={16} className="text-muted" />
              </button>
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => setForm({ day: selectedDate })}
                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-outline-variant bg-surface px-3 py-2.5 text-left text-[13.5px] font-semibold text-shell transition-colors hover:border-primary hover:bg-surface-2"
              >
                <span className="flex items-center gap-2.5">
                  <Icon name="clipboard" size={17} className="text-primary" />
                  Atur Banyak Jadwal
                </span>
                <Icon name="chevronRight" size={16} className="text-muted" />
              </button>
              <button
                type="button"
                disabled={!canEdit || busy || shifts.loading}
                onClick={copyLastWeek}
                title={canEdit ? "Salin jadwal dari minggu lalu" : "Anda tidak punya hak mengatur jadwal"}
                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-outline-variant bg-surface px-3 py-2.5 text-left text-[13.5px] font-semibold text-shell transition-colors hover:border-primary hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span className="flex items-center gap-2.5">
                  <Icon name="redo" size={17} className="text-[#2580C9]" />
                  Salin Jadwal Mingguan
                </span>
                <Icon name="chevronRight" size={16} className="text-muted" />
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-outline-variant bg-surface px-3 py-2.5 text-left text-[13.5px] font-semibold text-shell transition-colors hover:border-primary hover:bg-surface-2"
              >
                <span className="flex items-center gap-2.5">
                  <Icon name="download" size={17} className="text-success" />
                  Ekspor Jadwal (Excel/CSV)
                </span>
                <Icon name="chevronRight" size={16} className="text-muted" />
              </button>
            </div>
          </section>

          <section className="panel rounded-lg p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-[15.5px]">
                <Icon name="chart" size={18} className="text-primary" />
                Rekap Penugasan Hari Ini
              </h2>
            </div>
            <ul className="space-y-2.5 text-[13.5px] tabular-nums">
              <li className="flex items-center justify-between gap-2 rounded-lg bg-[#F0FAF5] px-3 py-2.5">
                <span className="flex items-center gap-2 font-semibold text-success-text">
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-success text-white">
                    <Icon name="tick" size={14} />
                  </span>
                  Selesai
                </span>
                <span className="font-bold text-shell">
                  {doneToday} tugas <span className="ml-1 font-medium text-muted">{fmtPct(pct(doneToday, cpTotal))}</span>
                </span>
              </li>
              <li className="flex items-center justify-between gap-2 rounded-lg bg-[#FFF9EB] px-3 py-2.5">
                <span className="flex items-center gap-2 font-semibold text-warning-text">
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-warning text-white">
                    <Icon name="schedule" size={14} />
                  </span>
                  Proses
                </span>
                <span className="font-bold text-shell">
                  {procToday} tugas <span className="ml-1 font-medium text-muted">{fmtPct(pct(procToday, cpTotal))}</span>
                </span>
              </li>
              <li className="flex items-center justify-between gap-2 rounded-lg bg-[#FEF2F2] px-3 py-2.5">
                <span className="flex items-center gap-2 font-semibold text-danger-text">
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-danger text-white">
                    <Icon name="close" size={14} />
                  </span>
                  Belum Dikerjakan
                </span>
                <span className="font-bold text-shell">
                  {noneToday} tugas <span className="ml-1 font-medium text-muted">{fmtPct(pct(noneToday, cpTotal))}</span>
                </span>
              </li>
            </ul>
          </section>
        </div>
      </div>

      {importing && <ScheduleImport officers={officersData} types={types} year={month.slice(0, 4)} days={days} onClose={() => setImporting(false)} onDone={(d) => { setImporting(false); setActiveTab("shift"); handleSelectDate(d); }} />}
      {form && (
        <ShiftForm officers={people.length ? people : officersData} types={types} start={form.day} busy={busy} initial={form} onSave={(p) => void savePlan(p)} onClose={() => setForm(null)} />
      )}
    </div>

    {/* Tampilan khusus cetak jadwal (hanya muncul saat tombol Cetak diklik / print preview) */}
    <section className="hidden print:block text-[#111827]">
      <div className="mb-4 border-b-2 border-[#193F70] pb-3">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="font-head text-[18px] font-bold tracking-tight text-[#193F70]">
              JADWAL SHIFT PETUGAS
            </h1>
            <p className="text-[12px] text-[#475569]">
              Tenaga Alih Daya (Cleaning Service &amp; Security) — BPS Kabupaten Bengkulu Tengah
            </p>
          </div>
          <div className="text-right text-[11px] tabular-nums text-[#475569]">
            <p className="font-semibold text-[#111827]">
              Periode: {formatDateKey(days[0]!, { weekday: undefined })} – {formatDateKey(days[6]!, { weekday: undefined, year: "numeric" })}
            </p>
            <p>
              Unit: {division === "ALL" ? "Semua Unit" : divisionLabel(division)} · {people.length} Petugas
            </p>
            <p>Dicetak: {formatDateKey(today, { weekday: undefined, year: "numeric" })}</p>
          </div>
        </div>
      </div>

      <table className="w-full border-collapse text-[11px]">
        <thead>
          <tr className="bg-[#193F70] text-white">
            <th className="w-8 border border-[#193F70] px-1.5 py-2 text-center font-semibold">No</th>
            <th className="border border-[#193F70] px-2 py-2 text-left font-semibold">Nama Petugas</th>
            <th className="w-20 border border-[#193F70] px-2 py-2 text-left font-semibold">Unit</th>
            {days.map((d) => (
              <th key={d} className="border border-[#193F70] px-1.5 py-1.5 text-center font-semibold">
                <div>{DAY[weekdayOf(d)]!.slice(0, 3)}</div>
                <div className="text-[10px] font-normal opacity-90 tabular-nums">
                  {formatDateKey(d, { weekday: undefined })}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {people.map((o, idx) => (
            <tr key={o.id} className={idx % 2 === 1 ? "bg-[#F8FAFC]" : "bg-white"}>
              <td className="border border-[#CBD5E1] px-1.5 py-1.5 text-center tabular-nums">{idx + 1}</td>
              <td className="border border-[#CBD5E1] px-2 py-1.5 font-semibold text-[#0F172A]">{o.nama}</td>
              <td className="border border-[#CBD5E1] px-2 py-1.5 text-[#334155]">{divisionLabel(o.divisi)}</td>
              {days.map((d) => {
                const list = byCell.get(`${o.id}|${d}`) ?? [];
                const first = list[0];
                if (!first) {
                  return (
                    <td key={d} className="border border-[#CBD5E1] px-1 py-1.5 text-center text-[#94A3B8]">
                      –
                    </td>
                  );
                }
                const off = isOff(first);
                return (
                  <td
                    key={d}
                    className={`border border-[#CBD5E1] px-1 py-1 text-center align-middle ${off ? "bg-[#F1F5F9] text-[#64748B]" : ""}`}
                  >
                    <div className="font-semibold leading-tight text-[#0F172A]">
                      {shiftShort(first.shiftName, first.timeRange)}
                    </div>
                    {!off && first.timeRange && (
                      <div className="text-[9.5px] leading-tight tabular-nums text-[#475569]">
                        {shortRange(first.timeRange)}
                      </div>
                    )}
                    {list.length > 1 && (
                      <div className="text-[9px] text-[#475569]">+{list.length - 1} shift</div>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10.5px] text-[#475569]">
        <span className="font-semibold text-[#111827]">Keterangan Shift:</span>
        {types.map((t) => (
          <span key={t.id}>
            {t.name}: {t.timeRange === "Libur" ? "Libur" : shortRange(t.timeRange)}
          </span>
        ))}
      </div>

      <div className="mt-8 flex justify-end">
        <div className="w-56 text-center text-[11px]">
          <p>Bengkulu Tengah, {formatDateKey(today, { weekday: undefined, year: "numeric" })}</p>
          <p className="mt-0.5 font-semibold">Supervisor / Penanggung Jawab</p>
          <div className="mt-14 border-b border-[#334155]" />
          <p className="mt-1 text-[10px] text-[#64748B]">Nama &amp; Tanda Tangan</p>
        </div>
      </div>
    </section>
    </>
  );
}
