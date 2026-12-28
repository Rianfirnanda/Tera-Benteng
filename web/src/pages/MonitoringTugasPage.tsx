import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { collection, query, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useTheme } from "../lib/theme";
import { useDemoMode } from "../lib/demoMode";
import { getDemoData } from "../data/dummyData";
import { useCollection } from "../lib/hooks/useCollection";
import { useStorageUrl } from "../lib/hooks/useStorageUrl";
import {
  COLLECTIONS,
  type CheckpointDoc,
  type Division,
  type ExecutionLogDoc,
  type Frequency,
  type ProofMode,
  type VerificationStatus,
  type WithId,
} from "../lib/types";
import { clock, formatDateKey, millis, toDateKey } from "../utils/date";
import Icon, { type IconName } from "../components/Icon";
import { Empty, Modal, Notice, Photo, SkeletonRows } from "../components/ui";

const pct = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 1000) / 10 : 0);
const fmtPct = (n: number) => `${n.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;
const wibTime = (d: Date, seconds = false) =>
  d.toLocaleTimeString("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    ...(seconds ? { second: "2-digit" } : {}),
    hour12: false,
  });
const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase();

function formatVerifiedClock(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return `${wibTime(d)} WIB`;
}

const FREQ_LABELS: Record<Frequency, string> = {
  DAILY: "Harian",
  HOURLY: "Per Jam",
  PATROL_2H: "Patroli 2 Jam",
  WEEKLY: "Mingguan",
};

interface MonitoringRow {
  id: string;
  timeRange: string;
  userName: string;
  userCode: string;
  division: Division;
  locationName: string;
  summary: string;
  qrCode: string;
  frequency: Frequency;
  proofMode: ProofMode;
  beforePhotoRef?: string;
  afterPhotoRef?: string;
  verificationStatus: VerificationStatus;
  verifiedAtLabel?: string | null;
  verifiedBy?: string;
  rejectionReason?: string;
  checklistDone: number;
  checklistTotal: number;
  gpsLabel?: string;
  dateKey: string;
  createdAtMs: number;
  isSim?: boolean;
}

const SIM_ROWS: MonitoringRow[] = [
  {
    id: "sim-1",
    timeRange: "07:05 – 07:25",
    userName: "Siti Rahmawati",
    userCode: "CS-017",
    division: "CLEANING",
    locationName: "R. Kerja Subbag Umum (Lantai 1)",
    summary: "Pembersihan meja kerja & lantai ruangan",
    qrCode: "RKU-001",
    frequency: "DAILY",
    proofMode: "BEFORE_AFTER",
    verificationStatus: "APPROVED",
    verifiedAtLabel: "07:28 WIB",
    checklistDone: 5,
    checklistTotal: 5,
    gpsLabel: "Dalam area kantor (14 m)",
    dateKey: toDateKey(),
    createdAtMs: 8,
    isSim: true,
  },
  {
    id: "sim-2",
    timeRange: "07:30 – 07:50",
    userName: "Rina Lestari",
    userCode: "CS-021",
    division: "CLEANING",
    locationName: "Toilet Lantai 1",
    summary: "Pembersihan wastafel, cermin & lantai",
    qrCode: "TL1-008",
    frequency: "HOURLY",
    proofMode: "BEFORE_AFTER",
    verificationStatus: "APPROVED",
    verifiedAtLabel: "08:01 WIB",
    checklistDone: 6,
    checklistTotal: 6,
    gpsLabel: "Dalam area kantor (18 m)",
    dateKey: toDateKey(),
    createdAtMs: 7,
    isSim: true,
  },
  {
    id: "sim-3",
    timeRange: "08:00 – 08:15",
    userName: "Budi Santoso",
    userCode: "CS-014",
    division: "CLEANING",
    locationName: "Koridor Lantai 1",
    summary: "Pengepelan koridor utama & kaca pintu",
    qrCode: "KOR-004",
    frequency: "DAILY",
    proofMode: "BEFORE_AFTER",
    verificationStatus: "APPROVED",
    verifiedAtLabel: "08:20 WIB",
    checklistDone: 4,
    checklistTotal: 4,
    gpsLabel: "Dalam area kantor (22 m)",
    dateKey: toDateKey(),
    createdAtMs: 6,
    isSim: true,
  },
  {
    id: "sim-4",
    timeRange: "08:20 – 08:40",
    userName: "Lestari Ningsih",
    userCode: "CS-019",
    division: "CLEANING",
    locationName: "R. Rapat",
    summary: "Penataan kursi & pembersihan meja rapat",
    qrCode: "RRP-006",
    frequency: "DAILY",
    proofMode: "BEFORE_AFTER",
    verificationStatus: "PENDING",
    checklistDone: 5,
    checklistTotal: 5,
    gpsLabel: "Dalam area kantor (12 m)",
    dateKey: toDateKey(),
    createdAtMs: 5,
    isSim: true,
  },
  {
    id: "sim-5",
    timeRange: "08:55 – 09:10",
    userName: "Andi Saputra",
    userCode: "SEC-005",
    division: "SECURITY",
    locationName: "Patroli Area Parkir",
    summary: "Cek kendaraan & kelengkapan gerbang parkir",
    qrCode: "PRK-002",
    frequency: "PATROL_2H",
    proofMode: "BEFORE_AFTER",
    verificationStatus: "APPROVED",
    verifiedAtLabel: "09:15 WIB",
    checklistDone: 4,
    checklistTotal: 4,
    gpsLabel: "Dalam area kantor (31 m)",
    dateKey: toDateKey(),
    createdAtMs: 4,
    isSim: true,
  },
  {
    id: "sim-6",
    timeRange: "09:20 – 09:35",
    userName: "Deni Kurniawan",
    userCode: "SEC-007",
    division: "SECURITY",
    locationName: "Patroli Koridor Lt. 2",
    summary: "Pemeriksaan akses ruangan & lampu koridor",
    qrCode: "KOR-201",
    frequency: "PATROL_2H",
    proofMode: "BEFORE_AFTER",
    verificationStatus: "APPROVED",
    verifiedAtLabel: "09:40 WIB",
    checklistDone: 4,
    checklistTotal: 4,
    gpsLabel: "Dalam area kantor (16 m)",
    dateKey: toDateKey(),
    createdAtMs: 3,
    isSim: true,
  },
  {
    id: "sim-7",
    timeRange: "09:50 – 10:05",
    userName: "Fahri Hidayat",
    userCode: "SEC-009",
    division: "SECURITY",
    locationName: "Pemeriksaan Pintu Masuk",
    summary: "Pengecekan pos jaga & buku tamu",
    qrCode: "PNT-001",
    frequency: "PATROL_2H",
    proofMode: "BEFORE_AFTER",
    verificationStatus: "PENDING",
    checklistDone: 3,
    checklistTotal: 3,
    gpsLabel: "Dalam area kantor (25 m)",
    dateKey: toDateKey(),
    createdAtMs: 2,
    isSim: true,
  },
  {
    id: "sim-8",
    timeRange: "10:10 – 10:25",
    userName: "Dewi Anggraini",
    userCode: "CS-020",
    division: "CLEANING",
    locationName: "Area Arsip",
    summary: "Pembersihan debu rak & lantai ruang arsip",
    qrCode: "ARS-003",
    frequency: "WEEKLY",
    proofMode: "BEFORE_AFTER",
    verificationStatus: "APPROVED",
    verifiedAtLabel: "10:30 WIB",
    checklistDone: 5,
    checklistTotal: 5,
    gpsLabel: "Dalam area kantor (19 m)",
    dateKey: toDateKey(),
    createdAtMs: 1,
    isSim: true,
  },
];

const SimBadge = () => (
  <span className="inline-flex items-center rounded border border-outline bg-surface-2 px-1.5 py-px text-[11px] font-semibold uppercase leading-4 tracking-wide text-muted">
    Data Simulasi
  </span>
);

function SummaryCard({
  label,
  count,
  percent,
  icon,
  iconBg,
  cardClass,
}: {
  label: string;
  count: number;
  percent?: number;
  icon: IconName;
  iconBg: string;
  cardClass: string;
}) {
  return (
    <div className={`flex items-center gap-3.5 rounded-lg border p-4 shadow-sm ${cardClass}`}>
      <span className={`grid h-13 w-13 shrink-0 place-items-center rounded-xl text-white shadow-sm ${iconBg}`} style={{ width: 52, height: 52 }}>
        <Icon name={icon} size={26} />
      </span>
      <div className="min-w-0">
        <div className="text-[13.5px] font-semibold text-ink/80">{label}</div>
        <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 tabular-nums">
          <span className="font-head text-[24px] font-bold leading-7 text-shell">{count} tugas</span>
          {percent !== undefined && (
            <span className="text-[13.5px] font-semibold text-muted">({fmtPct(percent)})</span>
          )}
        </div>
      </div>
    </div>
  );
}

/** Thumbnail foto kecil untuk kolom Foto Bukti (Sebelum -> Sesudah). */
function ThumbBox({ path, label, isSim }: { path?: string; label: string; isSim?: boolean }) {
  const { url, loading } = useStorageUrl(path);
  if (url) {
    return (
      <span className="relative block h-11 w-[62px] shrink-0 overflow-hidden rounded border border-outline-variant bg-surface-2">
        <img src={url} alt={label} className="h-full w-full object-cover" loading="lazy" />
      </span>
    );
  }
  return (
    <span
      title={isSim ? `${label} (Data Simulasi)` : loading ? "Memuat foto..." : `${label}: belum ada foto`}
      className="relative grid h-11 w-[62px] shrink-0 place-items-center overflow-hidden rounded border border-dashed border-outline bg-surface-2 text-muted"
    >
      <Icon name="photo" size={16} className="opacity-70" />
      <span className="absolute inset-x-0 bottom-0 bg-shell/80 text-center text-[9px] font-semibold leading-3 text-white">
        {isSim ? "Simulasi" : label}
      </span>
    </span>
  );
}

function StatusCell({ status, verifiedAtLabel }: { status: VerificationStatus; verifiedAtLabel?: string | null }) {
  if (status === "APPROVED") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-success-container px-2.5 py-1 text-[12.5px] font-semibold leading-tight text-success-text">
        <Icon name="check" size={15} className="shrink-0 text-success" />
        <span className="leading-tight">
          <span className="block">Disetujui</span>
          {verifiedAtLabel && <span className="block text-[11px] font-medium tabular-nums opacity-90">{verifiedAtLabel}</span>}
        </span>
      </span>
    );
  }
  if (status === "REJECTED") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-danger-container px-2.5 py-1 text-[12.5px] font-semibold leading-tight text-danger-text">
        <Icon name="error" size={15} className="shrink-0 text-danger" />
        <span>Ditolak</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-warning-container px-2.5 py-1 text-[12.5px] font-semibold leading-tight text-warning-text">
      <Icon name="schedule" size={15} className="shrink-0 text-warning-text" />
      <span>Menunggu Audit</span>
    </span>
  );
}

/** Monitoring Tugas: sesuai mockup Brand Guideline halaman 18. Data live dari Firestore, dengan fallback rapi berlabel "Data Simulasi". */
export default function MonitoringTugasPage() {
  const [theme] = useTheme();
  const [demoMode] = useDemoMode();
  const [date, setDate] = useState(toDateKey);
  const demo = useMemo(() => (demoMode ? getDemoData(date) : null), [demoMode, date]);
  const [nonce, setNonce] = useState(0);
  const [updatedAt, setUpdatedAt] = useState(() => new Date());

  // Filter state
  const [unitFilter, setUnitFilter] = useState<"ALL" | Division>("ALL");
  const [typeFilter, setTypeFilter] = useState<"ALL" | Frequency>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | VerificationStatus>("ALL");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);
  const [showSim, setShowSim] = useState(false);

  // Modal state
  const [detailRow, setDetailRow] = useState<MonitoringRow | null>(null);
  const [noteRow, setNoteRow] = useState<MonitoringRow | null>(null);

  const checkpoints = useCollection<CheckpointDoc>(() => collection(db, COLLECTIONS.checkpoints), []);
  const reports = useCollection<ExecutionLogDoc>(
    () => query(collection(db, COLLECTIONS.executionLogs), where("dateKey", "==", date)),
    [date, nonce],
  );

  const loading = demo ? false : checkpoints.loading || reports.loading;
  const cpData = demo ? demo.checkpoints : checkpoints.data;
  const reportData = demo ? demo.executions : reports.data;
  useEffect(() => {
    if (!loading) setUpdatedAt(new Date());
  }, [loading, reports.data, checkpoints.data]);

  // Reset halaman ke 1 saat filter atau tanggal berubah
  useEffect(() => {
    setPage(1);
  }, [date, unitFilter, typeFilter, statusFilter, searchQuery, pageSize, showSim, demoMode]);

  const cpMap = useMemo(() => {
    const m = new Map<string, WithId<CheckpointDoc>>();
    for (const c of cpData) m.set(c.id, c);
    return m;
  }, [cpData]);

  const liveRows = useMemo<MonitoringRow[]>(() => {
    return [...reportData]
      .sort((a, b) => millis(b.createdAt) - millis(a.createdAt))
      .map((r) => {
        const cp = cpMap.get(r.checkpointId);
        return {
          id: r.id,
          timeRange: cp?.scheduleWindow ? `${clock(r.timeLabel)} WIB` : `${clock(r.timeLabel)} WIB`,
          userName: r.userName,
          userCode: r.nip || r.userId.slice(0, 8),
          division: r.division,
          locationName: r.locationName || cp?.title || "–",
          summary: r.summary || cp?.area || "",
          qrCode: r.qrCode || cp?.qrCode || "–",
          frequency: cp?.frequency ?? "DAILY",
          proofMode: r.proofMode,
          beforePhotoRef: r.beforePhotoRef,
          afterPhotoRef: r.afterPhotoRef,
          verificationStatus: r.verificationStatus,
          verifiedAtLabel: formatVerifiedClock(r.verifiedAt),
          verifiedBy: r.verifiedBy,
          rejectionReason: r.rejectionReason,
          checklistDone: r.checklistDone,
          checklistTotal: r.checklistTotal,
          gpsLabel: r.gpsLabel,
          dateKey: r.dateKey,
          createdAtMs: millis(r.createdAt),
          isSim: Boolean(demo),
        };
      });
  }, [reportData, cpMap, demo]);

  const usingSim = !demo && !loading && liveRows.length === 0 && showSim;
  const activeRows = usingSim ? SIM_ROWS : liveRows;

  // Ringkasan 4 kartu atas
  const targetCount = usingSim ? 48 : cpData.length;
  const sentCount = usingSim ? 42 : liveRows.length;
  const approvedCount = usingSim
    ? 36
    : liveRows.filter((r) => r.verificationStatus === "APPROVED").length;
  const pendingCount = usingSim
    ? 6
    : liveRows.filter((r) => r.verificationStatus === "PENDING").length;

  // Filter tabel
  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeRows.filter((r) => {
      if (unitFilter !== "ALL" && r.division !== unitFilter) return false;
      if (typeFilter !== "ALL" && r.frequency !== typeFilter) return false;
      if (statusFilter !== "ALL" && r.verificationStatus !== statusFilter) return false;
      if (q) {
        const hay = `${r.userName} ${r.userCode} ${r.locationName} ${r.summary} ${r.qrCode}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activeRows, unitFilter, typeFilter, statusFilter, searchQuery]);

  const totalItems = filteredRows.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pagedRows = filteredRows.slice(startIdx, startIdx + pageSize);
  const showFrom = totalItems === 0 ? 0 : startIdx + 1;
  const showTo = Math.min(startIdx + pageSize, totalItems);

  const pageNumbers = useMemo(() => {
    const maxButtons = 5;
    let start = Math.max(1, safePage - Math.floor(maxButtons / 2));
    const end = Math.min(totalPages, start + maxButtons - 1);
    start = Math.max(1, end - maxButtons + 1);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }, [safePage, totalPages]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSearchQuery(searchInput);
  };

  const resetFilters = () => {
    setUnitFilter("ALL");
    setTypeFilter("ALL");
    setStatusFilter("ALL");
    setSearchInput("");
    setSearchQuery("");
  };

  const hasFilter =
    unitFilter !== "ALL" || typeFilter !== "ALL" || statusFilter !== "ALL" || searchQuery.trim() !== "";
  const maxDate = toDateKey();

  return (
    <div className="space-y-4 @2xl:space-y-5">
      {/* Bar Judul */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-shell text-white shadow-sm">
            <Icon name="clipboard" size={24} />
          </span>
          <div className="min-w-0">
            <h1>Monitoring Tugas</h1>
            <p className="mt-0.5 text-sm text-muted">Pemantauan pelaksanaan pekerjaan Cleaning Service &amp; Security</p>
          </div>
        </div>
        <div className="no-print flex flex-wrap items-center gap-2">
          <label className="flex min-h-[48px] cursor-pointer items-center gap-2 rounded-lg border border-outline bg-surface px-3 hover:bg-surface-2">
            <Icon name="calendar" size={20} className="text-primary" />
            <span className="leading-tight">
              <span className="block text-[12px] text-muted">Periode</span>
              <input
                type="date"
                aria-label="Periode tanggal"
                value={date}
                max={maxDate}
                onChange={(e) => e.target.value && setDate(e.target.value)}
                className="bg-transparent text-[14px] font-semibold tabular-nums text-ink focus:outline-none"
              />
            </span>
          </label>
          <button
            type="button"
            onClick={() => {
              setNonce((n) => n + 1);
              setUpdatedAt(new Date());
            }}
            className="flex min-h-[48px] cursor-pointer items-center gap-2 rounded-lg border border-outline bg-surface px-3 text-left hover:bg-surface-2"
          >
            <Icon name="redo" size={20} className="text-primary" />
            <span className="leading-tight">
              <span className="block text-[12px] text-muted">Perbarui</span>
              <span className="block text-[14px] font-semibold tabular-nums">{wibTime(updatedAt, true)} WIB</span>
            </span>
          </button>
        </div>
      </div>

      {(checkpoints.error || reports.error) && (
        <Notice tone="warning">Sebagian data gagal dimuat. Muat ulang halaman.</Notice>
      )}

      {usingSim && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-outline bg-surface-2 px-4 py-2.5 text-sm">
          <span className="flex flex-wrap items-center gap-2 text-ink">
            <SimBadge />
            <span>Menampilkan contoh data untuk tanggal {formatDateKey(date, { weekday: undefined, year: "numeric" })} karena belum ada laporan live di Firestore.</span>
          </span>
          <button type="button" onClick={() => setShowSim(false)} className="tap text-sm font-semibold text-primary">
            Kembali ke data live
          </button>
        </div>
      )}

      {/* 4 Kartu Ringkasan */}
      <div className="grid grid-cols-1 gap-3 @xl:grid-cols-2 @5xl:grid-cols-4 @5xl:gap-4">
        <SummaryCard
          label="Target Tugas"
          count={targetCount}
          icon="target"
          iconBg="bg-shell"
          cardClass="border-[#C9DCF2] bg-gradient-to-br from-[#F3F8FE] to-[#E4EFFC]"
        />
        <SummaryCard
          label="Tugas Dikirim"
          count={sentCount}
          percent={pct(sentCount, targetCount)}
          icon="send"
          iconBg="bg-success"
          cardClass="border-[#C3E8D8] bg-gradient-to-br from-[#F2FBF7] to-[#E2F5EC]"
        />
        <SummaryCard
          label="Tugas Disetujui"
          count={approvedCount}
          percent={pct(approvedCount, targetCount)}
          icon="tick"
          iconBg="bg-[#2E9B72]"
          cardClass="border-[#C3E8D8] bg-gradient-to-br from-[#F2FBF7] to-[#E4F6EE]"
        />
        <SummaryCard
          label="Menunggu Audit"
          count={pendingCount}
          percent={pct(pendingCount, targetCount)}
          icon="schedule"
          iconBg="bg-warning"
          cardClass="border-[#F5DDA7] bg-gradient-to-br from-[#FFFDF5] to-[#FEF4DA]"
        />
      </div>

      {/* Bar Filter Data */}
      <form
        onSubmit={handleSearchSubmit}
        className="panel no-print flex flex-wrap items-end gap-2.5 rounded-lg p-3"
        aria-label="Filter data monitoring tugas"
      >
        <div className="flex min-h-[44px] items-center gap-2 rounded-md bg-shell px-3.5 text-[14px] font-semibold text-white">
          <Icon name="filter" size={18} />
          <span>Filter Data</span>
        </div>

        <label className="min-w-[145px] flex-1 @4xl:flex-none">
          <span className="mb-0.5 block text-[12px] font-medium text-muted">Unit</span>
          <select
            aria-label="Filter unit"
            value={unitFilter}
            onChange={(e) => setUnitFilter(e.target.value as "ALL" | Division)}
            className="input !min-h-[44px] py-1.5 text-[14px]"
          >
            <option value="ALL">Semua Unit</option>
            <option value="CLEANING">Cleaning Service</option>
            <option value="SECURITY">Security</option>
          </select>
        </label>

        <label className="min-w-[145px] flex-1 @4xl:flex-none">
          <span className="mb-0.5 block text-[12px] font-medium text-muted">Jenis Tugas</span>
          <select
            aria-label="Filter jenis tugas"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as "ALL" | Frequency)}
            className="input !min-h-[44px] py-1.5 text-[14px]"
          >
            <option value="ALL">Semua</option>
            <option value="DAILY">Harian</option>
            <option value="HOURLY">Per Jam</option>
            <option value="PATROL_2H">Patroli 2 Jam</option>
            <option value="WEEKLY">Mingguan</option>
          </select>
        </label>

        <label className="min-w-[155px] flex-1 @4xl:flex-none">
          <span className="mb-0.5 block text-[12px] font-medium text-muted">Status</span>
          <select
            aria-label="Filter status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "ALL" | VerificationStatus)}
            className="input !min-h-[44px] py-1.5 text-[14px]"
          >
            <option value="ALL">Semua Status</option>
            <option value="APPROVED">Disetujui</option>
            <option value="PENDING">Menunggu Audit</option>
            <option value="REJECTED">Ditolak</option>
          </select>
        </label>

        <div className="flex min-w-[240px] flex-[2] items-end gap-2">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
              <Icon name="search" size={18} />
            </span>
            <input
              type="search"
              aria-label="Cari petugas, lokasi, atau kode QR"
              placeholder="Cari petugas, lokasi, atau kode QR..."
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setSearchQuery(e.target.value);
              }}
              className="input !min-h-[44px] pl-9 text-[14px]"
            />
          </div>
          <button
            type="submit"
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded bg-shell px-4 text-[14px] font-semibold text-white transition-colors hover:bg-primary"
          >
            Cari
          </button>
          {hasFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded border border-outline bg-surface px-3 text-[13.5px] font-semibold text-muted hover:bg-surface-2 hover:text-ink"
            >
              Reset
            </button>
          )}
        </div>
      </form>

      {/* Tabel Monitoring Tugas */}
      <section className="panel overflow-hidden rounded-lg">
        {loading ? (
          <SkeletonRows rows={6} />
        ) : pagedRows.length === 0 ? (
          <Empty>
            {hasFilter ? (
              <div className="space-y-2">
                <p>Tidak ada tugas yang cocok dengan filter yang dipilih.</p>
                <button type="button" onClick={resetFilters} className="tap text-primary underline">
                  Reset semua filter
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <p>
                  Belum ada laporan tugas masuk pada{" "}
                  <span className="font-semibold text-ink">
                    {formatDateKey(date, { weekday: "long", month: "long", year: "numeric" })}
                  </span>
                  .
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowSim(true)}
                    className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-md border border-outline bg-surface px-4 text-sm font-semibold text-shell hover:bg-surface-2"
                  >
                    <Icon name="eye" size={16} />
                    Pratinjau dengan Data Simulasi
                  </button>
                  <Link to="/titik-qr" className="tap text-sm font-semibold text-primary underline">
                    Kelola Titik QR
                  </Link>
                </div>
              </div>
            )}
          </Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-flat !text-[13.5px]">
              <caption className="sr-only">Daftar Monitoring Tugas</caption>
              <thead>
                <tr className={theme === "tera" ? "bg-shell text-white [&>th]:!border-b-0 [&>th]:!py-3 [&>th]:!font-semibold [&>th]:!text-white" : ""}>
                  <th scope="col" className="w-12 text-center">No</th>
                  <th scope="col">Waktu</th>
                  <th scope="col">Petugas</th>
                  <th scope="col">Unit</th>
                  <th scope="col">Kegiatan / Lokasi</th>
                  <th scope="col">Kode QR</th>
                  <th scope="col">Foto Bukti</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="text-center">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {pagedRows.map((row, idx) => (
                  <tr key={row.id}>
                    <td className="text-center font-semibold tabular-nums">{startIdx + idx + 1}</td>
                    <td className="whitespace-nowrap font-medium tabular-nums">{row.timeRange}</td>
                    <th scope="row" className="!font-normal">
                      <div className="flex items-center gap-2.5 whitespace-nowrap">
                        <span
                          className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary-container text-[12px] font-bold text-primary-onContainer"
                          aria-hidden="true"
                        >
                          {initials(row.userName)}
                        </span>
                        <div className="leading-tight">
                          <div className="font-semibold text-ink">{row.userName}</div>
                          <div className="text-[12px] tabular-nums text-muted">{row.userCode}</div>
                        </div>
                      </div>
                    </th>
                    <td className="whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <Icon
                          name={row.division === "SECURITY" ? "shield" : "sparkle"}
                          size={16}
                          className="text-primary"
                        />
                        <span>{row.division === "SECURITY" ? "Security" : "Cleaning Service"}</span>
                      </span>
                    </td>
                    <td className="max-w-[240px]">
                      <div className="truncate font-semibold text-ink" title={row.locationName}>
                        {row.locationName}
                      </div>
                      {row.summary && (
                        <div className="truncate text-[12px] text-muted" title={row.summary}>
                          {row.summary}
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 font-medium tabular-nums text-shell">
                        <Icon name="qr" size={18} className="text-shell/80" />
                        <span>{row.qrCode}</span>
                      </span>
                    </td>
                    <td className="whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setDetailRow(row)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded p-0.5 transition-opacity hover:opacity-85"
                        aria-label={`Lihat foto bukti ${row.locationName}`}
                      >
                        <ThumbBox
                          path={row.beforePhotoRef}
                          label={row.proofMode === "AFTER_ONLY" ? "Opsional" : "Sebelum"}
                          isSim={row.isSim}
                        />
                        <span aria-hidden="true" className="text-sm font-bold text-primary">→</span>
                        <ThumbBox path={row.afterPhotoRef} label="Sesudah" isSim={row.isSim} />
                      </button>
                    </td>
                    <td className="whitespace-nowrap">
                      <StatusCell status={row.verificationStatus} verifiedAtLabel={row.verifiedAtLabel} />
                    </td>
                    <td className="whitespace-nowrap text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailRow(row)}
                          aria-label={`Detail tugas ${row.locationName}`}
                          title="Lihat detail & foto"
                          className="grid h-9 w-9 cursor-pointer place-items-center rounded-md border border-outline bg-surface text-shell transition-colors hover:border-primary hover:bg-primary-container hover:text-primary"
                        >
                          <Icon name="eye" size={18} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setNoteRow(row)}
                          aria-label={`Catatan tugas ${row.locationName}`}
                          title="Lihat catatan & checklist"
                          className="grid h-9 w-9 cursor-pointer place-items-center rounded-md border border-outline bg-surface text-shell transition-colors hover:border-primary hover:bg-primary-container hover:text-primary"
                        >
                          <Icon name="note" size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer Pagination */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant bg-surface-2/60 px-4 py-3 text-[13.5px]">
          <div className="tabular-nums text-muted">
            Menampilkan <span className="font-semibold text-ink">{showFrom} – {showTo}</span> dari{" "}
            <span className="font-semibold text-ink">{totalItems}</span> tugas
            {usingSim && <span className="ml-2"><SimBadge /></span>}
          </div>

          <nav aria-label="Navigasi halaman" className="flex items-center gap-1">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage(1)}
              aria-label="Halaman pertama"
              className="grid h-9 w-9 cursor-pointer place-items-center rounded border border-outline bg-surface font-semibold text-ink hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-45"
            >
              «
            </button>
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label="Halaman sebelumnya"
              className="grid h-9 w-9 cursor-pointer place-items-center rounded border border-outline bg-surface font-semibold text-ink hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-45"
            >
              ‹
            </button>
            {pageNumbers.map((num) => (
              <button
                key={num}
                type="button"
                aria-current={num === safePage ? "page" : undefined}
                onClick={() => setPage(num)}
                className={`grid h-9 min-w-[36px] cursor-pointer place-items-center rounded border px-2 font-semibold tabular-nums transition-colors ${
                  num === safePage
                    ? "border-shell bg-shell text-white"
                    : "border-outline bg-surface text-ink hover:bg-surface-2"
                }`}
              >
                {num}
              </button>
            ))}
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Halaman berikutnya"
              className="grid h-9 w-9 cursor-pointer place-items-center rounded border border-outline bg-surface font-semibold text-ink hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-45"
            >
              ›
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage(totalPages)}
              aria-label="Halaman terakhir"
              className="grid h-9 w-9 cursor-pointer place-items-center rounded border border-outline bg-surface font-semibold text-ink hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-45"
            >
              »
            </button>
          </nav>

          <label className="flex items-center gap-2 text-muted">
            <span>Tampilkan</span>
            <select
              aria-label="Jumlah data per halaman"
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="input !min-h-[36px] !w-auto py-1 text-[13.5px] font-semibold tabular-nums"
            >
              {[8, 15, 25, 50].map((n) => (
                <option key={n} value={n}>
                  {n} data
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {/* Modal Detail & Foto Bukti */}
      {detailRow && (
        <Modal title={`Detail Tugas — ${detailRow.locationName}`} onClose={() => setDetailRow(null)} wide>
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-primary-container text-sm font-bold text-primary-onContainer">
                  {initials(detailRow.userName)}
                </span>
                <div>
                  <div className="font-semibold text-ink">{detailRow.userName}</div>
                  <div className="text-xs text-muted tabular-nums">
                    {detailRow.userCode} &bull; {detailRow.division === "SECURITY" ? "Security" : "Cleaning Service"} &bull; {FREQ_LABELS[detailRow.frequency]}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {detailRow.isSim && <SimBadge />}
                <StatusCell status={detailRow.verificationStatus} verifiedAtLabel={detailRow.verifiedAtLabel} />
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-3 rounded-lg bg-surface-2 p-3 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs text-muted">Waktu</dt>
                <dd className="font-semibold tabular-nums">{detailRow.timeRange}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Kode QR</dt>
                <dd className="font-semibold tabular-nums">{detailRow.qrCode}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Checklist</dt>
                <dd className="font-semibold tabular-nums">
                  {detailRow.checklistDone} / {detailRow.checklistTotal} selesai
                </dd>
              </div>
            </dl>

            <div className="grid gap-3 sm:grid-cols-2">
              {(["Sebelum", "Sesudah"] as const).map((cap) => {
                const ref = cap === "Sebelum" ? detailRow.beforePhotoRef : detailRow.afterPhotoRef;
                return (
                  <figure key={cap} className="space-y-1.5">
                    <figcaption className="flex items-center justify-between text-xs font-semibold text-muted">
                      <span>Foto {cap}</span>
                      {detailRow.isSim && <SimBadge />}
                    </figcaption>
                    {ref ? (
                      <Photo path={ref} alt={`Foto ${cap.toLowerCase()} ${detailRow.locationName}`} className="h-52" />
                    ) : (
                      <div className="grid h-44 place-items-center rounded-md border border-dashed border-outline bg-surface-2 px-4 text-center text-sm text-muted">
                        <div className="space-y-1">
                          <Icon name="photo" size={28} className="mx-auto opacity-60" />
                          <p>
                            {detailRow.isSim
                              ? "Pratinjau foto (Data Simulasi)"
                              : cap === "Sebelum" && detailRow.proofMode === "AFTER_ONLY"
                                ? "Tidak diwajibkan di titik ini"
                                : "Belum ada foto bukti"}
                          </p>
                        </div>
                      </div>
                    )}
                  </figure>
                );
              })}
            </div>

            {!detailRow.isSim && (
              <div className="flex justify-end pt-1">
                <Link
                  to={`/laporan-tugas?id=${detailRow.id}`}
                  onClick={() => setDetailRow(null)}
                  className="btn-primary btn-sm"
                >
                  Buka di Audit &amp; Validasi →
                </Link>
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* Modal Catatan & Ringkasan */}
      {noteRow && (
        <Modal title="Catatan & Ringkasan Tugas" onClose={() => setNoteRow(null)}>
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-shell">{noteRow.locationName}</span>
              {noteRow.isSim && <SimBadge />}
            </div>
            <div className="rounded-md border border-outline-variant bg-surface-2 p-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-muted">Ringkasan Kegiatan</div>
              <p className="mt-1 text-ink">{noteRow.summary || "Tidak ada catatan tambahan dari petugas."}</p>
            </div>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-xs text-muted">Petugas</dt>
                <dd className="font-semibold">{noteRow.userName}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Checklist</dt>
                <dd className="font-semibold tabular-nums">
                  {noteRow.checklistDone} dari {noteRow.checklistTotal} item
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Lokasi GPS</dt>
                <dd className="font-medium text-ink">{noteRow.gpsLabel || "Tidak tercatat"}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Status Audit</dt>
                <dd className="mt-0.5">
                  <StatusCell status={noteRow.verificationStatus} verifiedAtLabel={noteRow.verifiedAtLabel} />
                </dd>
              </div>
            </dl>
            {noteRow.rejectionReason && (
              <Notice tone="danger">
                <strong>Alasan penolakan:</strong> {noteRow.rejectionReason}
              </Notice>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
