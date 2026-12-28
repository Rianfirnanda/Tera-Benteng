import { lazy, Suspense, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/AuthContext";
import { useOfficeConfig } from "../lib/hooks/useOfficeConfig";
import type { AttendanceLogDoc, CheckpointDoc, Division, ExecutionLogDoc, IncidentTicketDoc, UserProfileDoc, VerificationStatus, WithId } from "../lib/types";
import { clock, formatDateKey, millis, toDateKey } from "../utils/date";
import Icon, { type IconName } from "./Icon";
import { Avatar, Donut, Empty, Photo, StatusChip, type Tone, divisionLabel } from "./ui";

type Point = WithId<CheckpointDoc>;
type Report = WithId<ExecutionLogDoc>;

const StaffMap = lazy(() => import("./StaffMap"));

const pct = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 1000) / 10 : 0);
const fmtPct = (n: number) => `${n.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;
const wibTime = (d: Date, seconds = false) =>
  d.toLocaleTimeString("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", ...(seconds ? { second: "2-digit" } : {}), hour12: false });

/** Cincin persen; teks angka selalu ikut tampil, tidak hanya warna. */
function Ring({ value, size = 68, stroke = 7, track, color }: { value: number; size?: number; stroke?: number; track: string; color: string }) {
  const r = (size - stroke) / 2;
  return (
    <span className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }} role="img" aria-label={`${fmtPct(value)}`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" pathLength={100} strokeDasharray={`${Math.min(value, 100)} 100`} />
      </svg>
      <span className="absolute text-[13px] font-bold tabular-nums">{Math.round(value)}%</span>
    </span>
  );
}

function KpiCard({ label, value, ring, detail, icon, className, dividerClass = "border-white/25", to, ringColor, ringTrack, extra }: {
  label: string; value: ReactNode; ring?: number; detail: string; icon: IconName; className: string; dividerClass?: string; to: string; ringColor?: string; ringTrack?: string; extra?: ReactNode;
}) {
  return (
    <Link to={to} className={`lift flex min-h-[116px] flex-col justify-between rounded-lg p-4 focus-visible:outline-white ${className}`}>
      <span className="flex items-center justify-between gap-3">
        <span className="flex min-w-0 items-center gap-3">
          <span className="hidden h-11 w-11 shrink-0 place-items-center rounded-full bg-white/20 @3xl:grid"><Icon name={icon} size={24} /></span>
          <span className="min-w-0">
            <span className="block text-[14px] font-semibold leading-5">{label}</span>
            <span className="block font-head text-[30px] font-bold leading-9 tabular-nums">{value}</span>
          </span>
        </span>
        <span className="hidden @xl:block">{ring !== undefined ? <Ring value={ring} track={ringTrack ?? "rgba(255,255,255,.3)"} color={ringColor ?? "#fff"} /> : extra}</span>
      </span>
      <span className={`mt-2 block border-t pt-2 text-[13px] font-medium leading-[18px] tabular-nums ${dividerClass}`}>{detail}</span>
    </Link>
  );
}

function Panel({ title, icon, right, className = "", children }: { title: ReactNode; icon: IconName; right?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={`panel flex min-h-0 flex-col rounded-lg p-4 ${className}`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h2 className="flex items-center gap-2"><Icon name={icon} size={18} className="text-primary" />{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

const SeeAll = ({ to }: { to: string }) => (
  <Link to={to} className="tap text-[13.5px] font-semibold text-primary">Lihat Semua <span aria-hidden="true">→</span></Link>
);

const VERIF: Record<VerificationStatus, { label: string; icon: IconName; tone: Tone }> = {
  APPROVED: { label: "Disetujui", icon: "check", tone: "success" },
  PENDING: { label: "Menunggu Audit", icon: "schedule", tone: "warning" },
  REJECTED: { label: "Ditolak", icon: "error", tone: "danger" },
};
const PRIORITY: Record<IncidentTicketDoc["priority"], { label: string; icon: IconName; tone: Tone }> = {
  SOS: { label: "Darurat (SOS)", icon: "siren", tone: "danger" },
  HIGH: { label: "Penting", icon: "error", tone: "warning" },
  LOW: { label: "Biasa", icon: "info", tone: "neutral" },
};
const UNITS: { key: Division; label: string; icon: IconName; bar: string }[] = [
  { key: "CLEANING", label: "Cleaning Service", icon: "sparkle", bar: "bg-primary" },
  { key: "SECURITY", label: "Security (Patrol)", icon: "shield", bar: "bg-shell" },
];
/** Dashboard Operasional. Semua angka dihitung dari data sebenarnya. */
export default function BerandaTera({ date, onDateChange, onRefresh, updatedAt, loading, officers, points, reports, attendance, incidents, pendingCount, newOfficers = 0, alerts }: {
  date: string;
  onDateChange: (d: string) => void;
  onRefresh: () => void;
  updatedAt: Date;
  loading: boolean;
  officers: WithId<UserProfileDoc>[];
  points: Point[];
  reports: Report[];
  attendance: WithId<AttendanceLogDoc>[];
  incidents: WithId<IncidentTicketDoc>[];
  pendingCount: number;
  newOfficers?: number;
  alerts: ReactNode;
}) {
  const office = useOfficeConfig();
  const go = useNavigate();
  const { can } = useAuth();
  const [slot, setSlot] = useState<"done" | "proc" | "none" | null>(null);
  const photoOf = new Map(officers.map((o) => [o.id, o.photoRef]));
  const maxDate = toDateKey();

  // Kehadiran
  const here = officers.filter((o) => attendance.some((a) => a.userId === o.id)).length;
  const absent = Math.max(officers.length - here, 0);

  // Status tiap titik tugas hari itu: selesai = ada laporan disetujui, proses = menunggu audit, belum = tidak ada / ditolak.
  const state = points.map((p) => {
    const mine = reports.filter((r) => r.checkpointId === p.id);
    const s = mine.some((r) => r.verificationStatus === "APPROVED") ? "done" : mine.some((r) => r.verificationStatus === "PENDING") ? "proc" : "none";
    return { p, s };
  });
  const total = points.length;
  const done = state.filter((x) => x.s === "done").length;
  const proc = state.filter((x) => x.s === "proc").length;
  const none = total - done - proc;
  const sent = done + proc;

  const unitDone = (d: Division) => {
    const mine = state.filter((x) => x.p.division === d);
    return mine.length ? pct(mine.filter((x) => x.s !== "none").length, mine.length) : null;
  };
  const decided = reports.filter((r) => r.verificationStatus !== "PENDING");
  const results: { label: string; value: number | null; icon: IconName }[] = [
    { label: "Kehadiran", value: officers.length ? pct(here, officers.length) : null, icon: "people" },
    { label: "Kebersihan Area", value: unitDone("CLEANING"), icon: "sparkle" },
    { label: "Keamanan & Patroli", value: unitDone("SECURITY"), icon: "shield" },
    { label: "Laporan Disetujui", value: decided.length ? pct(decided.filter((r) => r.verificationStatus === "APPROVED").length, decided.length) : null, icon: "clipboard" },
  ];

  const tap = (k: "done" | "proc" | "none") => () => setSlot(slot === k ? null : k);
  const slotPoints = slot ? state.filter((x) => x.s === slot) : [];

  // Peta
  const inside = attendance.filter((a) => a.insideGeofence && !a.mockDetected).length;
  const outside = attendance.length - inside;

  const feed = [...reports].sort((a, b) => millis(b.createdAt) - millis(a.createdAt)).slice(0, 5);
  const photoReports = [...reports]
    .sort((a, b) => millis(b.createdAt) - millis(a.createdAt))
    .filter((r) => r.afterPhotoRef || r.beforePhotoRef)
    .slice(0, 4);
  const [slideIdx, setSlideIdx] = useState(0);
  const safeSlide = photoReports.length > 0 ? slideIdx % photoReports.length : 0;
  const evidence = photoReports[safeSlide] ?? null;
  const urgent = [...incidents]
    .sort((a, b) => Number(b.priority === "SOS") - Number(a.priority === "SOS") || millis(b.createdAt) - millis(a.createdAt))
    .slice(0, 5);
  const day = formatDateKey(date, { month: "long" });
  const sos = incidents.filter((i) => i.priority === "SOS").length;

  return (
    <div className="space-y-4 @2xl:space-y-5">
      {/* Bar judul */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1>Dashboard Operasional</h1>
        </div>
        <div className="no-print flex flex-wrap items-center gap-2">
          <label className="flex min-h-[48px] cursor-pointer items-center gap-2 rounded-lg border border-outline bg-surface px-3 hover:bg-surface-2">
            <Icon name="calendar" size={20} className="text-primary" />
            <span className="leading-tight">
              <span className="block text-[13px] text-muted">Periode</span>
              <input
                type="date"
                aria-label="Periode tanggal"
                value={date}
                max={maxDate}
                onChange={(e) => e.target.value && onDateChange(e.target.value)}
                className="bg-transparent text-[14px] font-semibold tabular-nums text-ink focus:outline-none"
              />
            </span>
          </label>
          <button type="button" onClick={onRefresh} className="flex min-h-[48px] cursor-pointer items-center gap-2 rounded-lg border border-outline bg-surface px-3 text-left hover:bg-surface-2">
            <Icon name="redo" size={20} className="text-primary" />
            <span className="leading-tight">
              <span className="block text-[13px] text-muted">Perbarui</span>
              <span className="block text-[14px] font-semibold tabular-nums">{wibTime(updatedAt, true)} WIB</span>
            </span>
          </button>
        </div>
      </div>

      {alerts}

      {newOfficers > 0 && (
        <Link to="/petugas" className="flex min-h-[48px] flex-wrap items-center justify-between gap-x-4 rounded-lg bg-primary-container px-4 py-2.5 text-primary-onContainer transition-colors hover:bg-surface-high">
          <span className="flex items-center gap-2 font-medium"><Icon name="people" size={18} />{newOfficers} petugas baru menunggu persetujuan</span>
          <span className="font-semibold text-primary">Periksa →</span>
        </Link>
      )}

      {/* Baris 1: 4 KPI Gradien */}
      <div className="grid grid-cols-2 gap-3 @5xl:grid-cols-4 @5xl:gap-4">
        <KpiCard
          label="Kehadiran Petugas" value={`${here} / ${officers.length}`} ring={pct(here, officers.length)} icon="people" to={can("people") ? "/petugas" : "/jadwal"}
          className="bg-gradient-to-br from-[#1D63B8] to-[#124280] text-white shadow-sm" detail={`Hadir: ${here} | Tidak Hadir: ${absent}`}
          ringColor="#4ADE80"
        />
        <KpiCard
          label="Tugas Dikirim" value={`${sent} / ${total}`} ring={pct(sent, total)} icon="clipboard" to={`/monitoring-tugas?tanggal=${date}`}
          className="bg-gradient-to-br from-[#1F8460] to-[#17694C] text-white shadow-sm" detail={`Selesai: ${done} | Proses: ${proc}`}
          ringColor="#E2FCEB"
        />
        <KpiCard
          label="Audit Tertunda" value={pendingCount} icon="search" to={can("reports") ? "/laporan-tugas" : "/monitoring-tugas"}
          className="bg-gradient-to-br from-[#B36A10] to-[#945307] text-white shadow-sm" dividerClass="border-white/30" detail={pendingCount ? "Ketuk untuk memeriksa" : "Semua sudah diperiksa"}
          extra={<Icon name="photo" size={40} className="opacity-80" />}
        />
        <KpiCard
          label="Insiden Aktif" value={incidents.length} icon="error" to={can("incidents") ? "/kejadian" : "/beranda"}
          className="bg-gradient-to-br from-[#E03131] to-[#B01C1C] text-white shadow-sm" detail={sos > 0 ? `${sos} Darurat (SOS) | Perlu Tindak Lanjut` : (incidents.length ? "Perlu ditangani" : "Tidak ada insiden")}
          extra={<Icon name="siren" size={40} className="opacity-85" />}
        />
      </div>

      {/* Baris 2 */}
      <div className="grid gap-4 @3xl:grid-cols-2 @6xl:grid-cols-3">
        <Panel title="Distribusi Tugas Hari Ini" icon="chart">
          <Donut unit="Titik" slices={[
            { label: "Selesai", n: done, color: "#1F8460", onClick: tap("done") },
            { label: "Proses", n: proc, color: "#F5BD4D", onClick: tap("proc") },
            { label: "Belum", n: none, color: "#D63B3B", onClick: tap("none") },
          ]} />
          {slot && (
            <div className="mt-3 border-t border-outline-variant pt-2">
              <p className="mb-1 text-sm font-semibold">{{ done: "Sudah selesai", proc: "Menunggu diperiksa", none: "Belum dikerjakan" }[slot]}</p>
              {slotPoints.length === 0 ? <p className="py-2 text-sm text-muted">Tidak ada titik.</p> : (
                <ul className="max-h-44 divide-y divide-outline-variant overflow-y-auto text-sm">
                  {slotPoints.map(({ p }) => <li key={p.id} className="flex min-h-[40px] items-center justify-between gap-3"><span>{p.title}</span><span className="text-muted">{divisionLabel(p.division)}</span></li>)}
                </ul>
              )}
            </div>
          )}
        </Panel>

        <Panel title={<>Kinerja per Unit <span className="text-[13px] font-normal italic text-muted">(Tingkat Penyelesaian)</span></>} icon="check">
          <div className="flex flex-1 flex-col justify-center gap-6">
            {UNITS.map((u) => {
              const mine = state.filter((x) => x.p.division === u.key);
              const ok = mine.filter((x) => x.s !== "none").length;
              const v = Math.round(pct(ok, mine.length));
              return (
                <div key={u.key}>
                  <div className="mb-2 flex items-center justify-between gap-2 text-[14px]">
                    <span className="flex items-center gap-2 font-semibold"><Icon name={u.icon} size={18} className="text-primary" />{u.label}</span>
                    <span className="font-semibold tabular-nums">{v}% <span className="font-normal text-muted">({ok}/{mine.length})</span></span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-surface-high" role="progressbar" aria-label={u.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={v}>
                    <div className={`bar-in h-full rounded-full ${u.bar}`} style={{ width: `${v}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>

        <Panel title="Peta Lokasi Petugas" icon="pin" right={<span className="status status-success"><span className="h-2 w-2 rounded-full bg-success" aria-hidden="true" />Realtime</span>} className="@3xl:col-span-2 @6xl:col-span-1">
          <div className="grid flex-1 gap-3 @xl:grid-cols-[minmax(0,1fr)_auto]">
            <Suspense fallback={<div className="h-72 rounded bg-surface-2" />}><StaffMap logs={attendance} /></Suspense>
            <ul className="flex flex-wrap gap-x-5 gap-y-2 text-[13.5px] tabular-nums @xl:w-[150px] @xl:flex-col @xl:justify-center">
              <li className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-success" aria-hidden="true" />Dalam Area ({inside})</li>
              <li className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-danger" aria-hidden="true" />Di Luar Area ({outside})</li>
              <li className="flex items-center gap-2"><span className="h-3 w-3 rounded-full border-2 border-dashed border-shell" aria-hidden="true" />Geofence Radius {office.geofenceRadiusMeters} m</li>
            </ul>
          </div>
        </Panel>
      </div>

      {/* Baris 3 */}
      <div className="grid items-start gap-4 @5xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel title={<>Aktivitas Terbaru <span className="text-[13px] font-normal text-muted">(Real Time)</span></>} icon="schedule" right={can("reports") && <SeeAll to="/laporan-tugas" />}>
          {loading ? <Empty>Memuat...</Empty> : feed.length === 0 ? <Empty>Belum ada aktivitas pada tanggal ini.</Empty> : (
            <div className="overflow-x-auto">
              <table className="table-flat !text-[13.5px]">
                <caption className="sr-only">Aktivitas terbaru petugas</caption>
                <thead>
                  <tr><th scope="col">No</th><th scope="col">Waktu</th><th scope="col">Petugas</th><th scope="col">Unit</th><th scope="col">Kegiatan</th><th scope="col">Lokasi (QR)</th><th scope="col">Status</th></tr>
                </thead>
                <tbody>
                  {feed.map((r, n) => {
                    const v = VERIF[r.verificationStatus];
                    return (
                      <tr key={r.id} className={can("reports") ? "row-link" : ""} tabIndex={can("reports") ? 0 : undefined} onClick={() => can("reports") && go(`/laporan-tugas?id=${r.id}`)} onKeyDown={(e) => e.key === "Enter" && can("reports") && go(`/laporan-tugas?id=${r.id}`)}>
                        <td className="tabular-nums">{n + 1}</td>
                        <td className="tabular-nums">{clock(r.timeLabel)}</td>
                        <th scope="row" className="!font-semibold">
                          <span className="flex items-center gap-2 whitespace-nowrap">
                            <Avatar name={r.userName} photo={photoOf.get(r.userId)} size={30} />
                            {r.userName}
                          </span>
                        </th>
                        <td><span className="inline-flex items-center gap-1.5 whitespace-nowrap"><Icon name={r.division === "SECURITY" ? "shield" : "sparkle"} size={15} className="text-primary" />{divisionLabel(r.division)}</span></td>
                        <td className="max-w-[200px] truncate" title={r.summary}>{r.summary || "–"}</td>
                        <td className="whitespace-nowrap">{r.locationName}{r.qrCode ? ` (${r.qrCode})` : ""}</td>
                        <td><StatusChip {...v} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <Panel title={<>Foto Bukti Kegiatan <span className="text-[13px] font-normal text-muted">(Terbaru)</span></>} icon="photo" right={can("reports") && <SeeAll to="/laporan-tugas" />}>
          {evidence ? (
            <>
              <div className="relative grid grid-cols-2 gap-3">
                {(["Sebelum", "Sesudah"] as const).map((cap) => {
                  const ref = cap === "Sebelum" ? evidence.beforePhotoRef : evidence.afterPhotoRef;
                  return (
                    <figure key={cap} className="relative overflow-hidden rounded-lg border border-outline-variant bg-surface-2">
                      <span className={`absolute left-2 top-2 z-10 rounded px-2 py-0.5 text-[13px] font-semibold text-white shadow-sm ${cap === "Sesudah" ? "bg-success" : "bg-shell"}`}>{cap}</span>
                      {ref ? <Photo path={ref} alt={`Foto ${cap.toLowerCase()} ${evidence.locationName}`} className="h-40" /> : (
                        <div className="grid h-40 place-items-center px-3 text-center text-[13px] text-muted">{cap === "Sebelum" && evidence.proofMode === "AFTER_ONLY" ? "Tidak diwajibkan" : "Tidak ada foto"}</div>
                      )}
                      <figcaption className="absolute inset-x-0 bottom-0 bg-ink/75 px-2 py-1 text-[13px] font-medium tabular-nums text-white">
                        {formatDateKey(evidence.dateKey, { weekday: undefined, year: "numeric" })}, {clock(evidence.timeLabel)} WIB
                      </figcaption>
                    </figure>
                  );
                })}
                <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 z-10 grid h-7 w-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[#1D63B8] text-sm font-bold text-white shadow">
                  →
                </span>
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-2">
                <p className="truncate text-[13px] text-muted tabular-nums">{evidence.locationName} · {evidence.userName}</p>
                <div className="flex items-center gap-1.5" role="tablist" aria-label="Pilih foto bukti">
                  {photoReports.map((pr, i) => (
                    <button
                      key={pr.id}
                      type="button"
                      aria-label={`Slide ${i + 1}`}
                      onClick={() => setSlideIdx(i)}
                      className="grid h-9 min-w-[28px] cursor-pointer place-items-center"
                    ><span className={`h-2.5 rounded-full transition-all ${i === safeSlide ? "w-6 bg-[#1D63B8]" : "w-2.5 bg-outline"}`} /></button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <Empty>Belum ada foto bukti pada tanggal ini.</Empty>
          )}
        </Panel>
      </div>

      {/* Baris 4 */}
      <div className="grid items-start gap-4 @5xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel title={<>Capaian Harian <span className="text-[13px] font-normal italic text-muted">({day})</span></>} icon="chart" right={can("recap") && <SeeAll to="/rekap" />}>
          <div className="grid grid-cols-2 gap-3 @3xl:grid-cols-4">
            {results.map((k) => (
              <div key={k.label} className="rounded-lg border border-outline-variant bg-surface-2 p-3">
                <div className="flex items-start gap-2 text-[13px] font-semibold leading-4 text-shell">
                  <Icon name={k.icon} size={18} className="mt-px text-primary" />{k.label}
                </div>
                <div className="mt-2 flex flex-wrap items-baseline gap-x-2 tabular-nums">
                  <span className="font-head text-[26px] font-bold leading-8">{k.value == null ? "–" : fmtPct(k.value)}</span>
                </div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Daftar Insiden Aktif" icon="siren" right={can("incidents") && <SeeAll to="/kejadian" />}>
          {loading ? <Empty>Memuat...</Empty> : urgent.length === 0 ? (
            <p className="status status-success !flex px-1 py-4"><Icon name="check" size={18} />Tidak ada insiden aktif</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-flat !text-[13.5px]">
                <caption className="sr-only">Daftar insiden aktif</caption>
                <thead><tr><th scope="col">No</th><th scope="col">Waktu</th><th scope="col">Jenis Insiden</th><th scope="col">Lokasi</th><th scope="col">Status</th></tr></thead>
                <tbody>
                  {urgent.map((i, n) => (
                    <tr key={i.id} className={can("incidents") ? "row-link" : ""} tabIndex={can("incidents") ? 0 : undefined} onClick={() => can("incidents") && go("/kejadian")} onKeyDown={(e) => e.key === "Enter" && can("incidents") && go("/kejadian")}>
                      <td className="tabular-nums">{n + 1}</td>
                      <td className="tabular-nums">{i.createdAt?.toDate ? wibTime(i.createdAt.toDate()) : "–"}</td>
                      <th scope="row" className="!font-semibold">{i.title}</th>
                      <td>{i.location}</td>
                      <td><StatusChip {...PRIORITY[i.priority]} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
