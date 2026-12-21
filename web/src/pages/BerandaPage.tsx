import { useMemo, useState } from "react";
import { collection, limit, orderBy, query, where } from "firebase/firestore";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { db } from "../lib/firebase";
import { useCollection } from "../lib/hooks/useCollection";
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
import { OFFICE_CONFIG, formatCoordinates } from "../utils/office";
import StatCard from "../components/StatCard";
import GeofenceMap from "../components/GeofenceMap";
import Icon from "../components/Icon";
import { DivisionChip, SectionHeader, StatusChip, VerificationChip } from "../components/ui";

const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 100) : 0);

function SelfieModal({
  log,
  onClose,
}: {
  log: WithId<AttendanceLogDoc>;
  onClose: () => void;
}) {
  const { url, loading, error, isLocalDevicePath } = useStorageUrl(log.selfieRef);
  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-ink/50 p-4" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-lg border border-outline bg-surface p-5"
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
          <span className="font-mono">{formatCoordinates(log.latitude, log.longitude)}</span>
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
  const [selfieLog, setSelfieLog] = useState<WithId<AttendanceLogDoc> | null>(null);

  const week = useCollection<AttendanceLogDoc>(
    () => query(collection(db, COLLECTIONS.attendanceLogs), where("dateKey", ">=", weekStart)),
    [weekStart],
  );
  const execToday = useCollection<ExecutionLogDoc>(
    () => query(collection(db, COLLECTIONS.executionLogs), where("dateKey", "==", today)),
    [today],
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
    () => query(collection(db, COLLECTIONS.attendanceLogs), orderBy("createdAt", "desc"), limit(20)),
    [],
  );
  const feedExec = useCollection<ExecutionLogDoc>(
    () => query(collection(db, COLLECTIONS.executionLogs), orderBy("createdAt", "desc"), limit(20)),
    [],
  );

  const attToday = useMemo(() => week.data.filter((l) => l.dateKey === today), [week.data, today]);
  const present = new Set(attToday.map((l) => l.userId)).size;
  const alerts = attToday.filter((l) => l.mockDetected || !l.insideGeofence);

  const checklistDone = execToday.data.reduce((s, l) => s + l.checklistDone, 0);
  const checklistTotal = execToday.data.reduce((s, l) => s + l.checklistTotal, 0);
  const attPct = pct(present, officers.data.length);
  const taskPct = pct(checklistDone, checklistTotal);
  const sosCount = openIncidents.data.filter((t) => t.priority === "SOS").length;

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
      title: string;
      sub: string;
      division: "CLEANING" | "SECURITY";
      chip: React.ReactNode;
      attendanceLog?: WithId<AttendanceLogDoc>;
    };
    const items: Item[] = [
      ...feedAtt.data.map((l) => {
        const bad = l.mockDetected || !l.insideGeofence;
        return {
          id: `a-${l.id}`,
          at: l.createdAt?.toMillis?.() ?? 0,
          title: l.userName,
          sub: `Check-in ${l.checkInTimeLabel} · ${l.gpsDistanceMeters} m`,
          division: l.division,
          attendanceLog: l,
          chip: bad ? (
            <StatusChip label={l.mockDetected ? "Mock location" : "Luar geofence"} icon="error" tone="danger" />
          ) : (
            <StatusChip label="Check-in berhasil" icon="check" tone="success" />
          ),
        };
      }),
      ...feedExec.data.map((l) => ({
        id: `e-${l.id}`,
        at: l.createdAt?.toMillis?.() ?? 0,
        title: l.userName,
        sub: `${l.locationName} · ${l.checklistDone}/${l.checklistTotal} checklist`,
        division: l.division,
        chip: <VerificationChip status={l.verificationStatus} />,
      })),
    ];
    return items.sort((a, b) => b.at - a.at).slice(0, 20);
  }, [feedAtt.data, feedExec.data]);

  const errors = [week, execToday, officers, openIncidents, feedAtt, feedExec]
    .map((r) => r.error)
    .filter(Boolean);

  return (
    <div className="space-y-6">
      <div>
        <h1>Beranda Operasional</h1>
        <p className="text-sm text-muted">Ringkasan aktivitas petugas hari ini · {today}</p>
      </div>

      {errors.length > 0 && (
        <div className="flex gap-2 rounded-md bg-warning-container p-3 text-sm text-warning-text">
          <Icon name="info" size={18} />
          <div>
            Sebagian data tidak dapat dimuat (kemungkinan Firestore Rules belum mengizinkan role ini).
            <div className="mt-1 text-xs opacity-80">{errors[0]}</div>
          </div>
        </div>
      )}

      {sosCount > 0 && (
        <div className="flex animate-sos items-center gap-3 rounded-md bg-sos p-4 text-white" role="alert">
          <Icon name="siren" size={24} />
          <div className="font-semibold">{sosCount} tiket SOS belum ditangani</div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Kehadiran hari ini"
          icon="people"
          value={`${attPct}%`}
          progress={attPct}
          hint={`${present} dari ${officers.data.length} petugas aktif`}
        />
        <StatCard
          label="Tugas terselesaikan"
          icon="check"
          value={`${taskPct}%`}
          progress={taskPct}
          hint={`${checklistDone}/${checklistTotal} item checklist`}
        />
        <StatCard
          label="Tiket insiden terbuka"
          icon="siren"
          value={openIncidents.data.length}
          tone={sosCount ? "danger" : "default"}
          hint={`${sosCount} SOS`}
        />
        <StatCard
          label="Alert kehadiran"
          icon="error"
          value={alerts.length}
          tone={alerts.length ? "danger" : "success"}
          hint="Mock location / di luar geofence"
        />
      </div>
      <div className="grid items-stretch gap-4 lg:grid-cols-2">
        <section className="card flex flex-col">
          <SectionHeader
            title="Peta check-in hari ini"
            right={
              <span className="text-xs text-muted tabular-nums">
                {attToday.length} check-in · radius ≤ {OFFICE_CONFIG.geofenceRadiusMeters} m
              </span>
            }
          />
          <div className="flex-1">
            <GeofenceMap logs={attToday} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <StatusChip label="Dalam area kantor" icon="check" tone="success" />
            <StatusChip label="Luar area / mock" icon="error" tone="danger" />
            <StatusChip label="Titik kantor BPS" icon="info" tone="primary" />
          </div>
        </section>
        <section className="card flex flex-col">
          <SectionHeader
            title="Kehadiran 7 hari"
            right={
              <div className="flex flex-wrap items-center gap-1.5">
                <DivisionChip division="CLEANING" />
                <DivisionChip division="SECURITY" />
              </div>
            }
          />
          <div className="h-72 w-full min-w-0 flex-1 sm:h-80">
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
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <span>Jumlah petugas unik yang check-in per hari</span>
            <span className="tabular-nums">{weekStart} s/d {today}</span>
          </div>
        </section>
      </div>

      <section className="card">
        <SectionHeader title="Aktivitas terbaru" />
        {feed.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted">Belum ada aktivitas.</p>
        ) : (
          <ul className="divide-y divide-outline-variant">
            {feed.map((f) => (
              <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div className="min-w-0">
                  <div className="truncate font-medium">{f.title}</div>
                  <div className="truncate text-xs text-muted">{f.sub}</div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {f.attendanceLog?.selfieRef && (
                    <button
                      type="button"
                      onClick={() => setSelfieLog(f.attendanceLog!)}
                      className="btn-secondary btn-sm !min-h-[28px] !px-2.5"
                    >
                      <Icon name="eye" size={13} />
                      Swafoto
                    </button>
                  )}
                  <DivisionChip division={f.division} />
                  {f.chip}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {selfieLog && <SelfieModal log={selfieLog} onClose={() => setSelfieLog(null)} />}
    </div>
  );
}
