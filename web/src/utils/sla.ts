import type {
  AttendanceLogDoc,
  Division,
  ExecutionLogDoc,
  IncidentTicketDoc,
  UserProfileDoc,
  WithId,
} from "../lib/types";
import { toDateKey } from "./date";

export const KPI_WEIGHTS = {
  attendance: 0.25,
  tasks: 0.35,
  photoQuality: 0.25,
  incidentResponse: 0.15,
} as const;

export interface KpiSummary {
  attendanceScore: number;
  taskScore: number;
  photoScore: number;
  incidentScore: number;
  totalScore: number;
  validAttendanceDays: number;
  expectedAttendanceDays: number;
  checklistDone: number;
  checklistTotal: number;
  approvedPhotos: number;
  auditedPhotos: number;
  resolvedIncidents: number;
  totalIncidents: number;
}

export interface OfficerKpiRow {
  userId: string;
  nip: string;
  nama: string;
  divisi: Division;
  hadirHari: number;
  targetHari: number;
  attendanceScore: number;
  checklistDone: number;
  checklistTotal: number;
  taskScore: number;
  approvedPhotos: number;
  rejectedPhotos: number;
  photoScore: number;
  totalScore: number;
}

/** Hitung jumlah hari inklusif antara startKey..endKey (dibatasi sampai hari ini agar masa depan tidak menurunkan KPI). */
export function countElapsedDays(startKey: string, endKey: string): number {
  const today = toDateKey();
  const effectiveEnd = endKey > today ? today : endKey;
  if (effectiveEnd < startKey) return 0;
  const s = new Date(`${startKey}T00:00:00`);
  const e = new Date(`${effectiveEnd}T00:00:00`);
  const diff = Math.floor((e.getTime() - s.getTime()) / 86_400_000) + 1;
  return Math.max(0, diff);
}

const pct = (num: number, den: number, fallback = 0): number =>
  den > 0 ? Math.min(100, Math.round((num / den) * 100)) : fallback;

export function computeKpiSummary(params: {
  officers: WithId<UserProfileDoc>[];
  attendance: WithId<AttendanceLogDoc>[];
  executions: WithId<ExecutionLogDoc>[];
  incidents: WithId<IncidentTicketDoc>[];
  elapsedDays: number;
}): KpiSummary {
  const { officers, attendance, executions, incidents, elapsedDays } = params;

  // Kehadiran valid = pasangan unik (userId, dateKey) yang berada dalam geofence & tidak mock.
  const validPairs = new Set(
    attendance
      .filter((a) => a.insideGeofence && !a.mockDetected)
      .map((a) => `${a.userId}::${a.dateKey}`),
  );
  const expectedAttendanceDays = officers.length * Math.max(1, elapsedDays);
  const attendanceScore = pct(validPairs.size, expectedAttendanceDays);

  // Progres checklist tugas
  const checklistDone = executions.reduce((s, e) => s + e.checklistDone, 0);
  const checklistTotal = executions.reduce((s, e) => s + e.checklistTotal, 0);
  const taskScore = pct(checklistDone, checklistTotal);

  // Kualitas foto (APPROVED / (APPROVED + REJECTED))
  const approvedPhotos = executions.filter((e) => e.verificationStatus === "APPROVED").length;
  const rejectedPhotos = executions.filter((e) => e.verificationStatus === "REJECTED").length;
  const auditedPhotos = approvedPhotos + rejectedPhotos;
  const photoScore = pct(approvedPhotos, auditedPhotos);

  // Respons tiket insiden (jika tidak ada insiden, 100% agar tidak menghukum periode aman)
  const totalIncidents = incidents.length;
  const resolvedIncidents = incidents.filter((t) => t.resolved).length;
  const incidentScore = totalIncidents === 0 ? 100 : pct(resolvedIncidents, totalIncidents);

  const totalScore = Math.round(
    attendanceScore * KPI_WEIGHTS.attendance +
      taskScore * KPI_WEIGHTS.tasks +
      photoScore * KPI_WEIGHTS.photoQuality +
      incidentScore * KPI_WEIGHTS.incidentResponse,
  );

  return {
    attendanceScore,
    taskScore,
    photoScore,
    incidentScore,
    totalScore,
    validAttendanceDays: validPairs.size,
    expectedAttendanceDays,
    checklistDone,
    checklistTotal,
    approvedPhotos,
    auditedPhotos,
    resolvedIncidents,
    totalIncidents,
  };
}

export function computeOfficerKpiRows(params: {
  officers: WithId<UserProfileDoc>[];
  attendance: WithId<AttendanceLogDoc>[];
  executions: WithId<ExecutionLogDoc>[];
  incidentScore: number;
  elapsedDays: number;
}): OfficerKpiRow[] {
  const { officers, attendance, executions, incidentScore, elapsedDays } = params;
  const targetHari = Math.max(1, elapsedDays);

  return officers
    .map((u) => {
      const uid = u.userId || u.id;
      const validDays = new Set(
        attendance
          .filter((a) => a.userId === uid && a.insideGeofence && !a.mockDetected)
          .map((a) => a.dateKey),
      ).size;
      const userExec = executions.filter((e) => e.userId === uid);
      const checklistDone = userExec.reduce((s, e) => s + e.checklistDone, 0);
      const checklistTotal = userExec.reduce((s, e) => s + e.checklistTotal, 0);
      const approvedPhotos = userExec.filter((e) => e.verificationStatus === "APPROVED").length;
      const rejectedPhotos = userExec.filter((e) => e.verificationStatus === "REJECTED").length;
      const audited = approvedPhotos + rejectedPhotos;

      const attendanceScore = pct(validDays, targetHari);
      const taskScore = pct(checklistDone, checklistTotal);
      const photoScore = pct(approvedPhotos, audited);
      const totalScore = Math.round(
        attendanceScore * KPI_WEIGHTS.attendance +
          taskScore * KPI_WEIGHTS.tasks +
          photoScore * KPI_WEIGHTS.photoQuality +
          incidentScore * KPI_WEIGHTS.incidentResponse,
      );

      return {
        userId: uid,
        nip: u.nip,
        nama: u.nama,
        divisi: u.divisi,
        hadirHari: validDays,
        targetHari,
        attendanceScore,
        checklistDone,
        checklistTotal,
        taskScore,
        approvedPhotos,
        rejectedPhotos,
        photoScore,
        totalScore,
      };
    })
    .sort((a, b) => b.totalScore - a.totalScore || a.nama.localeCompare(b.nama));
}
