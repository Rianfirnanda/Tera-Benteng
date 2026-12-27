import { lazy, Suspense, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { collection, query, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useCollection } from "../lib/hooks/useCollection";
import {
  COLLECTIONS,
  type AttendanceLogDoc,
  type Division,
  type IncidentTicketDoc,
  type UserProfileDoc,
  type WithId,
} from "../lib/types";
import { addDaysKey, clock, formatDateKey, millis } from "../utils/date";
import Icon, { type IconName } from "./Icon";
import type { Point, Report } from "./PointsTable";
import { Empty, StatusChip, VerificationChip, divisionLabel } from "./ui";

const StaffMap = lazy(() => import("./StaffMap"));

const pct = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 100) : 0);
const UNITS: Division[] = ["CLEANING", "SECURITY"];
const UNIT_BAR: Record<Division, string> = { CLEANING: "bg-primary", SECURITY: "bg-secondary" };

const UnitChip = ({ division }: { division: Division }) => (
  <span className={`status ${division === "SECURITY" ? "status-secondary" : "status-primary"}`}>
    <Icon name={division === "SECURITY" ? "shield" : "sparkle"} size={14} />{divisionLabel(division)}
  </span>
);

function Kpi({ label, value, badge, sub, icon, color, to }: {
  label: string; value: ReactNode; badge?: string; sub: string; icon: IconName; color: string; to: string;
}) {
  return (
    <Link to={to} className={`flex flex-col rounded-md p-3.5 text-white transition-opacity @md:p-4 duration-150 hover:opacity-90 ${color}`}>
      <span className="flex items-start justify-between gap-2 text-sm font-medium">
        {label}
        <span className="-mb-2 hidden h-9 w-9 shrink-0 place-items-center rounded-full bg-white/15 @md:grid"><Icon name={icon} size={20} /></span>
      </span>
      <span className="mt-1 flex flex-wrap items-center justify-between gap-x-2 text-[28px] font-bold leading-8 tracking-[-0.01em]">
        {value}
        {badge && <span className="rounded-full bg-black/15 px-2 text-[13px] leading-5 tracking-normal">{badge}</span>}
      </span>
      <span className="mt-auto pt-3"><span className="block border-t border-white/25 pt-2 text-[13px] leading-[18px]">{sub}</span></span>
    </Link>
  );
}

function Section({ title, right, className = "", children }: { title: string; right?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={`panel flex flex-col p-4 ${className}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
        <h2>{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

/** Hasil pemeriksaan laporan hari ini. */
function Donut({ reports }: { reports: Report[] }) {
  const slices = [
    { label: "Diterima", status: "APPROVED", dot: "bg-success", line: "text-success" },
    { label: "Perlu dicek", status: "PENDING", dot: "bg-warning", line: "text-warning" },
    { label: "Diminta ulang", status: "REJECTED", dot: "bg-danger", line: "text-danger" },
  ].map((s) => ({ ...s, count: reports.filter((r) => r.verificationStatus === s.status).length }));
  const total = reports.length;
  const parts = slices.filter((s) => s.count > 0);
  let start = 0;
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-5">
      <div className="relative h-40 w-40">
        <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90" aria-hidden="true">
          <circle cx="80" cy="80" r="57" fill="none" strokeWidth="22" className="text-surface-2" stroke="currentColor" />
          {parts.map((s) => {
            const size = (s.count / total) * 100;
            const offset = -start;
            start += size;
            return (
              <circle
                key={s.status} cx="80" cy="80" r="57" fill="none" strokeWidth="22" stroke="currentColor" pathLength={100} className={s.line}
                strokeDasharray={parts.length > 1 ? `${Math.max(size - 0.8, 0.4)} 100` : undefined} strokeDashoffset={offset}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold leading-none">{total}</span>
          <span className="mt-1 text-[13px] text-muted">laporan</span>
        </div>
      </div>
      <ul className="w-full space-y-2">
        {slices.map((s) => (
          <li key={s.status} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-muted"><span className={`h-2.5 w-2.5 rounded-full ${s.dot}`} />{s.label}</span>
            <span className="font-semibold">{s.count} ({pct(s.count, total)}%)</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Jumlah petugas hadir per hari, ditumpuk per unit. */
function Trend({ logs, today }: { logs: WithId<AttendanceLogDoc>[]; today: string }) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const key = addDaysKey(today, i - 6);
    const count = (d: Division) => new Set(logs.filter((l) => l.dateKey === key && l.division === d).map((l) => l.userId)).size;
    return { key, CLEANING: count("CLEANING"), SECURITY: count("SECURITY") };
  });
  const max = Math.max(4, ...days.map((d) => d.CLEANING + d.SECURITY));
  return (
    <ol className="grid grid-cols-7 gap-1 @lg:gap-3">
      {days.map((d) => {
        const total = d.CLEANING + d.SECURITY;
        return (
          <li key={d.key} className="flex flex-col items-center" aria-label={`${formatDateKey(d.key, { weekday: "long" })}: ${d.CLEANING} Cleaning, ${d.SECURITY} Security`}>
            <div className="flex h-44 w-full flex-col items-center justify-end gap-px border-b border-outline-strong" aria-hidden="true">
              <span className={`pb-1 text-sm ${total ? "font-semibold" : "text-muted"}`}>{total}</span>
              {(["SECURITY", "CLEANING"] as const).map((u) => d[u] > 0 && (
                <div key={u} className={`w-full max-w-[56px] first-of-type:rounded-t-sm ${UNIT_BAR[u]}`} style={{ height: `${(d[u] / max) * 82}%` }} />
              ))}
            </div>
            <span aria-hidden="true" className={`pt-1.5 text-center text-[13px] leading-4 ${d.key === today ? "font-bold text-primary" : "text-muted"}`}>
              <span className="block">{formatDateKey(d.key, { day: undefined, month: undefined })}</span>
              {Number(d.key.slice(8))}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

const PRIORITY = {
  SOS: { label: "Darurat", icon: "siren", tone: "danger" },
  HIGH: { label: "Penting", icon: "error", tone: "warning" },
  LOW: { label: "Biasa", icon: "info", tone: "neutral" },
} as const;

/** Beranda tema Klasik: rancangan web awal (kartu angka, grafik, peta, aktivitas). */
export default function BerandaKlasik({ today, loading, officers, points, reports, attendance, incidents, pendingCount, newOfficers, served, alerts }: {
  today: string;
  loading: boolean;
  officers: WithId<UserProfileDoc>[];
  points: Point[];
  reports: Report[];
  attendance: WithId<AttendanceLogDoc>[];
  incidents: WithId<IncidentTicketDoc>[];
  pendingCount: number;
  newOfficers: number;
  served: Set<string>;
  alerts: ReactNode;
}) {
  const from = addDaysKey(today, -6);
  const week = useCollection<AttendanceLogDoc>(
    () => query(collection(db, COLLECTIONS.attendanceLogs), where("dateKey", ">=", from)),
    [from],
  );
  const here = officers.filter((o) => attendance.some((a) => a.userId === o.id)).length;
  const done = points.filter((p) => served.has(p.id)).length;
  const sos = incidents.filter((i) => i.priority === "SOS").length;

  const feed = [
    ...attendance.map((a) => ({
      id: `a-${a.id}`, at: millis(a.createdAt), time: a.checkInTimeLabel, name: a.userName, division: a.division, what: "Absen masuk",
      place: `${a.gpsDistanceMeters} m dari kantor`, to: null as string | null,
      chip: a.mockDetected || !a.insideGeofence
        ? <StatusChip label={a.mockDetected ? "Lokasi palsu" : "Di luar area"} icon="error" tone="danger" />
        : <StatusChip label="Di area kantor" icon="check" tone="success" />,
    })),
    ...reports.map((r) => ({
      id: `r-${r.id}`, at: millis(r.createdAt), time: r.timeLabel, name: r.userName, division: r.division, what: r.locationName,
      place: `${r.checklistDone} dari ${r.checklistTotal} checklist`, to: `/laporan-tugas?id=${r.id}`,
      chip: <VerificationChip status={r.verificationStatus} />,
    })),
  ].sort((a, b) => b.at - a.at).slice(0, 10);
  const urgent = [...incidents]
    .sort((a, b) => Number(b.priority === "SOS") - Number(a.priority === "SOS") || millis(b.createdAt) - millis(a.createdAt))
    .slice(0, 6);
  const all = (to: string) => <Link to={to} className="tap text-primary">Lihat semua</Link>;

  if (loading) return <Empty>Memuat...</Empty>;
  return (
    <div className="space-y-4">
      <div>
        <h1>Dashboard Operasional</h1>
        <p className="text-muted">{formatDateKey(today, { weekday: "long", month: "long", year: "numeric" })}</p>
      </div>
      {alerts}
      {newOfficers > 0 && (
        <Link to="/petugas" className="flex min-h-[48px] flex-wrap items-center justify-between gap-x-4 rounded-md bg-primary-container px-4 py-2.5 text-primary-onContainer hover:bg-surface-highest">
          <span className="flex items-center gap-2"><Icon name="people" />{newOfficers} petugas baru menunggu persetujuan</span>
          <span className="font-semibold text-primary">Periksa</span>
        </Link>
      )}

      <div className="grid grid-cols-2 gap-3 @4xl:grid-cols-4">
        <Kpi label="Kehadiran petugas" value={`${here} / ${officers.length}`} badge={`${pct(here, officers.length)}%`} sub={`${officers.length - here} belum hadir`} icon="people" color="bg-primary" to="/rekap" />
        <Kpi label="Titik dikerjakan" value={`${done} / ${points.length}`} badge={`${pct(done, points.length)}%`} sub={`${reports.length} laporan masuk hari ini`} icon="check" color="bg-success" to="/laporan-tugas" />
        <Kpi label="Laporan perlu dicek" value={pendingCount} sub={pendingCount ? "Menunggu pemeriksaan" : "Semua sudah diperiksa"} icon="photo" color="bg-warning-text" to="/laporan-tugas" />
        <Kpi label="Kejadian aktif" value={incidents.length} badge={sos ? `${sos} darurat` : undefined} sub={incidents.length ? "Perlu ditindaklanjuti" : "Tidak ada kejadian"} icon="siren" color="bg-danger" to="/kejadian" />
      </div>

      <div className="grid gap-4 @2xl:grid-cols-2 @7xl:grid-cols-3">
        <Section title="Hasil laporan hari ini"><Donut reports={reports} /></Section>

        <Section title="Pekerjaan per unit">
          <div className="flex flex-1 flex-col justify-center gap-7">
            {UNITS.map((u) => {
              const mine = points.filter((p) => p.division === u);
              const ok = mine.filter((p) => served.has(p.id)).length;
              return (
                <div key={u}>
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <UnitChip division={u} />
                    <span className="font-semibold">{ok} dari {mine.length} titik ({pct(ok, mine.length)}%)</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-surface-highest" role="progressbar" aria-label={divisionLabel(u)} aria-valuenow={pct(ok, mine.length)}>
                    <div className={`h-full rounded-full ${UNIT_BAR[u]}`} style={{ width: `${pct(ok, mine.length)}%` }} />
                  </div>
                  <p className="mt-2 text-muted">{reports.filter((r) => r.division === u).length} laporan masuk hari ini</p>
                </div>
              );
            })}
          </div>
        </Section>

        <Section title="Peta absen hari ini" right={<span className="text-muted">{attendance.length} absen masuk</span>} className="@2xl:col-span-2 @7xl:col-span-1">
          <Suspense fallback={<div className="h-72 rounded bg-surface-2 @3xl:h-80" />}><StaffMap logs={attendance} /></Suspense>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <StatusChip label="Di area kantor" icon="check" tone="success" />
            <StatusChip label="Di luar area" icon="error" tone="danger" />
          </div>
        </Section>
      </div>

      <Section title="Kehadiran 7 hari terakhir" right={<span className="flex gap-1.5">{UNITS.map((u) => <UnitChip key={u} division={u} />)}</span>}>
        <Trend logs={week.data} today={today} />
      </Section>

      <div className="grid items-start gap-4 @5xl:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
        <section className="panel">
          <div className="flex items-center justify-between gap-3 px-4 py-2.5"><h2>Aktivitas terbaru</h2>{all("/laporan-tugas")}</div>
          {feed.length === 0 ? <Empty>Belum ada aktivitas hari ini.</Empty> : (
            <>
              <table className="table-flat hidden border-t border-outline @2xl:table">
                <thead><tr><th scope="col">Jam</th><th scope="col">Petugas</th><th scope="col">Unit</th><th scope="col">Kegiatan</th><th scope="col">Status</th></tr></thead>
                <tbody>
                  {feed.map((f) => (
                    <tr key={f.id}>
                      <td className="text-muted">{clock(f.time)}</td>
                      <th scope="row" className="!font-semibold">{f.name}</th>
                      <td><UnitChip division={f.division} /></td>
                      <td>
                        {f.to ? <Link to={f.to} className="font-medium underline-offset-2 hover:underline">{f.what}</Link> : <span className="font-medium">{f.what}</span>}
                        <span className="block text-[13px] text-muted">{f.place}</span>
                      </td>
                      <td>{f.chip}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <ul className="divide-y divide-outline border-t border-outline @2xl:hidden">
                {feed.map((f) => {
                  const body = (
                    <>
                      <span className="flex items-start justify-between gap-3"><span className="font-semibold">{f.what}</span>{f.chip}</span>
                      <span className="mt-0.5 block text-muted">{clock(f.time)}, {f.name}, {divisionLabel(f.division)}</span>
                    </>
                  );
                  return <li key={f.id}>{f.to ? <Link to={f.to} className="block px-4 py-3 hover:bg-surface-2">{body}</Link> : <div className="px-4 py-3">{body}</div>}</li>;
                })}
              </ul>
            </>
          )}
        </section>

        <section className="panel">
          <div className="flex items-center justify-between gap-3 px-4 py-2.5"><h2>Kejadian aktif</h2>{all("/kejadian")}</div>
          {urgent.length === 0 ? <Empty>Tidak ada kejadian aktif.</Empty> : (
            <ul className="divide-y divide-outline border-t border-outline">
              {urgent.map((i) => (
                <li key={i.id} className="flex items-start justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <div className="font-semibold">{i.title}</div>
                    <div className="text-muted">{i.location}, {i.pelaporNama}</div>
                  </div>
                  <StatusChip {...PRIORITY[i.priority]} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
