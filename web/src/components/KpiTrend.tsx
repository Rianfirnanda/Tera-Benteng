import { complete } from "../lib/complete";
import { useState } from "react";
import { collection, getDocs, query, where, type QueryConstraint } from "firebase/firestore";
import { db } from "../lib/firebase";
import { errorText } from "../lib/errors";
import { COLLECTIONS, type AttendanceLogDoc, type Division, type ExecutionLogDoc, type IncidentTicketDoc, type ShiftScheduleDoc, type UserProfileDoc, type WithId } from "../lib/types";
import { addDaysKey, toDateKey } from "../utils/date";
import { monthScores, officerRows, type MonthScores } from "../utils/sla";
import Icon from "./Icon";
import { Notice } from "./ui";

const SERIES = [
  { key: "total", name: "Nilai KPI", color: "#193F70" },
  { key: "attendance", name: "Kehadiran", color: "#1D63B8" },
  { key: "tasks", name: "Kepatuhan SOP", color: "#1F8460" },
  { key: "quality", name: "Kualitas", color: "#C27A0E" },
  { key: "incidents", name: "Respons", color: "#7C3AED" },
] as const;
const NAMES = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agt", "Sep", "Okt", "Nov", "Des"];
const X = (i: number) => 46 + i * 58;
const Y = (v: number) => 14 + (100 - v) * 1.3;

const back = (ym: string, n: number) => {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1 - n, 1)).toISOString().slice(0, 7);
};

/** Tren enam bulan dari data sebenarnya. Dimuat saat diminta karena membaca banyak data. */
export default function KpiTrend({ month, division, officers }: { month: string; division: "ALL" | Division; officers: WithId<UserProfileDoc>[] }) {
  const [data, setData] = useState<{ key: string; months: string[]; scores: MonthScores[] } | null>(null);
  const [state, setState] = useState<"idle" | "loading" | string>("idle");
  const [hidden, setHidden] = useState<string[]>([]);
  const [at, setAt] = useState<number | null>(null);
  const key = `${month}|${division}`;
  const ready = data?.key === key ? data : null;

  async function load() {
    setState("loading");
    try {
      const months = [5, 4, 3, 2, 1, 0].map((n) => back(month, n));
      const first = `${months[0]}-01`;
      const last = `${month}-31`;
      const get = async <T,>(name: string, ...c: QueryConstraint[]) => (await getDocs(query(collection(db, name), ...c))).docs.map((d) => complete<T>(name, d.data()));
      const [att, exe, shi, inc] = await Promise.all([
        get<AttendanceLogDoc>(COLLECTIONS.attendanceLogs, where("dateKey", ">=", first), where("dateKey", "<=", last)),
        get<ExecutionLogDoc>(COLLECTIONS.executionLogs, where("dateKey", ">=", first), where("dateKey", "<=", last)),
        get<ShiftScheduleDoc>(COLLECTIONS.shiftSchedules, where("dateLabel", ">=", first), where("dateLabel", "<=", last)),
        get<IncidentTicketDoc>(COLLECTIONS.incidentTickets, where("createdAt", ">=", new Date(`${first}T00:00:00+07:00`))),
      ]);
      const people = officers.filter((o) => division === "ALL" || o.divisi === division);
      const scores = months.map((m) => {
        const start = `${m}-01`;
        const monthLast = addDaysKey(`${back(m, -1)}-01`, -1);
        const end = monthLast > toDateKey() ? toDateKey() : monthLast;
        const executions = exe.filter((e) => e.dateKey.startsWith(m) && (division === "ALL" || e.division === division));
        const incidents = inc.filter((i) => i.createdAt && toDateKey(i.createdAt.toDate()).startsWith(m));
        return monthScores({ rows: officerRows({ officers: people, attendance: att.filter((a) => a.dateKey.startsWith(m)), executions, incidents, shifts: shi, start, end }), executions, incidents });
      });
      setData({ key, months, scores });
      setState("idle");
    } catch (e) {
      setState(errorText(e, "Tren gagal dimuat. Coba lagi."));
    }
  }

  return (
    <section className="panel p-4">
      <h2 className="mb-3 flex items-center gap-2"><Icon name="chart" size={18} className="text-primary" />Tren enam bulan</h2>
      {!ready ? (
        <div className="grid min-h-[190px] place-items-center content-center gap-3">
          {state !== "idle" && state !== "loading" && <Notice tone="danger">{state}</Notice>}
          <button type="button" className="btn-secondary btn-sm" disabled={state === "loading"} onClick={() => void load()}>{state === "loading" ? "Menghitung..." : "Tampilkan tren"}</button>
        </div>
      ) : (
        <>
          <svg viewBox="0 0 360 172" className="w-full" role="img" aria-label="Grafik nilai KPI enam bulan terakhir" onMouseLeave={() => setAt(null)}>
            {[100, 75, 50, 25, 0].map((v) => (
              <g key={v}><line x1="32" x2="352" y1={Y(v)} y2={Y(v)} stroke="#E0E8F1" /><text x="27" y={Y(v) + 3.5} textAnchor="end" fontSize="10" fill="#55667E">{v}</text></g>
            ))}
            {ready.months.map((m, i) => (
              <g key={m} onMouseEnter={() => setAt(i)} onClick={() => setAt(i)}>
                <rect x={X(i) - 29} y="0" width="58" height="172" fill={at === i ? "#193F70" : "#fff"} opacity={at === i ? 0.07 : 0} />
                <text x={X(i)} y="164" textAnchor="middle" fontSize="11" fill="#55667E">{NAMES[Number(m.slice(5)) - 1]}</text>
              </g>
            ))}
            {SERIES.filter((s) => !hidden.includes(s.key)).map((s) => {
              const pts = ready.scores.map((x, i) => ({ i, v: x[s.key] })).filter((p): p is { i: number; v: number } => p.v !== null);
              return (
                <g key={s.key} className="pointer-events-none">
                  <polyline fill="none" stroke={s.color} strokeWidth={s.key === "total" ? 3 : 1.8} strokeLinejoin="round" points={pts.map((p) => `${X(p.i)},${Y(p.v)}`).join(" ")} />
                  {pts.map((p) => <circle key={p.i} cx={X(p.i)} cy={Y(p.v)} r={at === p.i ? 4.5 : 3} fill={s.color} stroke="#fff" strokeWidth="1.5" />)}
                </g>
              );
            })}
          </svg>
          <ul className="mt-2 flex flex-wrap gap-1">
            {SERIES.map((s) => {
              const off = hidden.includes(s.key);
              const v = ready.scores[at ?? 5]![s.key];
              return (
                <li key={s.key}>
                  <button type="button" aria-pressed={!off} title={off ? "Tampilkan" : "Sembunyikan"} onClick={() => setHidden(off ? hidden.filter((k) => k !== s.key) : [...hidden, s.key])} className={`flex min-h-[40px] cursor-pointer items-center gap-2 rounded px-2 text-sm hover:bg-surface-2 ${off ? "text-muted line-through opacity-60" : ""}`}>
                    <span className="h-1 w-4 rounded-full" style={{ background: s.color }} />{s.name}
                    <strong className="tabular-nums">{v === null ? "–" : `${Math.round(v)}%`}</strong>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
