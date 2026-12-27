import { useMemo, useState } from "react";
import { collection, query, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useCollection } from "../lib/hooks/useCollection";
import {
  COLLECTIONS, type AttendanceLogDoc, type Division, type ExecutionLogDoc, type IncidentTicketDoc,
  type ShiftScheduleDoc, type UserProfileDoc,
} from "../lib/types";
import { downloadCsv } from "../utils/csv";
import { addDaysKey, toDateKey } from "../utils/date";
import { officerRows } from "../utils/sla";
import { ColNumbers, DivisionFilter, Empty, Notice, PageHeader, SkeletonRows, Source, divisionLabel } from "../components/ui";

const monthEnd = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return addDaysKey(m === 12 ? `${y! + 1}-01-01` : `${y}-${String(m! + 1).padStart(2, "0")}-01`, -1);
};

export default function RekapPage() {
  const today = toDateKey();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [division, setDivision] = useState<"ALL" | Division>("ALL");
  const start = `${month}-01`;
  const last = monthEnd(month);
  const end = last > today ? today : last;

  const inMonth = (name: string, field: string) => query(collection(db, name), where(field, ">=", start), where(field, "<=", last));
  const officers = useCollection<UserProfileDoc>(
    () => query(collection(db, COLLECTIONS.users), where("role", "==", "OFFICER"), where("status", "==", "ACTIVE")), []);
  const attendance = useCollection<AttendanceLogDoc>(() => inMonth(COLLECTIONS.attendanceLogs, "dateKey"), [month]);
  const executions = useCollection<ExecutionLogDoc>(() => inMonth(COLLECTIONS.executionLogs, "dateKey"), [month]);
  const shifts = useCollection<ShiftScheduleDoc>(() => inMonth(COLLECTIONS.shiftSchedules, "dateLabel"), [month]);
  const incidents = useCollection<IncidentTicketDoc>(
    () => query(
      collection(db, COLLECTIONS.incidentTickets),
      where("createdAt", ">=", new Date(`${start}T00:00:00+07:00`)),
      where("createdAt", "<", new Date(`${addDaysKey(last, 1)}T00:00:00+07:00`)),
    ), [month]);

  const all = [officers, attendance, executions, shifts, incidents];
  const loading = all.some((c) => c.loading);
  const rows = useMemo(
    () => officerRows({
      officers: officers.data.filter((o) => division === "ALL" || o.divisi === division),
      attendance: attendance.data, executions: executions.data, incidents: incidents.data, shifts: shifts.data, start, end,
    }),
    [officers.data, attendance.data, executions.data, incidents.data, shifts.data, division, start, end],
  );

  const total = (key: "present" | "expected" | "sent" | "accepted" | "rejected" | "score") => rows.reduce((sum, r) => sum + r[key], 0);

  return (
    <div className="space-y-4">
      <PageHeader title="Rekap bulanan">
        <button type="button" onClick={() => window.print()} className="btn-secondary btn-sm">Cetak</button>
        <button
          type="button" disabled={loading || rows.length === 0} className="btn-secondary btn-sm"
          onClick={() => downloadCsv(`rekap-${month}.csv`, [
            ["Nama", "NIP", "Unit", "Hadir", "Hari kerja", "Laporan dikirim", "Diterima", "Diminta ulang", "Nilai"],
            ...rows.map((r) => [r.user.nama, r.user.nip, divisionLabel(r.user.divisi), r.present, r.expected, r.sent, r.accepted, r.rejected, r.score]),
          ])}
        >
          Unduh Excel
        </button>
      </PageHeader>
      <div className="flex flex-wrap items-center gap-3">
        <input type="month" aria-label="Bulan" max={today.slice(0, 7)} value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className="input !w-auto" />
        <div className="no-print"><DivisionFilter value={division} onChange={setDivision} /></div>
      </div>
      {all.some((c) => c.error) && <Notice tone="warning">Sebagian data gagal dimuat. Muat ulang halaman.</Notice>}
      <div className="panel overflow-x-auto" tabIndex={0} role="region" aria-label="Tabel rekap bulanan">
        {loading ? (
          <SkeletonRows rows={5} />
        ) : rows.length === 0 ? (
          <Empty>Belum ada data</Empty>
        ) : (
          <>
            <table className="table-flat hidden @2xl:table print:table">
              <caption className="sr-only">Rekap bulanan petugas</caption>
              <thead>
                <tr>
                  <th scope="col">Nama</th>
                  <th scope="col" className="text-right">Hadir</th>
                  <th scope="col" className="text-right">Laporan</th>
                  <th scope="col" className="text-right">Diterima</th>
                  <th scope="col" className="text-right">Diminta ulang</th>
                  <th scope="col" className="text-right">Nilai</th>
                </tr>
                <ColNumbers n={6} />
              </thead>
              <tbody className="tabular-nums">
                {rows.map((r) => (
                  <tr key={r.user.id}>
                    <th scope="row"><div className="font-semibold">{r.user.nama}</div><div className="text-xs text-muted">{divisionLabel(r.user.divisi)}</div></th>
                    <td className="text-right">{r.present} / {r.expected} hari</td>
                    <td className="text-right">{r.sent}</td>
                    <td className="text-right">{r.accepted}</td>
                    <td className="text-right">{r.rejected}</td>
                    <td className="text-right text-lg font-bold">{r.score}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">Jumlah</th>
                  <td className="text-right">{total("present")} / {total("expected")} hari</td>
                  <td className="text-right">{total("sent")}</td>
                  <td className="text-right">{total("accepted")}</td>
                  <td className="text-right">{total("rejected")}</td>
                  <td className="text-right">rata-rata {Math.round(total("score") / rows.length)}</td>
                </tr>
              </tfoot>
            </table>
            <ul className="divide-y divide-outline-variant @2xl:hidden print:hidden">
              {rows.map((r) => (
                <li key={r.user.id} className="row flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold">{r.user.nama}</div>
                    <div className="text-sm tabular-nums text-muted">Hadir {r.present} dari {r.expected} hari</div>
                    <div className="text-sm tabular-nums text-muted">{r.sent} laporan, {r.rejected} diminta ulang</div>
                  </div>
                  <div className="text-right"><div className="text-sm text-muted">Nilai</div><div className="font-head text-2xl font-semibold tabular-nums">{r.score}</div></div>
                </li>
              ))}
            </ul>
          </>
        )}
        <Source>absensi, laporan, dan kejadian pada bulan terpilih</Source>
      </div>
      <p className="text-sm text-muted">Nilai: kehadiran 25%, checklist tugas 35%, laporan diterima 25%, kejadian terselesaikan 15%.</p>
    </div>
  );
}
