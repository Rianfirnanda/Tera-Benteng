import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { collection, query, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useDemoMode } from "../lib/demoMode";
import { useCollection } from "../lib/hooks/useCollection";
import { getDemoData } from "../data/dummyData";
import {
  COLLECTIONS,
  type AttendanceLogDoc,
  type CheckpointDoc,
  type ExecutionLogDoc,
  type IncidentTicketDoc,
  type ShiftScheduleDoc,
  type UserProfileDoc,
} from "../lib/types";
import { lateShifts, toDateKey } from "../utils/date";
import BerandaTera from "../components/BerandaTera";
import Icon from "../components/Icon";
import { Notice } from "../components/ui";

export default function BerandaPage() {
  const { role } = useAuth();
  const [demoMode] = useDemoMode();
  // Periode (default hari ini) dan penanda "Perbarui"; data tetap realtime dari Firestore.
  const [today, setToday] = useState(toDateKey);
  const [nonce, setNonce] = useState(0);
  const [updatedAt, setUpdatedAt] = useState(() => new Date());
  const demo = useMemo(() => (demoMode ? getDemoData(today) : null), [demoMode, today]);

  const users = useCollection<UserProfileDoc>(() => collection(db, COLLECTIONS.users), []);
  const checkpoints = useCollection<CheckpointDoc>(() => collection(db, COLLECTIONS.checkpoints), []);
  const attendance = useCollection<AttendanceLogDoc>(
    () => query(collection(db, COLLECTIONS.attendanceLogs), where("dateKey", "==", today)),
    [today, nonce],
  );
  const reports = useCollection<ExecutionLogDoc>(
    () => query(collection(db, COLLECTIONS.executionLogs), where("dateKey", "==", today)),
    [today, nonce],
  );
  const pending = useCollection<ExecutionLogDoc>(
    () => query(collection(db, COLLECTIONS.executionLogs), where("verificationStatus", "==", "PENDING")),
    [],
  );
  const shifts = useCollection<ShiftScheduleDoc>(
    () => query(collection(db, COLLECTIONS.shiftSchedules), where("dateLabel", "==", toDateKey())),
    [nonce],
  );
  const incidents = useCollection<IncidentTicketDoc>(
    () => query(collection(db, COLLECTIONS.incidentTickets), where("resolved", "==", false)),
    [],
  );

  const officers = (demo ? demo.users : users.data)
    .filter((u) => u.role === "OFFICER" && u.status === "ACTIVE")
    .sort((a, b) => a.divisi.localeCompare(b.divisi) || a.nama.localeCompare(b.nama));
  const waiting = demo ? [] : users.data.filter((u) => u.status === "PENDING");
  const activeIncidents = demo ? demo.incidents.filter((i) => !i.resolved) : incidents.data;
  const activeReports = demo ? demo.executions : reports.data;
  const activeAttendance = demo ? demo.attendance : attendance.data;
  const activePoints = demo ? demo.checkpoints : checkpoints.data;
  const activePendingCount = demo
    ? demo.executions.filter((e) => e.verificationStatus === "PENDING").length
    : pending.data.length;
  const sos = activeIncidents.filter((i) => i.priority === "SOS");
  const all = [users, checkpoints, attendance, reports, pending, incidents];
  const loading = demo ? false : all.some((c) => c.loading);

  useEffect(() => {
    if (!loading) setUpdatedAt(new Date());
  }, [loading, attendance.data, reports.data, pending.data, incidents.data]);

  const isToday = today === toDateKey();
  const late = demo || !isToday || attendance.loading ? [] : lateShifts(shifts.data, new Set(attendance.data.map((a) => a.userId)))
    .map((s) => users.data.find((u) => u.id === s.userId && u.status === "ACTIVE")?.nama).filter((n): n is string => Boolean(n));
  const newOfficers = role === "MANAGER" ? waiting.length : 0;
  const failed = all.some((c) => c.error) && <Notice tone="warning">Sebagian data gagal dimuat. Muat ulang halaman.</Notice>;
  const alarms = sos.map((i) => (
    <Link
      key={i.id}
      to="/kejadian"
      className="flex items-center gap-3 rounded-md bg-danger px-5 py-4 text-base font-semibold text-white transition-colors duration-150 hover:bg-danger-text"
    >
      <Icon name="siren" size={20} className="shrink-0" />
      <span>
        Darurat: {i.title} di {i.location}, dilaporkan {i.pelaporNama}
      </span>
    </Link>
  ));

  return (
    <BerandaTera
      date={today}
      onDateChange={setToday}
      onRefresh={() => {
        setNonce((n) => n + 1);
        setUpdatedAt(new Date());
      }}
      updatedAt={updatedAt}
      loading={loading}
      officers={officers}
      points={activePoints}
      reports={activeReports}
      attendance={activeAttendance}
      incidents={activeIncidents}
      pendingCount={activePendingCount}
      newOfficers={newOfficers}
      alerts={
        <>
          {failed}
          {alarms}
          {late.length > 0 && <Notice tone="warning">Terlambat check-in: {late.join(", ")}</Notice>}
        </>
      }
    />
  );
}
