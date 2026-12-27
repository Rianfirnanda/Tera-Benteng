import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { clock } from "../utils/date";
import { Seal, type SealKind } from "./Fort";
import { MARK, groupPoints, type Point, type Report } from "./PointsTable";
import { StatusChip, divisionLabel } from "./ui";

const KIND: Record<Report["verificationStatus"], SealKind> = { APPROVED: "done", PENDING: "waiting", REJECTED: "redo" };

/** "07.10 WIB" menjadi menit dari tengah malam (0..1439). */
const minutesOf = (label: string) => {
  const [h = 0, m = 0] = clock(label).split(/[.:]/).map(Number);
  return h * 60 + m;
};
const hourOf = (label: string) => minutesOf(label) / 60;
const nowMinutesInWib = () =>
  minutesOf(new Date().toLocaleTimeString("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" }));
const formatClockMinutes = (total: number) => {
  const safe = ((Math.round(total) % 1440) + 1440) % 1440;
  return `${String(Math.floor(safe / 60)).padStart(2, "0")}.${String(safe % 60).padStart(2, "0")}`;
};

/** Jarak antartanda minimal (persen), supaya laporan yang berdekatan tidak saling menutup. */
const GAP = 5;

/** Garis waktu hari ini: satu baris per titik, satu cap per laporan. Jeda kosong langsung kelihatan. */
export default function DayTimeline({ points, reports }: { points: Point[]; reports: Report[] }) {
  const [nowMinutes, setNowMinutes] = useState(nowMinutesInWib);
  useEffect(() => {
    const t = window.setInterval(() => setNowMinutes(nowMinutesInWib()), 60_000);
    return () => window.clearInterval(t);
  }, []);

  const now = nowMinutes / 60;
  const groups = groupPoints(points, reports);
  const hours = groups.flatMap((g) => g.rows.flatMap((r) => r.done.map((d) => hourOf(d.timeLabel))));
  const from = Math.floor(Math.min(6, ...hours) / 2) * 2;
  const to = Math.ceil(Math.max(18, ...hours) / 2) * 2;
  const at = (h: number) => ((h - from) / (to - from)) * 100;
  const step = to - from > 14 ? 4 : 2;
  const ticks = Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
  const nowAt = now >= from && now <= to ? at(now) : null;

  const place = (done: Report[]) => {
    let previous = -GAP;
    return done.map((report) => {
      previous = Math.min(100, Math.max(at(hourOf(report.timeLabel)), previous + GAP));
      return { report, left: previous };
    });
  };
  const line = (h: number) => <i key={h} className="absolute inset-y-0 w-px bg-outline-variant" style={{ left: `${at(h)}%` }} />;

  return (
    <div className="timeline">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 pb-2 text-sm text-muted @2xl:px-6" aria-label="Keterangan cap">
        <span className="inline-flex items-center gap-1.5"><Seal kind="done" size={16} />Diterima</span>
        <span className="inline-flex items-center gap-1.5"><Seal kind="waiting" size={16} />Perlu dicek</span>
        <span className="inline-flex items-center gap-1.5"><Seal kind="redo" size={16} />Diminta ulang</span>
      </div>
      <div className="timeline-row !min-h-0 !py-0 text-[13px] text-muted" aria-hidden="true">
        <div className="timeline-track !h-8 !min-h-0">
          {ticks.filter((h) => nowAt === null || Math.abs(at(h) - nowAt) > 12).map((h) => (
            <span key={h} className="absolute bottom-1 -translate-x-1/2 tabular-nums" style={{ left: `${at(h)}%` }}>
              {String(h).padStart(2, "0")}
            </span>
          ))}
          {nowAt !== null && (
            <span className="absolute bottom-0 -translate-x-1/2 rounded-sm bg-ink px-1.5 leading-6 text-white tabular-nums" style={{ left: `${nowAt}%` }}>
              {formatClockMinutes(nowMinutes)}
            </span>
          )}
        </div>
      </div>
      {groups.map(({ division, rows }) => (
        <section key={division} aria-label={divisionLabel(division)}>
          <h3 className="px-4 pb-1 pt-4 text-sm font-semibold text-primary @2xl:px-6">{divisionLabel(division)}</h3>
          <ul>
            {rows.map(({ point, done, result, latest }) => (
              <li key={point.id} className={`timeline-row transition-colors duration-150 ${latest ? "hover:bg-surface-2" : ""}`}>
                <div className="min-w-0">
                  {latest ? (
                    <Link to={`/laporan-tugas?id=${latest.id}`} className="block truncate font-semibold after:absolute after:inset-0 focus-visible:outline-offset-2">{point.title}</Link>
                  ) : <span className="block truncate font-semibold">{point.title}</span>}
                  <span className="block truncate text-sm text-muted">{latest ? latest.userName : point.area}</span>
                </div>
                <div className="timeline-track">
                  {ticks.map(line)}
                  <i className="absolute inset-x-0 top-1/2 h-px bg-outline" />
                  {nowAt !== null && <i className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-ink" style={{ left: `${nowAt}%` }} />}
                  {place(done).map(({ report, left }) => {
                    const text = `${clock(report.timeLabel)}, ${report.userName}: ${MARK[report.verificationStatus].label}`;
                    const tipAlign = left < 12 ? "left-0 translate-x-0" : left > 88 ? "left-auto right-0 translate-x-0" : "";
                    return (
                      <Link key={report.id} to={`/laporan-tugas?id=${report.id}`} aria-label={`${point.title}, ${text}`} style={{ left: `${left}%` }} className="timeline-mark">
                        <Seal kind={KIND[report.verificationStatus]} size={24} />
                        <span className={`timeline-tip ${tipAlign}`} aria-hidden="true">{text}</span>
                      </Link>
                    );
                  })}
                </div>
                <div className="flex flex-col items-end text-right @2xl:items-start @2xl:text-left">
                  <StatusChip label={result.label} icon={result.icon} tone={result.tone} />
                  <span className="text-sm text-muted tabular-nums">{latest ? `Terakhir ${clock(latest.timeLabel)}` : "Belum ada laporan"}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
