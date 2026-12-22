import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { collection, limit, orderBy, query, where } from "firebase/firestore";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { db } from "../lib/firebase";
import { useCollection } from "../lib/hooks/useCollection";
import { useOfficeConfig } from "../lib/hooks/useOfficeConfig";
import { useStorageUrl } from "../lib/hooks/useStorageUrl";
import {
  COLLECTIONS,
  type AttendanceLogDoc,
  type ExecutionLogDoc,
  type IncidentTicketDoc,
  type UserProfileDoc,
  type WithId,
} from "../lib/types";
import { daysAgoKey, toDateKey } from "../utils/date";
import { formatCoordinates, googleMapsUrl, isValidLatLng } from "../utils/office";
import GeofenceMap from "../components/GeofenceMap";
import Icon, { type IconName } from "../components/Icon";
import {
  DivisionChip,
  FlatProgressBar,
  SectionHeader,
  StatusChip,
  VerificationChip,
} from "../components/ui";

const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 100) : 0);

function HeroKpiCard({
  label,
  value,
  sub,
  badge,
  icon,
  bgClass,
  to,
}: {
  label: string;
  value: string | number;
  sub: string;
  badge?: string;
  icon: IconName;
  bgClass: string;
  to?: string;
}) {
  const inner = (
    <div className={`flex h-full flex-col justify-between rounded-md p-4 text-white transition-opacity hover:opacity-95 ${bgClass}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-medium text-white/85">{label}</div>
          <div className="mt-1 text-[28px] font-bold leading-8 tracking-display tabular-nums">
            {value}
          </div>
        </div>
        <div className="flex flex-col items-end gap-1">
          <div className="grid h-9 w-9 place-items-center rounded-full bg-white/15">
            <Icon name={icon} size={20} />
          </div>
          {badge && (
            <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-bold tabular-nums">
              {badge}
            </span>
          )}
        </div>
      </div>
      <div className="mt-2.5 border-t border-white/15 pt-2 text-xs text-white/85">{sub}</div>
    </div>
  );
  return to ? <Link to={to} className="block">{inner}</Link> : inner;
}

function SelfieModal({
  log,
  onClose,
}: {
  log: WithId<AttendanceLogDoc>;
  onClose: () => void;
}) {
  const { url, loading, error, isLocalDevicePath } = useStorageUrl(log.selfieRef);
  return (
    <div
      className="fixed inset-0 z-40 grid place-items-center overflow-y-auto bg-ink/50 p-4"
      onClick={onClose}
    >
      <div
        className="my-4 max-h-[92vh] w-full max-w-md overflow-y-auto rounded-lg border border-outline bg-surface p-4 sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-outline pb-3">
          <div>
            <h2>Swafoto Check-in</h2>
            <p className="text-xs text-muted">
              {log.userName} · {log.dateLabel} {log.checkInTimeLabel} · {log.gpsDistanceMeters} m
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="grid h-8 w-8 place-items-center rounded hover:bg-surface-2"
          >
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="mt-4 grid aspect-video place-items-center overflow-hidden rounded-md border border-outline bg-surface-2 p-3 text-center text-xs text-muted">
          {!log.selfieRef ? (
            "Tidak ada swafoto."
          ) : isLocalDevicePath ? (
            <span className="text-warning-text">{error}</span>
          ) : error ? (
            <span className="text-danger-text">Gagal memuat swafoto.</span>
          ) : loading || !url ? (
            "Memuat swafoto..."
          ) : (
            <a href={url} target="_blank" rel="noreferrer" className="block h-full w-full">
              <img src={url} alt={`Swafoto ${log.userName}`} className="h-full w-full object-contain" />
            </a>
          )}
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono">{formatCoordinates(log.latitude, log.longitude)}</span>
            {isValidLatLng(log.latitude, log.longitude) && (
              <a
                href={googleMapsUrl(log.latitude, log.longitude)}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-primary hover:underline"
              >
                Google Maps ↗
              </a>
            )}
          </div>
          {log.mockDetected || !log.insideGeofence ? (
            <StatusChip
              label={log.mockDetected ? "Mock location" : "Luar area kantor"}
              icon="error"
              tone="danger"
            />
          ) : (
            <StatusChip label="Dalam area kantor" icon="check" tone="success" />
          )}
        </div>
      </div>
    </div>
  );
}

export default function BerandaPage() {
  const today = toDateKey();
  const weekStart = daysAgoKey(6);
  const office = useOfficeConfig();
  const [selfieLog, setSelfieLog] = useState<WithId<AttendanceLogDoc> | null>(null);

  const week = useCollection<AttendanceLogDoc>(
    () => query(collection(db, COLLECTIONS.attendanceLogs), where("dateKey", ">=", weekStart)),
    [weekStart],
  );
  const execToday = useCollection<ExecutionLogDoc>(
    () => query(collection(db, COLLECTIONS.executionLogs), where("dateKey", "==", today)),
    [today],
  );
  const pendingAudits = useCollection<ExecutionLogDoc>(
    () => query(collection(db, COLLECTIONS.executionLogs), where("verificationStatus", "==", "PENDING")),
    [],
  );
  const officers = useCollection<UserProfileDoc>(
    () =>
      query(
        collection(db, COLLECTIONS.users),
        where("role", "==", "OFFICER"),
        where("status", "==", "ACTIVE"),
      ),
    [],
  );
  const openIncidents = useCollection<IncidentTicketDoc>(
    () => query(collection(db, COLLECTIONS.incidentTickets), where("resolved", "==", false)),
    [],
  );
  const feedAtt = useCollection<AttendanceLogDoc>(
    () => query(collection(db, COLLECTIONS.attendanceLogs), orderBy("createdAt", "desc"), limit(12)),
    [],
  );
  const feedExec = useCollection<ExecutionLogDoc>(
    () => query(collection(db, COLLECTIONS.executionLogs), orderBy("createdAt", "desc"), limit(12)),
    [],
  );

  const attToday = useMemo(() => week.data.filter((l) => l.dateKey === today), [week.data, today]);
  const present = new Set(attToday.map((l) => l.userId)).size;
  const absent = Math.max(0, officers.data.length - present);

  const checklistDone = execToday.data.reduce((s, l) => s + l.checklistDone, 0);
  const checklistTotal = execToday.data.reduce((s, l) => s + l.checklistTotal, 0);
  const attPct = pct(present, officers.data.length);
  const taskPct = pct(checklistDone, checklistTotal);
  const sosCount = openIncidents.data.filter((t) => t.priority === "SOS").length;

  // Distribusi Tugas Hari Ini (Donut)
  const taskDist = useMemo(() => {
    const approved = execToday.data.filter((e) => e.verificationStatus === "APPROVED").length;
    const pending = execToday.data.filter((e) => e.verificationStatus === "PENDING").length;
    const rejected = execToday.data.filter((e) => e.verificationStatus === "REJECTED").length;
    const total = execToday.data.length;
    return {
      total,
      approved,
      pending,
      rejected,
      slices: [
        { name: "Selesai / Disetujui", value: approved, color: "#2E7D5B" },
        { name: "Proses / Menunggu", value: pending, color: "#B7791F" },
        { name: "Perlu Perbaikan", value: rejected, color: "#C2413B" },
      ],
    };
  }, [execToday.data]);

  // Kinerja per Unit (Cleaning Service vs Security)
  const unitPerf = useMemo(() => {
    const calc = (div: "CLEANING" | "SECURITY") => {
      const list = execToday.data.filter((e) => e.division === div);
      const done = list.reduce((s, e) => s + e.checklistDone, 0);
      const total = list.reduce((s, e) => s + e.checklistTotal, 0);
      return { done, total, pct: pct(done, total), count: list.length };
    };
    return { cleaning: calc("CLEANING"), security: calc("SECURITY") };
  }, [execToday.data]);

  const chart = useMemo(() => {
    const days: { date: string; cleaning: number; security: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const key = daysAgoKey(i);
      const cleaning = new Set(
        week.data.filter((l) => l.dateKey === key && l.division === "CLEANING").map((l) => l.userId),
      );
      const security = new Set(
        week.data.filter((l) => l.dateKey === key && l.division === "SECURITY").map((l) => l.userId),
      );
      days.push({ date: key.slice(5), cleaning: cleaning.size, security: security.size });
    }
    return days;
  }, [week.data]);

  const feed = useMemo(() => {
    type Item = {
      id: string;
      at: number;
      time: string;
      petugas: string;
      division: "CLEANING" | "SECURITY";
      kegiatan: string;
      lokasi: string;
      chip: React.ReactNode;
      attendanceLog?: WithId<AttendanceLogDoc>;
    };
    const items: Item[] = [
      ...feedAtt.data.map((l) => {
        const bad = l.mockDetected || !l.insideGeofence;
        return {
          id: `a-${l.id}`,
          at: l.createdAt?.toMillis?.() ?? 0,
          time: l.checkInTimeLabel,
          petugas: l.userName,
          division: l.division,
          kegiatan: "Check-in GPS",
          lokasi: `${l.gpsDistanceMeters} m dari kantor`,
          attendanceLog: l,
          chip: bad ? (
            <StatusChip label={l.mockDetected ? "Mock location" : "Luar area"} icon="error" tone="danger" />
          ) : (
            <StatusChip label="Dalam area" icon="check" tone="success" />
          ),
        };
      }),
      ...feedExec.data.map((l) => ({
        id: `e-${l.id}`,
        at: l.createdAt?.toMillis?.() ?? 0,
        time: l.timeLabel,
        petugas: l.userName,
        division: l.division,
        kegiatan: `${l.checklistDone}/${l.checklistTotal} checklist`,
        lokasi: `${l.locationName} (${l.qrCode})`,
        chip: <VerificationChip status={l.verificationStatus} />,
      })),
    ];
    return items.sort((a, b) => b.at - a.at).slice(0, 10);
  }, [feedAtt.data, feedExec.data]);

  const activeIncidentsSorted = useMemo(
    () =>
      [...openIncidents.data]
        .sort((a, b) => {
          if (a.priority === "SOS" && b.priority !== "SOS") return -1;
          if (b.priority === "SOS" && a.priority !== "SOS") return 1;
          return (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);
        })
        .slice(0, 6),
    [openIncidents.data],
  );

  const errors = [week, execToday, pendingAudits, officers, openIncidents, feedAtt, feedExec]
    .map((r) => r.error)
    .filter(Boolean);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1>Dashboard Operasional</h1>
          <p className="text-sm text-muted">
            Ringkasan kehadiran, progres tugas, geofence, dan insiden · {today}
          </p>
        </div>
        <StatusChip
          label={`Geofence ≤ ${office.geofenceRadiusMeters} m`}
          icon="info"
          tone="primary"
        />
      </div>

      {errors.length > 0 && (
        <div className="flex gap-2 rounded-md bg-warning-container p-3 text-sm text-warning-text">
          <Icon name="info" size={18} />
          <div>
            Sebagian data tidak dapat dimuat: <span className="text-xs">{errors[0]}</span>
          </div>
        </div>
      )}

      {sosCount > 0 && (
        <Link
          to="/insiden"
          className="flex animate-sos items-center justify-between gap-3 rounded-md bg-sos p-4 text-white"
          role="alert"
        >
          <div className="flex items-center gap-3">
            <Icon name="siren" size={24} />
            <div className="font-semibold">{sosCount} tiket darurat SOS belum ditangani</div>
          </div>
          <span className="text-xs font-semibold underline">Tangani sekarang →</span>
        </Link>
      )}

      {/* 4 Kartu KPI Institusional (Hal. 3) */}
      <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-4">
        <HeroKpiCard
          label="Kehadiran Petugas"
          value={`${present} / ${officers.data.length}`}
          badge={`${attPct}%`}
          sub={`Hadir: ${present} | Belum hadir: ${absent}`}
          icon="people"
          bgClass="bg-primary"
        />
        <HeroKpiCard
          label="Tugas Selesai"
          value={`${checklistDone} / ${checklistTotal}`}
          badge={`${taskPct}%`}
          sub={`${execToday.data.length} laporan masuk hari ini`}
          icon="check"
          bgClass="bg-success"
        />
        <HeroKpiCard
          label="Audit Tertunda"
          value={pendingAudits.data.length}
          sub="Menunggu validasi Supervisor"
          icon="photo"
          bgClass="bg-warning"
          to="/audit-foto"
        />
        <HeroKpiCard
          label="Insiden Aktif"
          value={openIncidents.data.length}
          badge={sosCount > 0 ? `${sosCount} SOS` : undefined}
          sub="Perlu tindak lanjut segera"
          icon="siren"
          bgClass="bg-danger"
          to="/insiden"
        />
      </div>

      {/* Baris Tengah: Distribusi Tugas Donut, Kinerja per Unit, Peta Geofence (Hal. 3) */}
      <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-2 2xl:grid-cols-12">
        {/* Donut Distribusi Tugas Hari Ini */}
        <section className="card flex min-w-0 flex-col overflow-hidden 2xl:col-span-4">
          <SectionHeader title="Distribusi Tugas Hari Ini" />
          <div className="flex flex-1 flex-col items-center justify-center gap-4">
            <div className="relative h-40 w-40 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={
                      taskDist.total > 0
                        ? taskDist.slices
                        : [{ name: "Kosong", value: 1, color: "#EEF2F7" }]
                    }
                    dataKey="value"
                    innerRadius={46}
                    outerRadius={68}
                    paddingAngle={taskDist.total > 0 ? 2 : 0}
                    stroke="none"
                  >
                    {(taskDist.total > 0
                      ? taskDist.slices
                      : [{ name: "Kosong", value: 1, color: "#EEF2F7" }]
                    ).map((s) => (
                      <Cell key={s.name} fill={s.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    wrapperStyle={{ zIndex: 20, maxWidth: "200px" }}
                    contentStyle={{
                      borderRadius: 8,
                      borderColor: "#DDE3EC",
                      fontSize: 12,
                      padding: "6px 10px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-bold leading-none text-ink tabular-nums">
                  {taskDist.total}
                </span>
                <span className="mt-0.5 text-[11px] text-muted">Laporan</span>
              </div>
            </div>
            <div className="w-full space-y-2 text-xs">
              {taskDist.slices.map((s) => (
                <div key={s.name} className="flex items-center justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-2 text-muted">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: s.color }}
                    />
                    <span className="truncate">{s.name}</span>
                  </span>
                  <span className="shrink-0 whitespace-nowrap font-semibold text-ink tabular-nums">
                    {s.value} ({pct(s.value, taskDist.total)}%)
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Kinerja per Unit */}
        <section className="card flex min-w-0 flex-col justify-between overflow-hidden 2xl:col-span-4">
          <div>
            <SectionHeader title="Kinerja per Unit" />
            <div className="space-y-4 pt-1">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <DivisionChip division="CLEANING" />
                  <span className="whitespace-nowrap font-semibold text-ink tabular-nums">
                    {unitPerf.cleaning.pct}% ({unitPerf.cleaning.done}/{unitPerf.cleaning.total})
                  </span>
                </div>
                <FlatProgressBar value={unitPerf.cleaning.pct} tone="primary" />
                <div className="text-[11px] text-muted tabular-nums">
                  {unitPerf.cleaning.count} laporan masuk hari ini
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <DivisionChip division="SECURITY" />
                  <span className="whitespace-nowrap font-semibold text-ink tabular-nums">
                    {unitPerf.security.pct}% ({unitPerf.security.done}/{unitPerf.security.total})
                  </span>
                </div>
                <FlatProgressBar value={unitPerf.security.pct} tone="success" />
                <div className="text-[11px] text-muted tabular-nums">
                  {unitPerf.security.count} laporan masuk hari ini
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 space-y-2.5">
            <div className="grid grid-cols-3 gap-2">
              <div className="metric">
                <span className="text-base font-bold text-success-text tabular-nums">
                  {taskDist.approved}
                </span>
                <span className="text-[10px] text-muted">Disetujui</span>
              </div>
              <div className="metric">
                <span className="text-base font-bold text-warning-text tabular-nums">
                  {taskDist.pending}
                </span>
                <span className="text-[10px] text-muted">Menunggu</span>
              </div>
              <div className="metric">
                <span className="text-base font-bold text-danger-text tabular-nums">
                  {taskDist.rejected}
                </span>
                <span className="text-[10px] text-muted">Revisi</span>
              </div>
            </div>
            <div className="rounded-md bg-surface-2 p-2.5 text-xs text-muted">
              Persentase dihitung dari item checklist terselesaikan dibanding total item laporan hari ini.
            </div>
          </div>
        </section>

        {/* Peta Lokasi Petugas Realtime */}
        <section className="card flex min-w-0 flex-col overflow-hidden lg:col-span-2 2xl:col-span-4">
          <SectionHeader
            title="Peta Lokasi Petugas"
            right={
              <span className="whitespace-nowrap text-xs font-medium text-muted tabular-nums">
                {attToday.length} check-in
              </span>
            }
          />
          <div className="min-w-0 flex-1">
            <GeofenceMap logs={attToday} office={office} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <StatusChip label="Dalam area kantor" icon="check" tone="success" />
            <StatusChip label="Luar area / mock" icon="error" tone="danger" />
            <StatusChip label="Titik kantor BPS" icon="info" tone="primary" />
          </div>
        </section>
      </div>

      {/* Grafik Kehadiran 7 Hari */}
      <section className="card overflow-hidden">
        <SectionHeader
          title="Tren Kehadiran 7 Hari Terakhir"
          right={
            <div className="flex flex-wrap items-center gap-1.5">
              <DivisionChip division="CLEANING" />
              <DivisionChip division="SECURITY" />
            </div>
          }
        />
        <div className="h-60 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#DDE3EC" vertical={false} />
              <XAxis dataKey="date" tick={{ fill: "#55627A", fontSize: 12 }} stroke="#DDE3EC" />
              <YAxis allowDecimals={false} tick={{ fill: "#55627A", fontSize: 12 }} stroke="#DDE3EC" />
              <Tooltip cursor={{ fill: "#EEF2F7" }} contentStyle={{ borderRadius: 8, borderColor: "#DDE3EC" }} />
              <Bar dataKey="cleaning" name="Cleaning" stackId="a" fill="#1E4B8F" radius={[0, 0, 0, 0]} />
              <Bar dataKey="security" name="Security" stackId="a" fill="#2B7A8C" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Baris Bawah: Aktivitas Terbaru & Daftar Insiden Aktif (Hal. 3) */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <section className="card min-w-0 overflow-x-auto !p-0 xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline px-4 py-3">
            <h2>Aktivitas Terbaru (Real Time)</h2>
            <Link to="/audit-foto" className="whitespace-nowrap text-xs font-semibold text-primary hover:underline">
              Lihat Semua →
            </Link>
          </div>
          <table className="table-flat min-w-[560px]">
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Petugas</th>
                <th>Unit</th>
                <th>Kegiatan &amp; Lokasi</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {feed.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-muted">
                    Belum ada aktivitas terbaru.
                  </td>
                </tr>
              )}
              {feed.map((f) => (
                <tr key={f.id} className="hover:bg-canvas/70">
                  <td className="whitespace-nowrap text-xs font-medium tabular-nums text-muted">
                    {f.time}
                  </td>
                  <td className="font-semibold text-ink">{f.petugas}</td>
                  <td>
                    <DivisionChip division={f.division} />
                  </td>
                  <td className="text-xs">
                    <div className="font-medium text-ink">{f.kegiatan}</div>
                    <div className="max-w-[220px] truncate text-muted">{f.lokasi}</div>
                  </td>
                  <td>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {f.chip}
                      {f.attendanceLog?.selfieRef && (
                        <button
                          type="button"
                          aria-label="Lihat swafoto check-in"
                          onClick={() => setSelfieLog(f.attendanceLog!)}
                          className="btn-secondary btn-sm !min-h-[32px] !min-w-[32px] !px-2"
                        >
                          <Icon name="eye" size={14} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="card min-w-0 overflow-x-auto !p-0 xl:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline px-4 py-3">
            <h2>Daftar Insiden Aktif</h2>
            <Link to="/insiden" className="whitespace-nowrap text-xs font-semibold text-primary hover:underline">
              Lihat Semua →
            </Link>
          </div>
          <table className="table-flat min-w-[380px]">
            <thead>
              <tr>
                <th>Insiden &amp; Lokasi</th>
                <th>Prioritas</th>
              </tr>
            </thead>
            <tbody>
              {activeIncidentsSorted.length === 0 && (
                <tr>
                  <td colSpan={2} className="py-6 text-center text-muted">
                    Tidak ada insiden aktif. Area aman.
                  </td>
                </tr>
              )}
              {activeIncidentsSorted.map((t) => (
                <tr key={t.id} className="hover:bg-canvas/70">
                  <td>
                    <div className="font-semibold text-ink">{t.title}</div>
                    <div className="text-xs text-muted">
                      {t.location} · {t.reportedAt}
                    </div>
                  </td>
                  <td>
                    {t.priority === "SOS" ? (
                      <span className="inline-flex animate-sos items-center gap-1 rounded-full bg-sos px-2.5 py-0.5 text-[11px] font-bold text-white">
                        SOS
                      </span>
                    ) : t.priority === "HIGH" ? (
                      <StatusChip label="Tinggi" icon="error" tone="warning" />
                    ) : (
                      <StatusChip label="Rendah" icon="info" tone="neutral" />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      {selfieLog && <SelfieModal log={selfieLog} onClose={() => setSelfieLog(null)} />}
    </div>
  );
}
