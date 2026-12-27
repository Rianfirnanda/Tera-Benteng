import { useMemo, useState } from "react";
import { collection, doc, query, serverTimestamp, where, writeBatch } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useCollection } from "../lib/hooks/useCollection";
import { COLLECTIONS, type Division, type ShiftScheduleDoc, type UserProfileDoc, type WithId } from "../lib/types";
import { errorText } from "../lib/errors";
import { addDaysKey, formatDateKey, toDateKey, weekdayOf } from "../utils/date";
import Icon from "../components/Icon";
import { ColNumbers, DivisionFilter, Empty, Notice, PageHeader, SkeletonRows, Source, divisionLabel } from "../components/ui";

const SHIFTS = [
  { name: "Shift Pagi", short: "Pagi", range: "07.00 - 15.00 WIB", cls: "bg-primary-container text-primary" },
  { name: "Shift Siang", short: "Siang", range: "15.00 - 23.00 WIB", cls: "bg-warning-container text-warning-text" },
  { name: "Shift Malam", short: "Malam", range: "23.00 - 07.00 WIB", cls: "bg-ink text-white" },
  { name: "Libur", short: "Libur", range: "Libur", cls: "bg-surface-2 text-muted" },
];

const mondayOf = (key: string) => addDaysKey(key, -((weekdayOf(key) + 6) % 7));
const DAY = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

export default function JadwalPage() {
  const { role } = useAuth();
  const canEdit = role === "MANAGER";
  const today = toDateKey();
  const [monday, setMonday] = useState(() => mondayOf(today));
  const [division, setDivision] = useState<"ALL" | Division>("ALL");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const lastMonday = addDaysKey(monday, -7);
  const days = Array.from({ length: 7 }, (_, i) => addDaysKey(monday, i));
  const [day, setDay] = useState(today);
  const shown = days.includes(day) ? day : days[0]!;

  const officers = useCollection<UserProfileDoc>(
    () => query(collection(db, COLLECTIONS.users), where("role", "==", "OFFICER"), where("status", "==", "ACTIVE")),
    [],
  );
  // Minggu ini + minggu lalu (untuk tombol salin).
  const shifts = useCollection<ShiftScheduleDoc>(
    () => query(collection(db, COLLECTIONS.shiftSchedules), where("dateLabel", ">=", lastMonday), where("dateLabel", "<=", days[6]!)),
    [monday],
  );
  const byCell = useMemo(() => {
    const m = new Map<string, WithId<ShiftScheduleDoc>[]>();
    for (const s of shifts.data) m.set(`${s.userId}|${s.dateLabel}`, [...(m.get(`${s.userId}|${s.dateLabel}`) ?? []), s]);
    return m;
  }, [shifts.data]);

  const people = officers.data
    .filter((o) => division === "ALL" || o.divisi === division)
    .sort((a, b) => a.divisi.localeCompare(b.divisi) || a.nama.localeCompare(b.nama));

  function entry(o: WithId<UserProfileDoc>, day: string, shiftName: string, timeRange: string) {
    return {
      userId: o.id, dayLabel: DAY[weekdayOf(day)]!, dateLabel: day, timeRange, shiftName,
      division: o.divisi, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    };
  }

  async function run(fill: (batch: ReturnType<typeof writeBatch>) => number, done?: (n: number) => string) {
    setBusy(true);
    setMessage(null);
    try {
      const batch = writeBatch(db);
      const n = fill(batch);
      if (n > 0) await batch.commit();
      if (done) setMessage({ ok: true, text: done(n) });
    } catch (e) {
      setMessage({ ok: false, text: errorText(e, "Jadwal gagal disimpan. Coba lagi.") });
    } finally {
      setBusy(false);
    }
  }

  const setShift = (o: WithId<UserProfileDoc>, day: string, name: string) =>
    run((batch) => {
      byCell.get(`${o.id}|${day}`)?.forEach((s) => batch.delete(doc(db, COLLECTIONS.shiftSchedules, s.id)));
      const shift = SHIFTS.find((s) => s.name === name);
      if (shift) batch.set(doc(collection(db, COLLECTIONS.shiftSchedules)), entry(o, day, shift.name, shift.range));
      return 1;
    });

  const copyLastWeek = () =>
    run(
      (batch) => {
        let n = 0;
        for (const o of people)
          for (const day of days) {
            const old = byCell.get(`${o.id}|${addDaysKey(day, -7)}`)?.[0];
            if (!old || byCell.has(`${o.id}|${day}`)) continue;
            batch.set(doc(collection(db, COLLECTIONS.shiftSchedules)), entry(o, day, old.shiftName, old.timeRange));
            n++;
          }
        return n;
      },
      (n) => (n ? `${n} jadwal disalin dari minggu lalu` : "Tidak ada jadwal minggu lalu yang bisa disalin"),
    );

  function shiftCell(o: WithId<UserProfileDoc>, d: string) {
    const s = byCell.get(`${o.id}|${d}`)?.[0];
    const known = SHIFTS.find((x) => x.name === s?.shiftName);
    const cls = known?.cls ?? (s ? "bg-primary-container text-primary" : "bg-surface text-muted");
    if (!canEdit) return <span className={`block rounded px-2 py-2 text-center text-sm font-semibold ${cls}`}>{known?.short ?? s?.shiftName ?? "–"}</span>;
    return (
      <select
        aria-label={`${o.nama}, ${formatDateKey(d)}`} disabled={busy} value={s?.shiftName ?? ""} title={s?.timeRange}
        onChange={(e) => setShift(o, d, e.target.value)}
        className={`min-h-[44px] w-full min-w-[72px] cursor-pointer rounded border border-outline px-1 @5xl:px-2 text-sm font-semibold ${cls}`}
      >
        <option value="">–</option>
        {s && !known && <option value={s.shiftName}>{s.shiftName}</option>}
        {SHIFTS.map((x) => <option key={x.name} value={x.name}>{x.short}</option>)}
      </select>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Jadwal">
        {canEdit && <button type="button" disabled={busy || shifts.loading} onClick={copyLastWeek} className="btn-secondary btn-sm">Salin minggu lalu</button>}
      </PageHeader>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Minggu sebelumnya" onClick={() => setMonday(lastMonday)} className="btn-secondary btn-sm !px-2.5"><Icon name="chevronLeft" size={18} /></button>
          <span className="min-w-[130px] text-center font-semibold tabular-nums">{formatDateKey(days[0]!, { weekday: undefined })} – {formatDateKey(days[6]!, { weekday: undefined })}</span>
          <button type="button" aria-label="Minggu berikutnya" onClick={() => setMonday(addDaysKey(monday, 7))} className="btn-secondary btn-sm !px-2.5"><Icon name="chevronRight" size={18} /></button>
          {monday !== mondayOf(today) && <button type="button" onClick={() => setMonday(mondayOf(today))} className="btn-secondary btn-sm">Minggu ini</button>}
        </div>
        <DivisionFilter value={division} onChange={setDivision} />
      </div>
      {(officers.error || shifts.error) && <Notice tone="warning">Jadwal gagal dimuat. Muat ulang halaman.</Notice>}
      {message && <Notice tone={message.ok ? "success" : "danger"}>{message.text}</Notice>}
      <div className="panel overflow-x-auto" tabIndex={0} role="region" aria-label="Tabel jadwal shift">
        {officers.loading ? (
          <SkeletonRows rows={5} />
        ) : people.length === 0 ? (
          <Empty>Belum ada petugas aktif</Empty>
        ) : (
          <>
            <table className="table-flat hidden min-w-[846px] @4xl:table">
              <caption className="sr-only">Jadwal shift mingguan</caption>
              <thead>
                <tr>
                  <th scope="col">Petugas</th>
                  {days.map((d) => <th scope="col" key={d} className={d === today ? "is-today" : ""}>{formatDateKey(d, { month: undefined })}</th>)}
                </tr>
                <ColNumbers n={8} />
              </thead>
              <tbody>
                {people.map((o) => (
                  <tr key={o.id}>
                    <th scope="row"><div className="whitespace-nowrap font-semibold">{o.nama}</div><div className="text-xs text-muted">{divisionLabel(o.divisi)}</div></th>
                    {days.map((d) => <td key={d} className="!px-1.5">{shiftCell(o, d)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="@4xl:hidden">
              <div className="flex gap-1 border-b border-outline p-2" role="group" aria-label="Hari">
                {days.map((d) => (
                  <button key={d} type="button" aria-pressed={d === shown} onClick={() => setDay(d)} className={`min-h-[52px] flex-1 cursor-pointer rounded text-sm leading-5 tabular-nums ${d === shown ? "bg-primary font-semibold text-white" : d === today ? "font-semibold text-primary" : "text-muted hover:bg-surface-2"}`}>
                    {DAY[weekdayOf(d)]!.slice(0, 3)}<br />{Number(d.slice(8))}
                  </button>
                ))}
              </div>
              <ul className="divide-y divide-outline-variant">
                {people.map((o) => (
                  <li key={o.id} className="row flex items-center justify-between gap-3">
                    <div className="min-w-0"><div className="font-semibold">{o.nama}</div><div className="text-sm text-muted">{divisionLabel(o.divisi)}</div></div>
                    <div className="w-32 shrink-0">{shiftCell(o, shown)}</div>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
        <Source>jadwal yang diisi Manajer</Source>
      </div>
      <p className="text-sm text-muted">Pagi 07.00–15.00, siang 15.00–23.00, malam 23.00–07.00</p>
    </div>
  );
}
