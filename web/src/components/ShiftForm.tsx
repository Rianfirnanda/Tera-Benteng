import { useState, type FormEvent } from "react";
import type { ShiftScheduleDoc, UserProfileDoc, WithId } from "../lib/types";
import { addDaysKey, formatDateKey, weekdayOf } from "../utils/date";
import { makeRange, shortRange, type ShiftType } from "../utils/shift";
import { Avatar, FieldError, Modal } from "./ui";

export interface ShiftPlan { people: WithId<UserProfileDoc>[]; days: string[]; shiftName: string; timeRange: string }

const WEEK = [["Sen", 1], ["Sel", 2], ["Rab", 3], ["Kam", 4], ["Jum", 5], ["Sab", 6], ["Min", 0]] as const;
const CUSTOM = "__lain";

/** Membuat jadwal untuk beberapa orang dan beberapa hari sekaligus, dengan shift tersimpan atau jam bebas. */
export default function ShiftForm({ officers, types, start, busy, initial, onSave, onClose }: {
  officers: WithId<UserProfileDoc>[];
  types: ShiftType[];
  start: string;
  busy: boolean;
  initial?: { person?: string; schedule?: ShiftScheduleDoc };
  onSave: (plan: ShiftPlan) => void;
  onClose: () => void;
}) {
  const old = initial?.schedule;
  const [picked, setPicked] = useState<string[]>(initial?.person ? [initial.person] : []);
  const [from, setFrom] = useState(start);
  const [to, setTo] = useState(start);
  const [weekdays, setWeekdays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [shift, setShift] = useState(types.find((t) => t.name === old?.shiftName)?.id ?? types[0]!.id);
  const [name, setName] = useState("Shift Khusus");
  const [hours, setHours] = useState(["09:00", "17:00"]);
  const [find, setFind] = useState("");
  const [error, setError] = useState<string | null>(null);

  const last = to < from ? from : to;
  const days: string[] = [];
  for (let d = from; d <= last && days.length < 62; d = addDaysKey(d, 1)) if (from === last || weekdays.includes(weekdayOf(d))) days.push(d);
  const shown = officers.filter((o) => o.nama.toLowerCase().includes(find.trim().toLowerCase()));
  const allPicked = shown.length > 0 && shown.every((o) => picked.includes(o.id));

  function submit(e: FormEvent) {
    e.preventDefault();
    if (picked.length === 0) return setError("Pilih minimal satu petugas");
    if (days.length === 0) return setError("Tidak ada hari yang cocok dengan pilihan Anda");
    if (picked.length * days.length > 240) return setError("Terlalu banyak sekaligus. Kurangi petugas atau rentang tanggalnya");
    const type = types.find((t) => t.id === shift);
    if (!type && (name.trim().length < 2 || !hours[0] || !hours[1] || hours[0] === hours[1])) return setError("Isi nama shift, jam mulai, dan jam selesai");
    onSave({
      people: officers.filter((o) => picked.includes(o.id)), days,
      shiftName: type?.name ?? name.trim(), timeRange: type?.timeRange ?? makeRange(hours[0]!, hours[1]!),
    });
  }

  return (
    <Modal title="Atur jadwal shift" onClose={onClose} wide>
      <form onSubmit={submit} noValidate className="space-y-5">
        <fieldset>
          <legend className="label">Petugas ({picked.length} dipilih)</legend>
          {officers.length > 6 && <input type="search" aria-label="Cari petugas" placeholder="Cari nama" className="input mb-2" value={find} onChange={(e) => setFind(e.target.value)} />}
          <div className="max-h-56 divide-y divide-outline-variant overflow-y-auto rounded border border-outline-variant">
            <label className="flex min-h-[48px] cursor-pointer items-center gap-3 bg-surface-2 px-3 font-semibold">
              <input type="checkbox" className="h-5 w-5 accent-[#217B91]" checked={allPicked} onChange={() => setPicked(allPicked ? picked.filter((id) => !shown.some((o) => o.id === id)) : [...new Set([...picked, ...shown.map((o) => o.id)])])} />
              Semua
            </label>
            {shown.map((o) => (
              <label key={o.id} className="flex min-h-[48px] cursor-pointer items-center gap-3 px-3 hover:bg-surface-2">
                <input type="checkbox" className="h-5 w-5 accent-[#217B91]" checked={picked.includes(o.id)} onChange={() => setPicked(picked.includes(o.id) ? picked.filter((x) => x !== o.id) : [...picked, o.id])} />
                <Avatar name={o.nama} photo={o.photoRef} size={30} />
                <span className="min-w-0 flex-1 truncate">{o.nama}</span>
                <span className="text-sm text-muted">{o.divisi === "SECURITY" ? "Security" : "Cleaning"}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label" htmlFor="f-from">Dari tanggal</label><input id="f-from" type="date" required className="input tabular-nums" value={from} onChange={(e) => { if (e.target.value) { setFrom(e.target.value); if (to < e.target.value) setTo(e.target.value); } }} /></div>
          <div><label className="label" htmlFor="f-to">Sampai tanggal</label><input id="f-to" type="date" required min={from} max={addDaysKey(from, 61)} className="input tabular-nums" value={last} onChange={(e) => e.target.value && setTo(e.target.value)} /></div>
        </div>
        {last > from && (
          <fieldset>
            <legend className="label">Pada hari</legend>
            <div className="grid grid-cols-7 gap-1">
              {WEEK.map(([label, n]) => {
                const on = weekdays.includes(n);
                return <button key={label} type="button" aria-pressed={on} onClick={() => setWeekdays(on ? weekdays.filter((x) => x !== n) : [...weekdays, n])} className={`min-h-[44px] cursor-pointer rounded border text-sm font-semibold transition-colors ${on ? "border-primary bg-primary text-white" : "border-outline bg-surface text-muted hover:bg-surface-2"}`}>{label}</button>;
              })}
            </div>
          </fieldset>
        )}
        <div>
          <label className="label" htmlFor="f-shift">Shift</label>
          <select id="f-shift" className="input" value={shift} onChange={(e) => setShift(e.target.value)}>
            {types.map((t) => <option key={t.id} value={t.id}>{t.timeRange === "Libur" ? t.name : `${t.name} (${shortRange(t.timeRange)})`}</option>)}
            <option value={CUSTOM}>Jam lain, isi sendiri</option>
          </select>
        </div>
        {shift === CUSTOM && (
          <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr_1fr]">
            <div><label className="label" htmlFor="f-name">Nama shift</label><input id="f-name" className="input" maxLength={30} value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div><label className="label" htmlFor="f-start">Mulai</label><input id="f-start" type="time" className="input" value={hours[0]} onChange={(e) => setHours([e.target.value, hours[1]!])} /></div>
            <div><label className="label" htmlFor="f-end">Selesai</label><input id="f-end" type="time" className="input" value={hours[1]} onChange={(e) => setHours([hours[0]!, e.target.value])} /></div>
          </div>
        )}
        <FieldError id="f-err">{error}</FieldError>
        <button className="btn-primary" disabled={busy}>
          {busy ? "Menyimpan..." : picked.length && days.length ? `Simpan ${picked.length * days.length} jadwal${days.length > 1 ? "" : `, ${formatDateKey(from)}`}` : "Simpan jadwal"}
        </button>
      </form>
    </Modal>
  );
}
