import ContractForm from "../components/ContractForm";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { collection, doc, query, serverTimestamp, updateDoc, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useTheme } from "../lib/theme";
import { useDemoMode } from "../lib/demoMode";
import { getDemoData } from "../data/dummyData";
import { useCollection } from "../lib/hooks/useCollection";
import {
  COLLECTIONS,
  type AttendanceLogDoc,
  type Division,
  type ExecutionLogDoc,
  type UserProfileDoc,
  type UserRole,
  type UserStatus,
  type WithId,
} from "../lib/types";
import { errorText } from "../lib/errors";
import { clock, toDateKey } from "../utils/date";
import Icon, { type IconName } from "../components/Icon";
import { ConfirmDialog, Empty, FieldError, Modal, Notice, SkeletonRows, StatusChip } from "../components/ui";

type User = WithId<UserProfileDoc>;
type Editable = Pick<UserProfileDoc, "nama" | "nip" | "divisi" | "role" | "zoneName" | "shiftCode">;
type ShiftKey = "Pagi" | "Siang" | "Sore" | "Malam" | "-";
type StatusFilter = "ALL" | "HADIR" | "TIDAK_HADIR" | "PENDING" | "INACTIVE";

const ROLE_LABEL: Record<UserRole, string> = { OFFICER: "Petugas", SUPERVISOR: "Supervisor", MANAGER: "Manajer" };

const jabatanFor = (role: UserRole, d: Division) =>
  role === "OFFICER" ? (d === "SECURITY" ? "Petugas Security" : "Petugas Cleaning Service") : ROLE_LABEL[role];

const pct = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 100) : 0);
const wibTime = (d: Date) =>
  d.toLocaleTimeString("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase();

function normalizeShift(code?: string, range?: string): ShiftKey {
  const s = `${code ?? ""} ${range ?? ""}`.toLowerCase();
  if (s.includes("pagi") || s.includes("07") || s.includes("06") || s.includes("08")) return "Pagi";
  if (s.includes("siang") || s.includes("12") || s.includes("13") || s.includes("14")) return "Siang";
  if (s.includes("sore") || s.includes("15") || s.includes("16") || s.includes("17")) return "Sore";
  if (s.includes("malam") || s.includes("20") || s.includes("21") || s.includes("22")) return "Malam";
  return "-";
}

interface OfficerRow {
  id: string;
  user?: User;
  nama: string;
  nip: string;
  email: string;
  divisi: Division;
  role: UserRole;
  zoneName: string;
  shift: ShiftKey;
  accountStatus: UserStatus;
  presentToday: boolean;
  checkInLabel: string;
  kpiPercent: number | null;
  kpiSource: "live" | "none" | "sim";
  isSim?: boolean;
}

const SIM_OFFICERS: OfficerRow[] = [
  { id: "sim-1", nama: "Siti Rahmawati", nip: "CS-017", email: "siti.rahmawati@simulasi.local", divisi: "CLEANING", role: "OFFICER", zoneName: "R. Kerja Subbag Umum", shift: "Pagi", accountStatus: "ACTIVE", presentToday: true, checkInLabel: "07:03 WIB", kpiPercent: 96, kpiSource: "sim", isSim: true },
  { id: "sim-2", nama: "Rina Wulandari", nip: "CS-018", email: "rina.wulandari@simulasi.local", divisi: "CLEANING", role: "OFFICER", zoneName: "Toilet Lantai 1", shift: "Pagi", accountStatus: "ACTIVE", presentToday: true, checkInLabel: "07:01 WIB", kpiPercent: 94, kpiSource: "sim", isSim: true },
  { id: "sim-3", nama: "Andi Saputra", nip: "SCT-001", email: "andi.saputra@simulasi.local", divisi: "SECURITY", role: "OFFICER", zoneName: "Patroli Area Kantor", shift: "Pagi", accountStatus: "ACTIVE", presentToday: true, checkInLabel: "06:59 WIB", kpiPercent: 95, kpiSource: "sim", isSim: true },
  { id: "sim-4", nama: "Budi Santoso", nip: "SCT-002", email: "budi.santoso@simulasi.local", divisi: "SECURITY", role: "OFFICER", zoneName: "Keamanan & Parkir", shift: "Pagi", accountStatus: "ACTIVE", presentToday: true, checkInLabel: "07:05 WIB", kpiPercent: 95, kpiSource: "sim", isSim: true },
  { id: "sim-5", nama: "Lestari Ningsih", nip: "CS-019", email: "lestari.ningsih@simulasi.local", divisi: "CLEANING", role: "OFFICER", zoneName: "Koridor Lantai 1", shift: "Pagi", accountStatus: "ACTIVE", presentToday: true, checkInLabel: "07:07 WIB", kpiPercent: 97, kpiSource: "sim", isSim: true },
  { id: "sim-6", nama: "Deni Kurniawan", nip: "SCT-003", email: "deni.kurniawan@simulasi.local", divisi: "SECURITY", role: "OFFICER", zoneName: "Patroli Lantai 2", shift: "Siang", accountStatus: "ACTIVE", presentToday: true, checkInLabel: "12:59 WIB", kpiPercent: 91, kpiSource: "sim", isSim: true },
  { id: "sim-7", nama: "Wulan Sari", nip: "CS-020", email: "wulan.sari@simulasi.local", divisi: "CLEANING", role: "OFFICER", zoneName: "R. Rapat", shift: "Siang", accountStatus: "ACTIVE", presentToday: true, checkInLabel: "13:02 WIB", kpiPercent: 92, kpiSource: "sim", isSim: true },
  { id: "sim-8", nama: "Agus Permana", nip: "SCT-004", email: "agus.permana@simulasi.local", divisi: "SECURITY", role: "OFFICER", zoneName: "Gerbang & Tamu", shift: "Siang", accountStatus: "ACTIVE", presentToday: false, checkInLabel: "-", kpiPercent: 0, kpiSource: "sim", isSim: true },
  { id: "sim-9", nama: "Maya Puspita", nip: "CS-015", email: "maya.puspita@simulasi.local", divisi: "CLEANING", role: "OFFICER", zoneName: "Toilet Lantai 2", shift: "Sore", accountStatus: "ACTIVE", presentToday: true, checkInLabel: "15:03 WIB", kpiPercent: 89, kpiSource: "sim", isSim: true },
  { id: "sim-10", nama: "Fajar Hidayat", nip: "SCT-005", email: "fajar.hidayat@simulasi.local", divisi: "SECURITY", role: "OFFICER", zoneName: "Patroli Halaman", shift: "Sore", accountStatus: "ACTIVE", presentToday: false, checkInLabel: "-", kpiPercent: 0, kpiSource: "sim", isSim: true },
];

const SimBadge = () => (
  <span className="inline-flex items-center rounded border border-outline bg-surface-2 px-1.5 py-px text-[11px] font-semibold uppercase leading-4 tracking-wide text-muted">
    Data Simulasi
  </span>
);

function ShiftPill({ shift }: { shift: ShiftKey }) {
  const cls: Record<ShiftKey, string> = {
    Pagi: "bg-[#E2EEFC] text-[#19539E]",
    Siang: "bg-[#ECE4FB] text-[#5B35A0]",
    Sore: "bg-[#DFF3EA] text-[#1E7552]",
    Malam: "bg-[#E5E9F0] text-[#334155]",
    "-": "bg-surface-2 text-muted",
  };
  return (
    <span className={`inline-flex min-w-[54px] items-center justify-center rounded-md px-2.5 py-0.5 text-[12.5px] font-semibold ${cls[shift]}`}>
      {shift}
    </span>
  );
}

function JenisPill({ divisi }: { divisi: Division }) {
  if (divisi === "SECURITY") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md bg-[#FEF4DA] px-2.5 py-0.5 text-[12.5px] font-semibold text-[#92600A]">
        <Icon name="shield" size={14} />
        Security
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md bg-[#E3EFFC] px-2.5 py-0.5 text-[12.5px] font-semibold text-[#19539E]">
      <Icon name="sparkle" size={14} />
      Cleaning
    </span>
  );
}

function SummaryGradientCard({
  title,
  value,
  sub,
  icon,
  bgIcon,
  gradient,
}: {
  title: string;
  value: string;
  sub: string;
  icon: IconName;
  bgIcon: IconName;
  gradient: string;
}) {
  return (
    <div className={`relative flex items-center gap-4 overflow-hidden rounded-xl p-4 text-white shadow-sm ${gradient}`}>
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white text-shell shadow-sm">
        <Icon name={icon} size={26} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-[13.5px] font-semibold text-white/95">{title}</div>
        <div className="mt-0.5 font-head text-[24px] font-bold leading-7 tabular-nums">{value}</div>
        <div className="mt-1 text-[12.5px] font-medium text-white/90 tabular-nums">{sub}</div>
      </div>
      <span aria-hidden="true" className="pointer-events-none shrink-0 opacity-25">
        <Icon name={bgIcon} size={42} />
      </span>
    </div>
  );
}

function EditUser({
  user,
  isSelf,
  onClose,
  onSave,
}: {
  user: User;
  isSelf: boolean;
  onClose: () => void;
  onSave: (patch: Partial<UserProfileDoc>) => Promise<string | null>;
}) {
  const [f, setF] = useState<Editable>({
    nama: user.nama,
    nip: user.nip,
    divisi: user.divisi,
    role: user.role,
    zoneName: user.zoneName,
    shiftCode: user.shiftCode || "Pagi",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ nama?: string; nip?: string; zoneName?: string }>({});
  const [pendingAction, setPendingAction] = useState<null | "device" | "deactivate">(null);
  const isNew = user.status === "PENDING";

  async function run(patch: Partial<UserProfileDoc>) {
    setSaving(true);
    setError(await onSave(patch));
    setSaving(false);
    setPendingAction(null);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const nama = f.nama.trim();
    const nip = f.nip.trim();
    const zoneName = f.zoneName.trim();
    const errs: { nama?: string; nip?: string; zoneName?: string } = {};
    if (nama.length < 2) errs.nama = "Nama minimal 2 karakter";
    if (nip.length < 2) errs.nip = "NIP / nomor petugas minimal 2 karakter";
    if (zoneName.length < 2) errs.zoneName = "Area tugas minimal 2 karakter";
    if (errs.nama || errs.nip || errs.zoneName) {
      setFieldErrors(errs);
      setError(null);
      document.getElementById(errs.nama ? "u-nama" : errs.nip ? "u-nip" : "u-zone")?.focus();
      return;
    }
    setFieldErrors({});
    void run({
      nama,
      nip,
      zoneName,
      divisi: f.divisi,
      role: f.role,
      shiftCode: f.shiftCode,
      ...(f.role !== user.role || f.divisi !== user.divisi ? { jabatan: jabatanFor(f.role, f.divisi) } : {}),
      ...(isNew ? { status: "ACTIVE" as const } : {}),
    });
  }

  return (
    <Modal title={isNew ? "Setujui Petugas Baru" : "Ubah Data Petugas"} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <p className="text-sm text-muted">{user.email}</p>
        <div>
          <label className="label" htmlFor="u-nama">Nama Lengkap</label>
          <input
            id="u-nama"
            required
            minLength={2}
            maxLength={100}
            autoComplete="name"
            aria-invalid={Boolean(fieldErrors.nama)}
            aria-describedby={fieldErrors.nama ? "u-nama-err" : undefined}
            className="input"
            value={f.nama}
            onChange={(e) => {
              setF({ ...f, nama: e.target.value });
              if (fieldErrors.nama) setFieldErrors((prev) => ({ ...prev, nama: undefined }));
            }}
          />
          <FieldError id="u-nama-err">{fieldErrors.nama}</FieldError>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="u-nip">ID / NIP Petugas</label>
            <input
              id="u-nip"
              required
              minLength={2}
              maxLength={40}
              spellCheck={false}
              aria-invalid={Boolean(fieldErrors.nip)}
              aria-describedby={fieldErrors.nip ? "u-nip-err" : undefined}
              className="input tabular-nums"
              value={f.nip}
              onChange={(e) => {
                setF({ ...f, nip: e.target.value });
                if (fieldErrors.nip) setFieldErrors((prev) => ({ ...prev, nip: undefined }));
              }}
            />
            <FieldError id="u-nip-err">{fieldErrors.nip}</FieldError>
          </div>
          <div>
            <label className="label" htmlFor="u-shift">Shift</label>
            <select
              id="u-shift"
              className="input"
              value={normalizeShift(f.shiftCode) === "-" ? "Pagi" : normalizeShift(f.shiftCode)}
              onChange={(e) => setF({ ...f, shiftCode: e.target.value })}
            >
              <option value="Pagi">Pagi</option>
              <option value="Siang">Siang</option>
              <option value="Sore">Sore</option>
              <option value="Malam">Malam</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="u-role">Peran</label>
            <select id="u-role" disabled={isSelf} className="input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as UserRole })}>
              {Object.entries(ROLE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="u-div">Unit / Jenis</label>
            <select id="u-div" className="input" value={f.divisi} onChange={(e) => setF({ ...f, divisi: e.target.value as Division })}>
              <option value="CLEANING">Cleaning Service</option>
              <option value="SECURITY">Security</option>
            </select>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="u-zone">Unit / Area Tugas</label>
          <input
            id="u-zone"
            required
            minLength={2}
            maxLength={100}
            aria-invalid={Boolean(fieldErrors.zoneName)}
            aria-describedby={fieldErrors.zoneName ? "u-zone-err" : undefined}
            className="input"
            value={f.zoneName}
            onChange={(e) => {
              setF({ ...f, zoneName: e.target.value });
              if (fieldErrors.zoneName) setFieldErrors((prev) => ({ ...prev, zoneName: undefined }));
            }}
          />
          <FieldError id="u-zone-err">{fieldErrors.zoneName}</FieldError>
        </div>
        {error && <Notice tone="danger">{error}</Notice>}
        <button className="btn-primary" disabled={saving}>{saving ? "Menyimpan..." : isNew ? "Setujui Petugas" : "Simpan Perubahan"}</button>
      </form>
      {!isNew && user.role === "OFFICER" && <ContractForm userId={user.id} />}
      {!isSelf && (
        <div className="grid gap-2 border-t border-outline pt-4">
          {user.status === "ACTIVE" && user.deviceId && (
            <button type="button" className="btn-secondary" disabled={saving} onClick={() => setPendingAction("device")}>
              Izinkan ganti HP
            </button>
          )}
          {user.status === "INACTIVE" ? (
            <button type="button" className="btn-secondary" disabled={saving} onClick={() => run({ status: "ACTIVE" })}>Aktifkan lagi</button>
          ) : (
            <button type="button" className="btn-secondary !text-danger-text" disabled={saving} onClick={() => setPendingAction("deactivate")}>
              {isNew ? "Tolak" : "Nonaktifkan akun"}
            </button>
          )}
        </div>
      )}
      {pendingAction === "device" && (
        <ConfirmDialog
          title={`Izinkan ${user.nama} ganti HP?`}
          description="HP lama tidak bisa dipakai absen lagi."
          confirmLabel="Izinkan ganti HP"
          tone="primary"
          busy={saving}
          onConfirm={() => run({ deviceId: "" })}
          onCancel={() => setPendingAction(null)}
        />
      )}
      {pendingAction === "deactivate" && (
        <ConfirmDialog
          title={`${isNew ? "Tolak" : "Nonaktifkan"} ${user.nama}?`}
          description="Akun ini tidak bisa memakai aplikasi."
          confirmLabel={isNew ? "Tolak" : "Nonaktifkan akun"}
          tone="danger"
          busy={saving}
          onConfirm={() => run({ status: "INACTIVE" })}
          onCancel={() => setPendingAction(null)}
        />
      )}
    </Modal>
  );
}

export default function PetugasPage() {
  const { firebaseUser } = useAuth();
  const [theme] = useTheme();
  const [demoMode] = useDemoMode();
  const today = toDateKey();
  const demo = useMemo(() => (demoMode ? getDemoData(today) : null), [demoMode, today]);
  const [month, setMonth] = useState(() => today.slice(0, 7)); // YYYY-MM
  const [nonce, setNonce] = useState(0);
  const [updatedAt, setUpdatedAt] = useState(() => new Date());

  // Filter & pagination
  const [search, setSearch] = useState("");
  const [unitFilter, setUnitFilter] = useState<"ALL" | Division>("ALL");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [shiftFilter, setShiftFilter] = useState<"ALL" | ShiftKey>("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [showSim, setShowSim] = useState(false);

  // Modals
  const [detailRow, setDetailRow] = useState<OfficerRow | null>(null);
  const [editing, setEditing] = useState<User | null>(null);
  const [deactivating, setDeactivating] = useState<User | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [busyDeactivate, setBusyDeactivate] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const monthStart = `${month}-01`;
  const monthEnd = `${month}-31`;

  const usersCol = useCollection<UserProfileDoc>(() => collection(db, COLLECTIONS.users), [nonce]);
  const attendanceCol = useCollection<AttendanceLogDoc>(
    () => query(collection(db, COLLECTIONS.attendanceLogs), where("dateKey", "==", today)),
    [today, nonce],
  );
  const execCol = useCollection<ExecutionLogDoc>(
    () => query(collection(db, COLLECTIONS.executionLogs), where("dateKey", ">=", monthStart), where("dateKey", "<=", monthEnd)),
    [monthStart, monthEnd, nonce],
  );

  const loading = demo ? false : usersCol.loading || attendanceCol.loading;
  const rawUsers = demo ? demo.users : usersCol.data;
  const rawAttendance = demo ? demo.attendance : attendanceCol.data;
  const rawExecs = demo ? demo.executions : execCol.data;

  useEffect(() => {
    if (!loading) setUpdatedAt(new Date());
  }, [loading, usersCol.data, attendanceCol.data, execCol.data]);

  useEffect(() => {
    setPage(1);
  }, [search, unitFilter, statusFilter, shiftFilter, pageSize, month, showSim, demoMode]);

  // Peta kehadiran hari ini & kinerja bulan terpilih per userId
  const attMap = useMemo(() => {
    const m = new Map<string, WithId<AttendanceLogDoc>>();
    for (const a of rawAttendance) m.set(a.userId, a);
    return m;
  }, [rawAttendance]);

  const kpiMap = useMemo(() => {
    const m = new Map<string, { total: number; approved: number }>();
    for (const e of rawExecs) {
      const cur = m.get(e.userId) ?? { total: 0, approved: 0 };
      cur.total += 1;
      if (e.verificationStatus === "APPROVED") cur.approved += 1;
      m.set(e.userId, cur);
    }
    return m;
  }, [rawExecs]);

  const pendingUsers = useMemo(() => rawUsers.filter((u) => u.status === "PENDING"), [rawUsers]);

  const liveRows = useMemo<OfficerRow[]>(() => {
    const order: UserStatus[] = ["PENDING", "ACTIVE", "INACTIVE"];
    return [...rawUsers]
      .sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) || a.nama.localeCompare(b.nama))
      .map((u, idx) => {
        const a = attMap.get(u.id);
        const k = kpiMap.get(u.id);
        const simKpi = demo ? (a ? 89 + (idx % 9) : 0) : null;
        return {
          id: u.id,
          user: demo ? undefined : u,
          nama: u.nama,
          nip: u.nip || "-",
          email: u.email,
          divisi: u.divisi,
          role: u.role,
          zoneName: u.zoneName || "-",
          shift: normalizeShift(u.shiftCode, u.shiftTimeRange),
          accountStatus: u.status,
          presentToday: Boolean(a),
          checkInLabel: a?.checkInTimeLabel ? `${clock(a.checkInTimeLabel)} WIB` : "-",
          kpiPercent: k && k.total > 0 ? Math.round((k.approved / k.total) * 100) : simKpi,
          kpiSource: k && k.total > 0 ? (demo ? "sim" : "live") : demo ? "sim" : "none",
          isSim: Boolean(demo),
        };
      });
  }, [rawUsers, attMap, kpiMap, demo]);

  const usingSim = !demo && !loading && liveRows.length === 0 && showSim;
  const activeRows = usingSim ? SIM_OFFICERS : liveRows;

  // Hitung 3 kartu ringkasan (petugas aktif/terjadwal)
  const scheduled = useMemo(
    () => (usingSim ? SIM_OFFICERS : activeRows.filter((r) => r.accountStatus === "ACTIVE" && r.role === "OFFICER")),
    [activeRows, usingSim],
  );
  const totalCount = scheduled.length;
  const totalCs = scheduled.filter((r) => r.divisi === "CLEANING").length;
  const totalSec = scheduled.filter((r) => r.divisi === "SECURITY").length;

  const presentRows = scheduled.filter((r) => r.presentToday);
  const presentCount = presentRows.length;
  const presentCs = presentRows.filter((r) => r.divisi === "CLEANING").length;
  const presentSec = presentRows.filter((r) => r.divisi === "SECURITY").length;

  const absentRows = scheduled.filter((r) => !r.presentToday);
  const absentCount = absentRows.length;
  const absentCs = absentRows.filter((r) => r.divisi === "CLEANING").length;
  const absentSec = absentRows.filter((r) => r.divisi === "SECURITY").length;

  // Filter tabel
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeRows.filter((r) => {
      if (unitFilter !== "ALL" && r.divisi !== unitFilter) return false;
      if (shiftFilter !== "ALL" && r.shift !== shiftFilter) return false;
      if (statusFilter === "HADIR" && !(r.accountStatus === "ACTIVE" && r.presentToday)) return false;
      if (statusFilter === "TIDAK_HADIR" && !(r.accountStatus === "ACTIVE" && !r.presentToday)) return false;
      if (statusFilter === "PENDING" && r.accountStatus !== "PENDING") return false;
      if (statusFilter === "INACTIVE" && r.accountStatus !== "INACTIVE") return false;
      if (q) {
        const hay = `${r.nama} ${r.nip} ${r.email} ${r.zoneName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activeRows, unitFilter, shiftFilter, statusFilter, search]);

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

  const hasFilter =
    search.trim() !== "" || unitFilter !== "ALL" || statusFilter !== "ALL" || shiftFilter !== "ALL";

  async function save(user: User, patch: Partial<UserProfileDoc>): Promise<string | null> {
    try {
      await updateDoc(doc(db, COLLECTIONS.users, user.id), { ...patch, updatedAt: serverTimestamp() });
      setEditing(null);
      setNotice(`Data ${patch.nama ?? user.nama} berhasil disimpan.`);
      return null;
    } catch (e) {
      return errorText(e);
    }
  }

  async function confirmDeactivate() {
    if (!deactivating) return;
    setBusyDeactivate(true);
    const err = await save(deactivating, { status: "INACTIVE" });
    setBusyDeactivate(false);
    if (!err) setDeactivating(null);
  }

  return (
    <div className="space-y-4 @2xl:space-y-5">
      {/* Bar Judul */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#1D63B8] to-[#217B91] text-white shadow-sm">
            <Icon name="people" size={24} />
          </span>
          <div className="min-w-0">
            <h1>Data Petugas</h1>
            <p className="mt-0.5 text-sm text-muted">
              Daftar, profil, status kehadiran, dan kinerja tenaga alih daya (Cleaning Service &amp; Security)
            </p>
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <label className="flex min-h-[48px] cursor-pointer items-center gap-2 rounded-lg border border-outline bg-surface px-3 hover:bg-surface-2">
            <Icon name="calendar" size={20} className="text-primary" />
            <span className="leading-tight">
              <span className="block text-[12px] text-muted">Periode Data</span>
              <input
                type="month"
                aria-label="Periode data bulan"
                value={month}
                max={today.slice(0, 7)}
                onChange={(e) => e.target.value && setMonth(e.target.value)}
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
              <span className="block text-[14px] font-semibold tabular-nums">{wibTime(updatedAt)} WIB</span>
            </span>
          </button>
        </div>
      </div>

      {(usersCol.error || attendanceCol.error) && (
        <Notice tone="warning">Sebagian data gagal dimuat. Muat ulang halaman.</Notice>
      )}
      {notice && <Notice tone="success">{notice}</Notice>}

      {/* Banner persetujuan petugas baru (fitur existing tetap menonjol) */}
      {pendingUsers.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#F5DDA7] bg-[#FFF8E6] px-4 py-3 text-sm text-[#7A4E04]">
          <span className="flex items-center gap-2 font-semibold">
            <Icon name="schedule" size={18} className="shrink-0 text-[#D98218]" />
            {pendingUsers.length} petugas baru menunggu persetujuan Manajer.
          </span>
          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === "PENDING" ? "ALL" : "PENDING")}
            className="rounded-md bg-shell px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary"
          >
            {statusFilter === "PENDING" ? "Tampilkan Semua" : "Filter Menunggu"}
          </button>
        </div>
      )}

      {usingSim && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-outline bg-surface-2 px-4 py-2.5 text-sm">
          <span className="flex flex-wrap items-center gap-2 text-ink">
            <SimBadge />
            <span>Menampilkan contoh data petugas karena belum ada data live di Firestore.</span>
          </span>
          <button type="button" onClick={() => setShowSim(false)} className="tap text-sm font-semibold text-primary">
            Kembali ke data live
          </button>
        </div>
      )}

      {/* 3 Kartu Ringkasan Gradien */}
      <div className="grid grid-cols-1 gap-3 @xl:grid-cols-3 @5xl:gap-4">
        <SummaryGradientCard
          title="Total Terjadwal"
          value={`${totalCount} Orang`}
          sub={`Cleaning Service: ${totalCs} | Security: ${totalSec}`}
          icon="people"
          bgIcon="calendar"
          gradient="bg-gradient-to-r from-[#1D63B8] to-[#193F70]"
        />
        <SummaryGradientCard
          title="Hadir Hari Ini"
          value={`${presentCount} Orang (${pct(presentCount, totalCount)}%)`}
          sub={`CS: ${presentCs} | Security: ${presentSec}`}
          icon="check"
          bgIcon="people"
          gradient="bg-gradient-to-r from-[#39AD82] to-[#238560]"
        />
        <SummaryGradientCard
          title="Tidak Hadir"
          value={`${absentCount} Orang (${pct(absentCount, totalCount)}%)`}
          sub={`CS: ${absentCs} | Security: ${absentSec}`}
          icon="close"
          bgIcon="people"
          gradient="bg-gradient-to-r from-[#F5BD4D] to-[#D98218]"
        />
      </div>

      {/* Bar Filter & Aksi */}
      <div className="panel no-print flex flex-wrap items-end gap-2.5 rounded-lg p-3">
        <div className="relative min-w-[210px] flex-[1.4]">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
            <Icon name="search" size={18} />
          </span>
          <input
            type="search"
            aria-label="Cari Nama atau ID Petugas"
            placeholder="Cari Nama / ID Petugas..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input !min-h-[44px] pl-9 text-[14px]"
          />
        </div>

        <label className="min-w-[140px] flex-1 @4xl:flex-none">
          <span className="mb-0.5 block text-[12px] font-medium text-muted">Unit / Jenis</span>
          <select
            aria-label="Filter Unit atau Jenis"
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
          <span className="mb-0.5 block text-[12px] font-medium text-muted">Status</span>
          <select
            aria-label="Filter Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            className="input !min-h-[44px] py-1.5 text-[14px]"
          >
            <option value="ALL">Semua Status</option>
            <option value="HADIR">Hadir Hari Ini</option>
            <option value="TIDAK_HADIR">Tidak Hadir</option>
            <option value="PENDING">Menunggu Persetujuan</option>
            <option value="INACTIVE">Nonaktif</option>
          </select>
        </label>

        <label className="min-w-[130px] flex-1 @4xl:flex-none">
          <span className="mb-0.5 block text-[12px] font-medium text-muted">Shift</span>
          <select
            aria-label="Filter Shift"
            value={shiftFilter}
            onChange={(e) => setShiftFilter(e.target.value as "ALL" | ShiftKey)}
            className="input !min-h-[44px] py-1.5 text-[14px]"
          >
            <option value="ALL">Semua Shift</option>
            <option value="Pagi">Pagi</option>
            <option value="Siang">Siang</option>
            <option value="Sore">Sore</option>
            <option value="Malam">Malam</option>
          </select>
        </label>

        {hasFilter && (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setUnitFilter("ALL");
              setStatusFilter("ALL");
              setShiftFilter("ALL");
            }}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded border border-outline bg-surface px-3 text-[13.5px] font-semibold text-muted hover:bg-surface-2 hover:text-ink"
          >
            Reset
          </button>
        )}

        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="ml-auto inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-success px-4 text-[14px] font-semibold text-white shadow-sm transition-colors hover:bg-success-text"
        >
          <Icon name="plus" size={18} />
          <span>Tambah Petugas</span>
        </button>
      </div>

      {/* Tabel Data Petugas */}
      <section className="panel overflow-hidden rounded-lg">
        {loading ? (
          <SkeletonRows rows={6} />
        ) : pagedRows.length === 0 ? (
          <Empty>
            {hasFilter ? (
              <div className="space-y-2">
                <p>Tidak ada petugas yang cocok dengan filter yang dipilih.</p>
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setUnitFilter("ALL");
                    setStatusFilter("ALL");
                    setShiftFilter("ALL");
                  }}
                  className="tap text-primary underline"
                >
                  Reset semua filter
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <p>Belum ada data petugas di Firestore. Petugas baru yang masuk via Google di aplikasi Android akan tampil otomatis di sini.</p>
                <button
                  type="button"
                  onClick={() => setShowSim(true)}
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-md border border-outline bg-surface px-4 text-sm font-semibold text-shell hover:bg-surface-2"
                >
                  <Icon name="eye" size={16} />
                  Pratinjau dengan Data Simulasi
                </button>
              </div>
            )}
          </Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-flat !text-[13.5px]">
              <caption className="sr-only">Daftar Data Petugas</caption>
              <thead>
                <tr className={theme === "tera" ? "bg-shell text-white [&>th]:!border-b-0 [&>th]:!py-3 [&>th]:!font-semibold [&>th]:!text-white" : ""}>
                  <th scope="col" className="w-12 text-center">No</th>
                  <th scope="col" className="w-14 text-center">Foto</th>
                  <th scope="col">Nama Petugas</th>
                  <th scope="col">ID Petugas</th>
                  <th scope="col">Jenis</th>
                  <th scope="col">Unit / Area Tugas</th>
                  <th scope="col" className="text-center">Shift</th>
                  <th scope="col">Status Hari Ini</th>
                  <th scope="col">Kinerja (Bulan Ini)</th>
                  <th scope="col" className="text-center">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {pagedRows.map((row, idx) => {
                  const isSelf = Boolean(row.user && row.user.id === firebaseUser?.uid);
                  const kpiVal = row.kpiPercent ?? 0;
                  return (
                    <tr key={row.id}>
                      <td className="text-center font-semibold tabular-nums">{startIdx + idx + 1}</td>
                      <td className="text-center">
                        <span
                          className={`mx-auto grid h-9 w-9 place-items-center rounded-full text-[12px] font-bold ring-2 ring-surface-high ${
                            row.divisi === "SECURITY"
                              ? "bg-[#FEF4DA] text-[#92600A]"
                              : "bg-primary-container text-primary-onContainer"
                          }`}
                          aria-hidden="true"
                        >
                          {initials(row.nama)}
                        </span>
                      </td>
                      <th scope="row" className="!font-semibold">
                        <div className="whitespace-nowrap text-ink">{row.nama}</div>
                        {(row.role !== "OFFICER" || row.accountStatus !== "ACTIVE") && (
                          <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[11.5px] font-medium">
                            {row.role !== "OFFICER" && (
                              <span className="rounded bg-surface-high px-1.5 py-px text-shell">{ROLE_LABEL[row.role]}</span>
                            )}
                            {row.accountStatus === "PENDING" && (
                              <span className="rounded bg-warning-container px-1.5 py-px text-warning-text">Menunggu Persetujuan</span>
                            )}
                            {row.accountStatus === "INACTIVE" && (
                              <span className="rounded bg-surface-2 px-1.5 py-px text-muted">Nonaktif</span>
                            )}
                          </div>
                        )}
                      </th>
                      <td className="whitespace-nowrap font-medium tabular-nums text-muted">{row.nip}</td>
                      <td className="whitespace-nowrap">
                        <JenisPill divisi={row.divisi} />
                      </td>
                      <td className="max-w-[200px] truncate" title={row.zoneName}>
                        {row.zoneName}
                      </td>
                      <td className="whitespace-nowrap text-center">
                        <ShiftPill shift={row.shift} />
                      </td>
                      <td className="whitespace-nowrap">
                        {row.accountStatus === "PENDING" ? (
                          <StatusChip label="Menunggu" icon="schedule" tone="warning" />
                        ) : row.accountStatus === "INACTIVE" ? (
                          <StatusChip label="Nonaktif" icon="close" tone="neutral" />
                        ) : row.presentToday ? (
                          <span className="inline-flex items-center gap-2">
                            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-success text-white">
                              <Icon name="tick" size={14} />
                            </span>
                            <span className="leading-tight">
                              <span className="block text-[13px] font-semibold text-success-text">Hadir</span>
                              <span className="block text-[11.5px] tabular-nums text-muted">{row.checkInLabel}</span>
                            </span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-2">
                            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-danger text-white">
                              <Icon name="close" size={14} />
                            </span>
                            <span className="leading-tight">
                              <span className="block text-[13px] font-semibold text-danger-text">Tidak Hadir</span>
                              <span className="block text-[11.5px] text-muted">-</span>
                            </span>
                          </span>
                        )}
                      </td>
                      <td className="min-w-[130px]">
                        <div className="flex items-center justify-between text-[12.5px] font-bold tabular-nums">
                          <span>{row.kpiPercent !== null ? `${row.kpiPercent}%` : "-"}</span>
                          {row.kpiSource === "sim" && <span className="text-[10px] font-medium text-muted">Simulasi</span>}
                        </div>
                        <div
                          className="mt-1 h-2 w-full overflow-hidden rounded-full bg-surface-high"
                          role="progressbar"
                          aria-label={`Kinerja ${row.nama}`}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={kpiVal}
                        >
                          <div
                            className={`h-full rounded-full ${kpiVal > 0 ? "bg-success" : "bg-outline"}`}
                            style={{ width: `${kpiVal}%` }}
                          />
                        </div>
                      </td>
                      <td className="whitespace-nowrap text-center">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailRow(row)}
                            aria-label={`Lihat profil ${row.nama}`}
                            title="Lihat profil"
                            className="grid h-8 w-8 cursor-pointer place-items-center rounded-md text-[#1D63B8] transition-colors hover:bg-[#E3EFFC]"
                          >
                            <Icon name="eye" size={18} />
                          </button>
                          <button
                            type="button"
                            disabled={!row.user}
                            onClick={() => {
                              if (row.user) {
                                setNotice(null);
                                setEditing(row.user);
                              }
                            }}
                            aria-label={`Ubah data ${row.nama}`}
                            title={row.user ? (row.accountStatus === "PENDING" ? "Periksa & Setujui" : "Ubah data") : "Data simulasi tidak dapat diubah"}
                            className="grid h-8 w-8 cursor-pointer place-items-center rounded-md text-primary transition-colors hover:bg-primary-container disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Icon name="edit" size={17} />
                          </button>
                          <button
                            type="button"
                            disabled={!row.user || isSelf || row.accountStatus === "INACTIVE"}
                            onClick={() => row.user && setDeactivating(row.user)}
                            aria-label={`Nonaktifkan ${row.nama}`}
                            title={
                              !row.user
                                ? "Data simulasi"
                                : isSelf
                                  ? "Tidak dapat menonaktifkan akun sendiri"
                                  : row.accountStatus === "INACTIVE"
                                    ? "Sudah nonaktif"
                                    : "Nonaktifkan akun"
                            }
                            className="grid h-8 w-8 cursor-pointer place-items-center rounded-md text-danger transition-colors hover:bg-danger-container disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            <Icon name="trash" size={17} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer Pagination */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant bg-surface-2/60 px-4 py-3 text-[13.5px]">
          <div className="tabular-nums text-muted">
            Menampilkan <span className="font-semibold text-ink">{showFrom} – {showTo}</span> dari{" "}
            <span className="font-semibold text-ink">{totalItems}</span> data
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
            <select
              aria-label="Jumlah data per halaman"
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="input !min-h-[36px] !w-auto py-1 text-[13.5px] font-semibold tabular-nums"
            >
              {[10, 20, 50].map((n) => (
                <option key={n} value={n}>
                  {n} / halaman
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {/* Modal Detail Profil Petugas */}
      {detailRow && (
        <Modal title={`Profil Petugas — ${detailRow.nama}`} onClose={() => setDetailRow(null)}>
          <div className="space-y-4 text-sm">
            <div className="flex items-center gap-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-primary-container text-base font-bold text-primary-onContainer">
                {initials(detailRow.nama)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base font-semibold text-shell">{detailRow.nama}</span>
                  {detailRow.isSim && <SimBadge />}
                </div>
                <div className="truncate text-muted">{detailRow.email}</div>
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-3 rounded-lg bg-surface-2 p-3.5">
              <div>
                <dt className="text-xs text-muted">ID / NIP Petugas</dt>
                <dd className="font-semibold tabular-nums">{detailRow.nip}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Peran</dt>
                <dd className="font-semibold">{ROLE_LABEL[detailRow.role]}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Unit / Jenis</dt>
                <dd className="mt-0.5"><JenisPill divisi={detailRow.divisi} /></dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Shift</dt>
                <dd className="mt-0.5"><ShiftPill shift={detailRow.shift} /></dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-muted">Area Tugas</dt>
                <dd className="font-semibold">{detailRow.zoneName}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Kehadiran Hari Ini</dt>
                <dd className="font-semibold tabular-nums">
                  {detailRow.presentToday ? `Hadir (${detailRow.checkInLabel})` : "Belum / Tidak Hadir"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Kinerja Bulan Ini</dt>
                <dd className="font-semibold tabular-nums">
                  {detailRow.kpiPercent !== null ? `${detailRow.kpiPercent}%` : "Belum ada laporan"}
                </dd>
              </div>
            </dl>
            {detailRow.user && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    const u = detailRow.user!;
                    setDetailRow(null);
                    setEditing(u);
                  }}
                  className="btn-primary btn-sm"
                >
                  Ubah Data Petugas
                </button>
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* Modal Tambah Petugas (Panduan Aktivasi Firebase Auth) */}
      {addOpen && (
        <Modal title="Tambah Petugas Baru" onClose={() => setAddOpen(false)}>
          <div className="space-y-3 text-sm leading-relaxed text-ink">
            <p>
              Pendaftaran akun petugas terhubung langsung dengan autentikasi Google di aplikasi Android <strong>TERA Benteng</strong>:
            </p>
            <ol className="list-decimal space-y-1.5 pl-5 text-muted">
              <li>Minta petugas baru masuk menggunakan akun Google mereka di aplikasi Android TERA Benteng.</li>
              <li>Akun otomatis muncul di tabel ini dengan status <strong className="text-warning-text">Menunggu Persetujuan</strong>.</li>
              <li>Klik tombol <strong>Ubah (ikon pensil)</strong> untuk melengkapi NIP, Unit, Shift, dan Area Tugas, lalu klik <strong>Setujui Petugas</strong>.</li>
            </ol>
            {pendingUsers.length > 0 && (
              <Notice tone="warning">
                Saat ini ada <strong>{pendingUsers.length}</strong> petugas baru yang menunggu persetujuan Anda.
              </Notice>
            )}
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => {
                  setAddOpen(false);
                  if (pendingUsers.length > 0) setStatusFilter("PENDING");
                }}
                className="btn-primary btn-sm"
              >
                {pendingUsers.length > 0 ? "Lihat Petugas Menunggu" : "Mengerti"}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal Ubah / Setujui Petugas */}
      {editing && (
        <EditUser
          key={editing.id}
          user={editing}
          isSelf={editing.id === firebaseUser?.uid}
          onClose={() => setEditing(null)}
          onSave={(p) => save(editing, p)}
        />
      )}

      {/* Konfirmasi Nonaktifkan Akun (Tombol Hapus) */}
      {deactivating && (
        <ConfirmDialog
          title={`Nonaktifkan akun ${deactivating.nama}?`}
          description="Akun ini tidak lagi dapat masuk ke aplikasi, namun riwayat absensi dan laporan tugasnya tetap tersimpan."
          confirmLabel="Nonaktifkan akun"
          tone="danger"
          busy={busyDeactivate}
          onConfirm={() => void confirmDeactivate()}
          onCancel={() => setDeactivating(null)}
        />
      )}
    </div>
  );
}
