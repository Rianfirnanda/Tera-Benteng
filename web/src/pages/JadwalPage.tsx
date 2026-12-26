import { useMemo, useState } from "react";
import { collection, doc, query, serverTimestamp, where, writeBatch } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useCollection } from "../lib/hooks/useCollection";
import { COLLECTIONS, type Division, type ShiftScheduleDoc, type UserProfileDoc, type WithId } from "../lib/types";
import { errorText } from "../lib/errors";
import { addDaysKey, formatDateKey, toDateKey, weekdayOf } from "../utils/date";
import { DIVISION_TABS, Empty, Notice, PageHeader, Tabs, divisionLabel } from "../components/ui";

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
      (n) => (n ? `${n} jadwal disalin dari minggu lalu.` : "Tidak ada jadwal minggu lalu yang bisa disalin."),
    );

  return (
    <div className="space-y-4">
      <PageHeader title="Jadwal">
        {canEdit && <button type="button" disabled={busy || shifts.loading} onClick={copyLastWeek} className="btn-secondary btn-sm">Salin minggu lalu</button>}
      </PageHeader>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Minggu sebelumnya" onClick={() => setMonday(lastMonday)} className="btn-secondary btn-sm">‹</button>
          <span className="min-w-[150px] text-center font-semibold">{formatDateKey(days[0]!, { weekday: undefined })} – {formatDateKey(days[6]!, { weekday: undefined })}</span>
          <button type="button" aria-label="Minggu berikutnya" onClick={() => setMonday(addDaysKey(monday, 7))} className="btn-secondary btn-sm">›</button>
          {monday !== mondayOf(today) && <button type="button" onClick={() => setMonday(mondayOf(today))} className="btn-secondary btn-sm">Minggu ini</button>}
        </div>
        <Tabs value={division} onChange={setDivision} options={DIVISION_TABS} />
      </div>
      {(officers.error || shifts.error) && <Notice tone="warning">Jadwal gagal dimuat. Muat ulang halaman.</Notice>}
      {message && <Notice tone={message.ok ? "success" : "danger"}>{message.text}</Notice>}
      <div className="card overflow-x-auto !p-0">
        <table className="table-flat min-w-[920px]">
          <thead>
            <tr>
              <th>Petugas</th>
              {days.map((d) => <th key={d} className={d === today ? "!text-primary" : ""}>{formatDateKey(d, { month: undefined })}</th>)}
            </tr>
          </thead>
          <tbody>
            {people.map((o) => (
              <tr key={o.id}>
                <td><div className="whitespace-nowrap font-semibold">{o.nama}</div><div className="text-xs text-muted">{divisionLabel(o.divisi)}</div></td>
                {days.map((d) => {
                  const s = byCell.get(`${o.id}|${d}`)?.[0];
                  const known = SHIFTS.find((x) => x.name === s?.shiftName);
                  const cls = known?.cls ?? (s ? "bg-primary-container text-primary" : "bg-surface text-muted");
                  return (
                    <td key={d} className="!px-1.5">
                      {canEdit ? (
                        <select
                          aria-label={`${o.nama}, ${formatDateKey(d)}`} disabled={busy} value={s?.shiftName ?? ""} title={s?.timeRange}
                          onChange={(e) => setShift(o, d, e.target.value)}
                          className={`min-h-[40px] w-full min-w-[88px] rounded border border-outline px-2 text-sm font-semibold ${cls}`}
                        >
                          <option value="">–</option>
                          {s && !known && <option value={s.shiftName}>{s.shiftName}</option>}
                          {SHIFTS.map((x) => <option key={x.name} value={x.name}>{x.short}</option>)}
                        </select>
                      ) : (
                        <span className={`block rounded px-2 py-2 text-center text-sm font-semibold ${cls}`}>{known?.short ?? s?.shiftName ?? "–"}</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {officers.loading ? <Empty>Memuat...</Empty> : people.length === 0 && <Empty>Belum ada petugas aktif.</Empty>}
      </div>
      <p className="text-sm text-muted">Pagi 07.00–15.00, Siang 15.00–23.00, Malam 23.00–07.00</p>
    </div>
  );
}
