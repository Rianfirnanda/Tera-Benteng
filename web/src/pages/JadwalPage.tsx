import { useEffect, useMemo, useState, type FormEvent } from "react";
import { collection, doc, query, serverTimestamp, where, writeBatch } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useTheme } from "../lib/theme";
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
import { Empty, Modal, Notice, SkeletonRows, StatusChip, divisionLabel } from "../components/ui";

const SHIFTS = [
  { name: "Shift Pagi", short: "Pagi", range: "07.00 - 15.00 WIB", shortRange: "07.00 – 15.00", cls: "bg-[#FEF4DA] text-[#92600A]" },
  { name: "Shift Siang", short: "Sore", range: "15.00 - 23.00 WIB", shortRange: "15.00 – 23.00", cls: "bg-[#ECE4FB] text-[#5B35A0]" },
  { name: "Shift Malam", short: "Malam", range: "23.00 - 07.00 WIB", shortRange: "23.00 – 07.00", cls: "bg-[#E2E8F0] text-[#1E293B]" },
  { name: "Libur", short: "Libur", range: "Libur", shortRange: "Libur", cls: "bg-surface-2 text-muted" },
];

const mondayOf = (key: string) => addDaysKey(key, -((weekdayOf(key) + 6) % 7));
const DAY = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const WEEK_HEADERS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const MONTH_NAMES = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const pct = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 1000) / 10 : 0);
const fmtPct = (n: number) => `${n.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;
const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase();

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

const SimBadge = () => (
  <span className="inline-flex items-center rounded border border-outline bg-surface-2 px-1.5 py-px text-[11px] font-semibold uppercase leading-4 tracking-wide text-muted">
    Data Simulasi
  </span>
);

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
      <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl text-white shadow-sm ${iconColor}`}>
        <Icon name={icon} size={24} />
      </span>
      <div className="min-w-0">
        <div className="text-[13px] font-semibold text-ink/80">{title}</div>
        <div className="mt-0.5 font-head text-[23px] font-bold leading-7 tabular-nums text-shell">{value}</div>
        <div className="mt-0.5 truncate text-[12px] font-medium tabular-nums text-muted">{sub}</div>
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
  status: "Hadir" | "Terlaksana" | "Terjadwal" | "Libur";
  taskCount: number;
  isSim?: boolean;
}

const SIM_DAILY_ROWS: DailyShiftRow[] = [
  { id: "s1", nama: "Siti Rahmawati", divisi: "CLEANING", shiftName: "Shift Pagi", shiftShort: "Pagi", timeRange: "07.00 – 15.00", status: "Hadir", taskCount: 4, isSim: true },
  { id: "s2", nama: "Rina Wulandari", divisi: "CLEANING", shiftName: "Shift Pagi", shiftShort: "Pagi", timeRange: "07.00 – 15.00", status: "Hadir", taskCount: 4, isSim: true },
  { id: "s3", nama: "Deni Kurniawan", divisi: "CLEANING", shiftName: "Shift Pagi", shiftShort: "Pagi", timeRange: "07.00 – 15.00", status: "Hadir", taskCount: 4, isSim: true },
  { id: "s4", nama: "Lestari Ningsih", divisi: "CLEANING", shiftName: "Shift Pagi", shiftShort: "Pagi", timeRange: "07.00 – 15.00", status: "Hadir", taskCount: 4, isSim: true },
  { id: "s5", nama: "Andi Saputra", divisi: "SECURITY", shiftName: "Shift Pagi", shiftShort: "Pagi", timeRange: "07.00 – 15.00", status: "Hadir", taskCount: 5, isSim: true },
  { id: "s6", nama: "Budi Santoso", divisi: "SECURITY", shiftName: "Shift Pagi", shiftShort: "Pagi", timeRange: "07.00 – 15.00", status: "Hadir", taskCount: 5, isSim: true },
  { id: "s7", nama: "Mira Yuliana", divisi: "CLEANING", shiftName: "Shift Siang", shiftShort: "Sore", timeRange: "15.00 – 23.00", status: "Terlaksana", taskCount: 4, isSim: true },
  { id: "s8", nama: "Rizky Pratama", divisi: "CLEANING", shiftName: "Shift Siang", shiftShort: "Sore", timeRange: "15.00 – 23.00", status: "Terlaksana", taskCount: 4, isSim: true },
  { id: "s9", nama: "Asep Hidayat", divisi: "SECURITY", shiftName: "Shift Siang", shiftShort: "Sore", timeRange: "15.00 – 23.00", status: "Terlaksana", taskCount: 5, isSim: true },
  { id: "s10", nama: "Fajar Maulana", divisi: "SECURITY", shiftName: "Shift Siang", shiftShort: "Sore", timeRange: "15.00 – 23.00", status: "Terlaksana", taskCount: 5, isSim: true },
];

export default function JadwalPage() {
  const { role } = useAuth();
  const [theme] = useTheme();
  const [demoMode] = useDemoMode();
  const canEdit = role === "MANAGER" && !demoMode;
  const today = toDateKey();

  const [selectedDate, setSelectedDate] = useState(today);
  const demo = useMemo(() => (demoMode ? getDemoData(selectedDate) : null), [demoMode, selectedDate]);
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const [monday, setMonday] = useState(() => mondayOf(today));
  const [activeTab, setActiveTab] = useState<"shift" | "tasks">("shift");
  const [shiftView, setShiftView] = useState<"daily" | "matrix">("daily");
  const [division, setDivision] = useState<"ALL" | Division>("ALL");
  const [shiftFilter, setShiftFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [showSim, setShowSim] = useState(false);

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [detailRow, setDetailRow] = useState<DailyShiftRow | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  // Form modal Buat Penugasan / Jadwal Shift
  const [formOfficerId, setFormOfficerId] = useState("");
  const [formDate, setFormDate] = useState(today);
  const [formShiftName, setFormShiftName] = useState(SHIFTS[0]!.name);

  const lastMonday = addDaysKey(monday, -7);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDaysKey(monday, i)), [monday]);
  const monthGrid = useMemo(() => buildMonthGrid(month), [month]);
  const queryStart = lastMonday < monthGrid[0]!.key ? lastMonday : monthGrid[0]!.key;
  const queryEnd = days[6]! > monthGrid[monthGrid.length - 1]!.key ? days[6]! : monthGrid[monthGrid.length - 1]!.key;
  const monthStart = `${month}-01`;
  const monthEnd = `${month}-31`;

  // Firestore real-time collections
  const officers = useCollection<UserProfileDoc>(
    () => query(collection(db, COLLECTIONS.users), where("role", "==", "OFFICER"), where("status", "==", "ACTIVE")),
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

  const officersData = demo ? demo.users.filter((u) => u.role === "OFFICER" && u.status === "ACTIVE") : officers.data;
  const shiftsData = demo ? demo.shifts : shifts.data;
  const checkpointsData = demo ? demo.checkpoints : checkpoints.data;
  const attendanceData = demo ? demo.attendance : attendance.data;
  const dayReportsData = demo ? demo.executions : dayReports.data;
  const monthReportsData = demo ? demo.executions : monthReports.data;

  // Set default petugas untuk modal Buat Penugasan
  useEffect(() => {
    if (!formOfficerId && officersData.length > 0) {
      setFormOfficerId(officersData[0]!.id);
    }
  }, [officersData, formOfficerId]);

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
      if (s.shiftName !== "Libur") set.add(s.dateLabel);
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
    setFormDate(d);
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
    setMessage(null);
    try {
      const batch = writeBatch(db);
      const n = fill(batch);
      if (n > 0) await batch.commit();
      if (done) setMessage({ ok: true, text: done(n) });
    } catch (e) {
      setMessage({ ok: false, text: errorText(e, "Jadwal gagal disimpan. Coba lagi.") });
    } finally {
      setBusy(false);
    }
  }

  const setShift = (o: WithId<UserProfileDoc>, dayKey: string, name: string) =>
    run((batch) => {
      byCell.get(`${o.id}|${dayKey}`)?.forEach((s) => batch.delete(doc(db, COLLECTIONS.shiftSchedules, s.id)));
      const shift = SHIFTS.find((s) => s.name === name);
      if (shift) batch.set(doc(collection(db, COLLECTIONS.shiftSchedules)), entry(o, dayKey, shift.name, shift.range));
      return 1;
    });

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

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const target = officers.data.find((o) => o.id === formOfficerId);
    if (!target) return;
    await setShift(target, formDate, formShiftName);
    setCreateOpen(false);
    setMessage({ ok: true, text: `Jadwal ${target.nama} (${formatDateKey(formDate, { weekday: undefined })}) diperbarui.` });
  };

  const handleExportCsv = () => {
    const header = ["Nama Petugas", "Unit", ...days.map((d) => `${DAY[weekdayOf(d)]!.slice(0, 3)} ${d}`)];
    const rows = people.map((o) => [
      o.nama,
      divisionLabel(o.divisi),
      ...days.map((d) => byCell.get(`${o.id}|${d}`)?.[0]?.shiftName ?? "-"),
    ]);
    downloadCsv(`jadwal-shift-${days[0]}-sd-${days[6]}.csv`, [header, ...rows]);
  };

  // Metrik & perhitungan live (atau fallback Data Simulasi jika belum ada data live & user aktifkan pratinjau)
  const usingSim = !demo && !officers.loading && officers.data.length === 0 && showSim;

  const totalOfficers = usingSim ? 20 : officersData.length;
  const csOfficers = usingSim ? 12 : officersData.filter((o) => o.divisi === "CLEANING").length;
  const secOfficers = usingSim ? 8 : officersData.filter((o) => o.divisi === "SECURITY").length;

  const cpTotal = usingSim ? 48 : checkpointsData.length;
  const cpCs = usingSim ? 28 : checkpointsData.filter((c) => c.division === "CLEANING").length;
  const cpSec = usingSim ? 20 : checkpointsData.filter((c) => c.division === "SECURITY").length;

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

  const doneToday = usingSim ? 42 : cpStates.filter((x) => x.status === "done").length;
  const procToday = usingSim ? 6 : cpStates.filter((x) => x.status === "proc").length;
  const noneToday = usingSim ? 0 : Math.max(cpTotal - doneToday - procToday, 0);

  const monthTaskTotal = usingSim ? 48 : monthReportsData.length > 0 ? monthReportsData.length : cpTotal;
  const monthTaskCs = usingSim
    ? 28
    : monthReportsData.length > 0
      ? monthReportsData.filter((r) => r.division === "CLEANING").length
      : cpCs;
  const monthTaskSec = usingSim
    ? 20
    : monthReportsData.length > 0
      ? monthReportsData.filter((r) => r.division === "SECURITY").length
      : cpSec;

  const scheduledTodayCount = useMemo(() => {
    if (usingSim) return 20;
    return officersData.filter((o) => {
      const s = byCell.get(`${o.id}|${selectedDate}`)?.[0];
      return s && s.shiftName !== "Libur";
    }).length;
  }, [officersData, byCell, selectedDate, usingSim]);

  const distributedTasks = usingSim ? 48 : scheduledTodayCount > 0 ? cpTotal : 0;
  const coveragePct = cpTotal > 0 ? Math.round((distributedTasks / cpTotal) * 100) : 0;

  // Bangun baris harian untuk tab "Jadwal Shift"
  const dailyRows = useMemo<DailyShiftRow[]>(() => {
    if (usingSim) return SIM_DAILY_ROWS;
    const perCs = csOfficers > 0 ? Math.max(1, Math.round(cpCs / csOfficers)) : 0;
    const perSec = secOfficers > 0 ? Math.max(1, Math.round(cpSec / secOfficers)) : 0;
    return officersData
      .slice()
      .sort((a, b) => a.divisi.localeCompare(b.divisi) || a.nama.localeCompare(b.nama))
      .map((o) => {
        const s = byCell.get(`${o.id}|${selectedDate}`)?.[0];
        const known = SHIFTS.find((x) => x.name === s?.shiftName);
        const shiftName = s?.shiftName ?? (o.shiftCode || "Shift Pagi");
        const shiftShort = known?.short ?? (shiftName.toLowerCase().includes("siang") || shiftName.toLowerCase().includes("sore") ? "Sore" : shiftName.toLowerCase().includes("malam") ? "Malam" : shiftName === "Libur" ? "Libur" : "Pagi");
        const timeRange = known?.shortRange ?? s?.timeRange ?? (o.shiftTimeRange || "07.00 – 15.00");
        const isPresent = presentIds.has(o.id);
        const hasExec = dayReportsData.some((r) => r.userId === o.id);
        const status: DailyShiftRow["status"] =
          shiftName === "Libur" ? "Libur" : isPresent ? "Hadir" : hasExec ? "Terlaksana" : "Terjadwal";
        return {
          id: o.id,
          officer: demo ? undefined : o,
          nama: o.nama,
          divisi: o.divisi,
          shiftName,
          shiftShort,
          timeRange,
          status,
          taskCount: shiftName === "Libur" ? 0 : o.divisi === "SECURITY" ? perSec : perCs,
          isSim: Boolean(demo),
        };
      });
  }, [officersData, byCell, selectedDate, presentIds, dayReportsData, csOfficers, secOfficers, cpCs, cpSec, usingSim, demo]);

  const filteredDailyRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dailyRows.filter((r) => {
      if (division !== "ALL" && r.divisi !== division) return false;
      if (shiftFilter !== "ALL" && r.shiftShort !== shiftFilter) return false;
      if (q && !r.nama.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [dailyRows, division, shiftFilter, search]);

  // Rincian Shift Hari Ini (Pagi, Sore/Siang, Malam)
  const shiftSummaryCards = useMemo(() => {
    const pagi = dailyRows.filter((r) => r.shiftShort === "Pagi");
    const sore = dailyRows.filter((r) => r.shiftShort === "Sore");
    const malam = dailyRows.filter((r) => r.shiftShort === "Malam");
    const cards = [
      {
        title: "Shift Pagi",
        time: "07.00 – 15.00",
        officers: usingSim ? 10 : pagi.length,
        tasks: usingSim ? 24 : pagi.reduce((n, r) => n + r.taskCount, 0),
        done: usingSim || pagi.some((r) => r.status === "Hadir" || r.status === "Terlaksana"),
        iconBg: "bg-[#FEF4DA] text-[#D98218]",
        icon: "sparkle" as IconName,
      },
      {
        title: "Shift Sore",
        time: "15.00 – 23.00",
        officers: usingSim ? 10 : sore.length,
        tasks: usingSim ? 24 : sore.reduce((n, r) => n + r.taskCount, 0),
        done: !usingSim && sore.some((r) => r.status === "Hadir" || r.status === "Terlaksana"),
        iconBg: "bg-[#E3EFFC] text-[#1D63B8]",
        icon: "schedule" as IconName,
      },
    ];
    if (malam.length > 0) {
      cards.push({
        title: "Shift Malam",
        time: "23.00 – 07.00",
        officers: malam.length,
        tasks: malam.reduce((n, r) => n + r.taskCount, 0),
        done: malam.some((r) => r.status === "Hadir" || r.status === "Terlaksana"),
        iconBg: "bg-[#E2E8F0] text-[#1E293B]",
        icon: "shield" as IconName,
      });
    }
    return cards;
  }, [dailyRows, usingSim]);

  function shiftCell(o: WithId<UserProfileDoc>, d: string) {
    const s = byCell.get(`${o.id}|${d}`)?.[0];
    const known = SHIFTS.find((x) => x.name === s?.shiftName);
    const cls = known?.cls ?? (s ? "bg-primary-container text-primary" : "bg-surface text-muted");
    if (!canEdit) {
      return <span className={`block rounded px-2 py-2 text-center text-sm font-semibold ${cls}`}>{known?.short ?? s?.shiftName ?? "–"}</span>;
    }
    return (
      <select
        aria-label={`${o.nama}, ${formatDateKey(d)}`}
        disabled={busy}
        value={s?.shiftName ?? ""}
        title={s?.timeRange}
        onChange={(e) => setShift(o, d, e.target.value)}
        className={`min-h-[40px] w-full min-w-[70px] cursor-pointer rounded border border-outline px-1.5 text-sm font-semibold ${cls}`}
      >
        <option value="">–</option>
        {s && !known && <option value={s.shiftName}>{s.shiftName}</option>}
        {SHIFTS.map((x) => (
          <option key={x.name} value={x.name}>
            {x.short}
          </option>
        ))}
      </select>
    );
  }

  const csPct = pct(cpCs, cpTotal);
  const secPct = pct(cpSec, cpTotal);

  return (
    <div className="space-y-4 @2xl:space-y-5">
      {/* Bar Judul */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-shell text-white shadow-sm">
            <Icon name="calendar" size={24} />
          </span>
          <div className="min-w-0">
            <h1>Jadwal &amp; Penugasan</h1>
            <p className="mt-0.5 text-sm text-muted">
              Pengaturan shift, jadwal kerja, dan penugasan tugas Cleaning Service &amp; Security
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
          <button
            type="button"
            onClick={() => {
              setFormDate(selectedDate);
              setCreateOpen(true);
            }}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg bg-success px-4 text-[14px] font-semibold text-white shadow-sm transition-colors hover:bg-success-text"
          >
            <Icon name="plus" size={18} />
            <span>Buat Penugasan</span>
          </button>
        </div>
      </div>

      {(officers.error || shifts.error) && (
        <Notice tone="warning">Sebagian data jadwal gagal dimuat. Muat ulang halaman.</Notice>
      )}
      {message && <Notice tone={message.ok ? "success" : "danger"}>{message.text}</Notice>}

      {usingSim && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-outline bg-surface-2 px-4 py-2.5 text-sm">
          <span className="flex flex-wrap items-center gap-2 text-ink">
            <SimBadge />
            <span>Menampilkan contoh data jadwal &amp; penugasan karena belum ada petugas aktif live di Firestore.</span>
          </span>
          <button type="button" onClick={() => setShowSim(false)} className="tap text-sm font-semibold text-primary">
            Kembali ke data live
          </button>
        </div>
      )}

      {/* 4 Kartu Ringkasan Gradien */}
      <div className="grid grid-cols-1 gap-3 @xl:grid-cols-2 @5xl:grid-cols-4 @5xl:gap-4">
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
                className="grid h-8 w-8 cursor-pointer place-items-center rounded hover:bg-surface-2"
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
                className="grid h-8 w-8 cursor-pointer place-items-center rounded hover:bg-surface-2"
              >
                <Icon name="chevronRight" size={18} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[12px] font-semibold text-muted">
            {WEEK_HEADERS.map((h) => (
              <div key={h} className={`py-1 ${h === "Min" ? "text-danger" : ""}`}>
                {h}
              </div>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1 text-center text-[13px] tabular-nums">
            {monthGrid.map((cell) => {
              const isSelected = cell.key === selectedDate;
              const hasSchedule = usingSim ? cell.inMonth && !cell.isSunday : scheduledDates.has(cell.key);
              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => handleSelectDate(cell.key)}
                  className={`relative flex h-8 cursor-pointer flex-col items-center justify-center rounded-md font-medium transition-colors ${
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
          <div className="mt-3 flex items-center justify-center gap-5 border-t border-outline-variant pt-2.5 text-[12px] text-muted">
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
            <span className="text-[12.5px] font-medium text-muted">
              {formatDateKey(selectedDate, { year: "numeric" })}
            </span>
          </div>
          <div className="flex flex-1 flex-col justify-center gap-3">
            {shiftSummaryCards.map((c) => (
              <div
                key={c.title}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-outline-variant bg-surface-2/60 p-3.5"
              >
                <div className="flex items-center gap-3">
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${c.iconBg}`}>
                    <Icon name={c.icon} size={20} />
                  </span>
                  <div className="leading-tight">
                    <div className="font-semibold text-shell">{c.title}</div>
                    <div className="mt-0.5 text-[12.5px] tabular-nums text-muted">{c.time}</div>
                  </div>
                </div>
                <div className="flex items-center gap-4 text-[13px] font-semibold tabular-nums text-ink">
                  <span className="flex items-center gap-1">
                    <Icon name="people" size={15} className="text-primary" />
                    {c.officers} Petugas
                  </span>
                  <span className="flex items-center gap-1">
                    <Icon name="clipboard" size={15} className="text-primary" />
                    {c.tasks} Tugas
                  </span>
                </div>
                <span
                  className={`rounded-md px-3 py-1 text-[12px] font-semibold text-white ${
                    c.done ? "bg-success" : "bg-[#2580C9]"
                  }`}
                >
                  {c.done ? "Terlaksana" : "Terjadwal"}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* 3. Distribusi Tugas per Unit */}
        <section className="panel flex flex-col rounded-lg p-4 @3xl:col-span-2 @6xl:col-span-1">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-[15.5px]">
              <Icon name="chart" size={18} className="text-primary" />
              Distribusi Tugas per Unit
            </h2>
            {usingSim && <SimBadge />}
          </div>
          <div className="flex flex-1 flex-wrap items-center justify-center gap-5">
            <div className="relative h-36 w-36 shrink-0">
              <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90" aria-hidden="true">
                <circle cx="80" cy="80" r="56" fill="none" strokeWidth="24" stroke="currentColor" className="text-surface-high" />
                {cpTotal > 0 && (
                  <>
                    <circle
                      cx="80"
                      cy="80"
                      r="56"
                      fill="none"
                      strokeWidth="24"
                      stroke="#1D63B8"
                      pathLength={100}
                      strokeDasharray={`${Math.max(csPct - 0.8, 0)} 100`}
                      strokeDashoffset={0}
                    />
                    <circle
                      cx="80"
                      cy="80"
                      r="56"
                      fill="none"
                      strokeWidth="24"
                      stroke="#39AD82"
                      pathLength={100}
                      strokeDasharray={`${Math.max(secPct - 0.8, 0)} 100`}
                      strokeDashoffset={-csPct}
                    />
                  </>
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-head text-[26px] font-bold leading-none tabular-nums text-shell">{cpTotal}</span>
                <span className="mt-0.5 text-[12.5px] font-medium text-muted">Tugas</span>
              </div>
            </div>
            <ul className="space-y-3 text-[13.5px]">
              <li className="flex items-start gap-2.5">
                <span className="mt-1 h-3.5 w-3.5 shrink-0 rounded bg-[#1D63B8]" aria-hidden="true" />
                <div>
                  <div className="font-semibold text-shell">Cleaning Service</div>
                  <div className="tabular-nums text-muted">
                    {cpCs} Tugas ({fmtPct(csPct)})
                  </div>
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-1 h-3.5 w-3.5 shrink-0 rounded bg-success" aria-hidden="true" />
                <div>
                  <div className="font-semibold text-shell">Security (Patroli)</div>
                  <div className="tabular-nums text-muted">
                    {cpSec} Tugas ({fmtPct(secPct)})
                  </div>
                </div>
              </li>
            </ul>
          </div>
        </section>
      </div>

      {/* Area Utama: Kiri (Tabs & Tabel) | Kanan (Aksi Cepat & Rekap Penugasan Hari Ini) */}
      <div className="grid items-start gap-4 @6xl:grid-cols-[minmax(0,1fr)_280px]">
        {/* Kolom Kiri */}
        <div className="min-w-0 space-y-0">
          {/* Tab Header */}
          <div className="no-print flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-end gap-1.5" role="tablist" aria-label="Tampilan jadwal dan penugasan">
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
                aria-selected={activeTab === "tasks"}
                onClick={() => setActiveTab("tasks")}
                className={`inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-t-lg border border-b-0 px-4 text-[14px] font-semibold transition-colors ${
                  activeTab === "tasks"
                    ? "border-[#1D63B8] bg-[#1D63B8] text-white"
                    : "border-outline bg-surface text-shell hover:bg-surface-2"
                }`}
              >
                <Icon name="clipboard" size={17} />
                Penugasan Tugas
              </button>
            </div>

            {activeTab === "shift" && (
              <div className="mb-1 inline-flex rounded-lg border border-outline bg-surface p-0.5 text-[12.5px] font-semibold">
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
                  Matriks Mingguan (Edit)
                </button>
              </div>
            )}
          </div>

          <section className="panel overflow-hidden rounded-b-lg rounded-tr-lg">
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
                      <option value="Pagi">Pagi</option>
                      <option value="Sore">Sore / Siang</option>
                      <option value="Malam">Malam</option>
                      <option value="Libur">Libur</option>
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
                      <div className="space-y-3">
                        <p>Belum ada petugas aktif terjadwal di Firestore.</p>
                        <button
                          type="button"
                          onClick={() => setShowSim(true)}
                          className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-md border border-outline bg-surface px-4 text-sm font-semibold text-shell hover:bg-surface-2"
                        >
                          <Icon name="eye" size={16} />
                          Pratinjau dengan Data Simulasi
                        </button>
                      </div>
                    ) : (
                      "Tidak ada petugas yang cocok dengan filter."
                    )}
                  </Empty>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="table-flat !text-[13.5px]">
                      <caption className="sr-only">Jadwal shift petugas harian</caption>
                      <thead>
                        <tr className={theme === "tera" ? "bg-shell text-white [&>th]:!border-b-0 [&>th]:!py-2.5 [&>th]:!font-semibold [&>th]:!text-white" : ""}>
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
                                <span
                                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary-container text-[11px] font-bold text-primary-onContainer"
                                  aria-hidden="true"
                                >
                                  {initials(row.nama)}
                                </span>
                                <span>{row.nama}</span>
                              </span>
                            </th>
                            <td className="whitespace-nowrap">{row.divisi === "SECURITY" ? "Security" : "Cleaning Service"}</td>
                            <td className="whitespace-nowrap text-center">
                              <span
                                className={`inline-flex min-w-[66px] items-center justify-center rounded-md px-2.5 py-0.5 text-[12.5px] font-semibold ${
                                  row.shiftShort === "Pagi"
                                    ? "bg-[#FEF4DA] text-[#92600A]"
                                    : row.shiftShort === "Sore"
                                      ? "bg-[#ECE4FB] text-[#5B35A0]"
                                      : row.shiftShort === "Malam"
                                        ? "bg-[#E2E8F0] text-[#1E293B]"
                                        : "bg-surface-2 text-muted"
                                }`}
                              >
                                {row.shiftShort}
                              </span>
                            </td>
                            <td className="whitespace-nowrap tabular-nums text-muted">{row.timeRange}</td>
                            <td className="whitespace-nowrap">
                              {row.status === "Hadir" ? (
                                <StatusChip label="Hadir" icon="check" tone="success" />
                              ) : row.status === "Terlaksana" ? (
                                <StatusChip label="Terlaksana" icon="check" tone="primary" />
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
                                onClick={() => setDetailRow(row)}
                                aria-label={`Detail jadwal ${row.nama}`}
                                title="Lihat / ubah shift"
                                className="inline-grid h-8 w-8 cursor-pointer place-items-center rounded-md text-[#1D63B8] hover:bg-[#E3EFFC]"
                              >
                                <Icon name="eye" size={18} />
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
                      className="btn-secondary btn-sm !min-h-[38px] !px-2.5"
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
                      className="btn-secondary btn-sm !min-h-[38px] !px-2.5"
                    >
                      <Icon name="chevronRight" size={18} />
                    </button>
                    {monday !== mondayOf(today) && (
                      <button
                        type="button"
                        onClick={() => setMonday(mondayOf(today))}
                        className="btn-secondary btn-sm !min-h-[38px]"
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
                      className="btn-secondary btn-sm !min-h-[38px]"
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
                    <table className="table-flat min-w-[780px] !text-[13.5px]">
                      <caption className="sr-only">Matriks jadwal shift mingguan</caption>
                      <thead>
                        <tr className={theme === "tera" ? "bg-shell text-white [&>th]:!border-b-0 [&>th]:!py-2.5 [&>th]:!font-semibold [&>th]:!text-white" : ""}>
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
                <p className="border-t border-outline-variant px-4 py-2.5 text-xs text-muted">
                  Pagi 07.00–15.00, Sore/Siang 15.00–23.00, Malam 23.00–07.00 WIB. Perubahan disimpan otomatis ke Firestore.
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
                        <tr className={theme === "tera" ? "bg-shell text-white [&>th]:!border-b-0 [&>th]:!py-2.5 [&>th]:!font-semibold [&>th]:!text-white" : ""}>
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
          </section>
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
                  Buat Jadwal Shift
                </span>
                <Icon name="chevronRight" size={16} className="text-muted" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setFormDate(selectedDate);
                  setCreateOpen(true);
                }}
                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-outline-variant bg-surface px-3 py-2.5 text-left text-[13.5px] font-semibold text-shell transition-colors hover:border-primary hover:bg-surface-2"
              >
                <span className="flex items-center gap-2.5">
                  <Icon name="clipboard" size={17} className="text-primary" />
                  Tambah Penugasan
                </span>
                <Icon name="chevronRight" size={16} className="text-muted" />
              </button>
              <button
                type="button"
                disabled={!canEdit || busy || shifts.loading}
                onClick={copyLastWeek}
                title={canEdit ? "Salin jadwal dari minggu lalu" : "Hanya Manajer yang dapat menyalin jadwal"}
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

      {/* Modal Detail & Edit Cepat Shift Petugas */}
      {detailRow && (
        <Modal title={`Detail Jadwal — ${detailRow.nama}`} onClose={() => setDetailRow(null)}>
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-semibold text-shell">{detailRow.nama}</div>
                <div className="text-muted">
                  {detailRow.divisi === "SECURITY" ? "Security" : "Cleaning Service"} &bull; {formatDateKey(selectedDate, { year: "numeric" })}
                </div>
              </div>
              {detailRow.isSim && <SimBadge />}
            </div>
            <dl className="grid grid-cols-2 gap-3 rounded-lg bg-surface-2 p-3">
              <div>
                <dt className="text-xs text-muted">Shift</dt>
                <dd className="font-semibold">{detailRow.shiftName}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Waktu</dt>
                <dd className="font-semibold tabular-nums">{detailRow.timeRange}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Status</dt>
                <dd className="font-semibold">{detailRow.status}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Estimasi Penugasan</dt>
                <dd className="font-semibold tabular-nums">{detailRow.taskCount} Tugas</dd>
              </div>
            </dl>
            {canEdit && detailRow.officer && (
              <div className="space-y-2 border-t border-outline pt-3">
                <label className="label" htmlFor="quick-shift">Ubah Shift Tanggal Ini</label>
                <select
                  id="quick-shift"
                  disabled={busy}
                  value={byCell.get(`${detailRow.officer.id}|${selectedDate}`)?.[0]?.shiftName ?? ""}
                  onChange={async (e) => {
                    await setShift(detailRow.officer!, selectedDate, e.target.value);
                    setDetailRow(null);
                  }}
                  className="input"
                >
                  <option value="">– Belum diatur –</option>
                  {SHIFTS.map((x) => (
                    <option key={x.name} value={x.name}>
                      {x.name} ({x.shortRange})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* Modal Buat Penugasan / Jadwal Shift */}
      {createOpen && (
        <Modal title="Buat Penugasan & Jadwal Shift" onClose={() => setCreateOpen(false)}>
          {!canEdit ? (
            <Notice tone="warning">Hanya akun Manajer yang dapat mengubah atau menambah jadwal shift di Firestore.</Notice>
          ) : officers.data.length === 0 ? (
            <Empty>Belum ada petugas aktif di Firestore. Setujui petugas terlebih dahulu di menu Data Petugas.</Empty>
          ) : (
            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div>
                <label className="label" htmlFor="c-officer">Pilih Petugas</label>
                <select
                  id="c-officer"
                  className="input"
                  value={formOfficerId}
                  onChange={(e) => setFormOfficerId(e.target.value)}
                >
                  {officers.data.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.nama} ({divisionLabel(o.divisi)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="c-date">Tanggal</label>
                <input
                  id="c-date"
                  type="date"
                  required
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                  className="input tabular-nums"
                />
              </div>
              <div>
                <label className="label" htmlFor="c-shift">Shift Kerja</label>
                <select
                  id="c-shift"
                  className="input"
                  value={formShiftName}
                  onChange={(e) => setFormShiftName(e.target.value)}
                >
                  {SHIFTS.map((s) => (
                    <option key={s.name} value={s.name}>
                      {s.name} ({s.shortRange})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary btn-sm">
                  Batal
                </button>
                <button type="submit" disabled={busy} className="btn-primary btn-sm">
                  {busy ? "Menyimpan..." : "Simpan Jadwal"}
                </button>
              </div>
            </form>
          )}
        </Modal>
      )}
    </div>
  );
}
