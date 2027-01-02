import { useMemo, useState } from "react";
import { collection, doc, getDocs, query, serverTimestamp, where, writeBatch } from "firebase/firestore";
import { errorText } from "../lib/errors";
import { db } from "../lib/firebase";
import { notify } from "../lib/toast";
import { COLLECTIONS, type UserProfileDoc, type WithId } from "../lib/types";
import { downloadCsv } from "../utils/csv";
import { addDaysKey, formatDateKey, toDateKey, weekdayOf } from "../utils/date";
import { guessAccount, parseSchedule, workload } from "../utils/importSchedule";
import { OFF, shortRange, type ShiftType } from "../utils/shift";
import Icon from "./Icon";
import { Modal, Notice, divisionLabel } from "./ui";

const DAY_SHORT = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const EXAMPLE = [
  "Nama Petugas\tUnit\tSen 2027-01-04\tSel 2027-01-05\tRab 2027-01-06",
  "Budi\tSecurity\tShift Pagi\tShift Sore\tLibur",
  "Siti\tCleaning Service\tShift Pagi\tShift Pagi\tShift Pagi",
].join("\n");

/** Memasukkan jadwal dari tabel Excel atau CSV (sama dengan format Ekspor Jadwal). Jadwal lama orang yang sama pada tanggal yang sama diganti. */
export default function ScheduleImport({ officers, types, year, days: templateDays, onClose, onDone }: {
  officers: WithId<UserProfileDoc>[];
  types: ShiftType[];
  year: string;
  days?: string[];
  onClose: () => void;
  onDone: (firstDay: string) => void;
}) {
  const [text, setText] = useState("");
  const [ofYear, setOfYear] = useState(year);
  const [choice, setChoice] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsed = useMemo(() => (text.trim() ? parseSchedule(text, ofYear, types) : null), [text, ofYear, types]);
  const people = useMemo(() => [...officers].sort((a, b) => a.nama.localeCompare(b.nama)), [officers]);
  const accountOf = (name: string) => choice[name] ?? guessAccount(name, people);
  const used = parsed ? parsed.names.map(accountOf).filter(Boolean) : [];
  const twice = new Set(used).size !== used.length;
  const ready = parsed ? parsed.rows.filter((r) => accountOf(r.name)) : [];
  const days = [...new Set(ready.map((r) => r.day))].sort();
  const shiftNames = useMemo(
    () => [...new Set([...types.map((t) => t.name), OFF])],
    [types],
  );

  function handleDownloadTemplate() {
    const start = templateDays?.length ? templateDays[0]! : toDateKey();
    const cols = templateDays?.length ? templateDays : Array.from({ length: 7 }, (_, i) => addDaysKey(start, i));
    const header = ["Nama Petugas", "Unit", ...cols.map((d) => `${DAY_SHORT[weekdayOf(d)]} ${d}`)];
    const sample = people[0];
    const sampleUnit = sample ? divisionLabel(sample.divisi) : "Security";
    const preferredShift =
      types.find((t) => t.name !== OFF && (sample ? t.name.toLowerCase().includes(sample.divisi === "SECURITY" ? "security" : "cleaning") : true))?.name
      ?? types.find((t) => t.name !== OFF)?.name
      ?? "Shift Pagi";
    const exampleRow = [
      sample?.nama ?? "Budi",
      sampleUnit,
      ...cols.map((_, i) => (i === cols.length - 1 ? OFF : preferredShift)),
    ];
    downloadCsv(`template-jadwal-${cols[0]}-sd-${cols[cols.length - 1]}.csv`, [header, exampleRow], ";");
  }

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const first = days[0]!;
      const old = (await getDocs(query(collection(db, COLLECTIONS.shiftSchedules), where("dateLabel", ">=", first), where("dateLabel", "<=", days[days.length - 1]!)))).docs;
      const ids = new Set(used);
      // Per tanggal, supaya jadwal lama dan penggantinya selalu tersimpan bersama walau dibagi beberapa kiriman.
      let batch = writeBatch(db);
      let size = 0;
      for (const day of days) {
        const gone = old.filter((d) => d.get("dateLabel") === day && ids.has(d.get("userId")));
        const added = ready.filter((r) => r.day === day);
        if (size > 0 && size + gone.length + added.length > 400) { await batch.commit(); batch = writeBatch(db); size = 0; }
        gone.forEach((d) => batch.delete(d.ref));
        for (const r of added) {
          const o = people.find((p) => p.id === accountOf(r.name))!;
          batch.set(doc(collection(db, COLLECTIONS.shiftSchedules)), {
            userId: o.id, dayLabel: formatDateKey(day, { weekday: "long", day: undefined, month: undefined }), dateLabel: day, timeRange: r.timeRange,
            shiftName: r.shiftName, division: o.divisi, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
          });
        }
        size += gone.length + added.length;
      }
      await batch.commit();
      notify(`${ready.length} jadwal disimpan.`);
      onDone(first);
    } catch (e) {
      setError(errorText(e, "Jadwal gagal disimpan. Coba lagi."));
      setBusy(false);
    }
  }

  return (
    <Modal title="Impor jadwal" onClose={onClose} wide>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-outline-variant bg-surface-2 px-3 py-2.5 text-[13px]">
          <p className="text-muted">
            Format impor sama dengan hasil <strong className="text-shell">Ekspor Jadwal (Excel/CSV)</strong>.
          </p>
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="btn-secondary btn-sm !min-h-[34px] whitespace-nowrap"
          >
            <Icon name="download" size={15} />
            Unduh Template CSV
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-[1fr_110px]">
          <div><label className="label" htmlFor="i-file">Berkas CSV</label>
            <input id="i-file" type="file" accept=".csv,.tsv,.txt,text/csv" className="input py-2" onChange={(e) => { const f = e.target.files?.[0]; if (f) void f.text().then((t) => { setChoice({}); setText(t); }); }} />
          </div>
          {/* Ditanyakan hanya bila tanggal di tabel tidak menyebut tahun. */}
          {!/\b20\d{2}\b/.test(text) && <div><label className="label" htmlFor="i-year">Tahun</label><input id="i-year" inputMode="numeric" maxLength={4} className="input tabular-nums" value={ofYear} onChange={(e) => setOfYear(e.target.value.replace(/\D/g, ""))} /></div>}
        </div>
        <div><label className="label" htmlFor="i-text">Atau tempel tabel dari Excel</label>
          <textarea id="i-text" rows={6} spellCheck={false} placeholder={EXAMPLE} className="input whitespace-pre overflow-x-auto text-[13px]" value={text} onChange={(e) => setText(e.target.value)} />
          <p className="mt-1.5 text-[12px] text-muted">
            Jenis shift dikenali: <span className="font-medium text-shell">{shiftNames.join(", ")}</span> (atau tulis jamnya langsung, mis. <code className="rounded bg-surface-2 px-1">Malam 16.00-08.00</code>).
          </p>
        </div>
        {parsed?.problems.map((p) => <Notice key={p} tone="warning">{p}</Notice>)}
        {parsed && parsed.names.length > 0 && (
          <div>
            <h3 className="label">Pasangkan nama dengan akun</h3>
            <ul className="divide-y divide-outline-variant rounded border border-outline-variant">
              {parsed.names.map((name) => {
                const mine = parsed.rows.filter((r) => r.name === name);
                const load = workload(mine);
                const kinds = [...new Set(mine.map((r) => r.shiftName))];
                return (
                  <li key={name} className="grid gap-2 px-3 py-2.5 sm:grid-cols-[1fr_240px] sm:items-center">
                    <div className="min-w-0 text-sm">
                      <p className="font-semibold">{name}</p>
                      <p className="text-muted">{kinds.map((k) => `${k} ${mine.filter((r) => r.shiftName === k).length}`).join(", ")}</p>
                      <p className={load.back > 0 ? "text-warning-text" : "text-muted"}>Terbanyak {load.hours} jam seminggu{load.back > 0 && `, ${load.back} kali langsung lanjut shift tanpa jeda`}</p>
                    </div>
                    <select aria-label={`Akun untuk ${name}`} className="input" value={accountOf(name)} onChange={(e) => setChoice({ ...choice, [name]: e.target.value })}>
                      <option value="">Lewati, belum punya akun</option>
                      {people.map((p) => <option key={p.id} value={p.id}>{p.nama} ({p.divisi === "SECURITY" ? "Security" : "Cleaning"})</option>)}
                    </select>
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 text-sm text-muted">{[...new Map(parsed.rows.map((r) => [r.shiftName, r.timeRange])).entries()].filter(([, t]) => t !== "Libur").map(([n, t]) => `${n} ${shortRange(t)}`).join(", ")}</p>
          </div>
        )}
        {twice && <Notice tone="danger">Satu akun dipakai untuk dua nama. Pilih akun yang berbeda.</Notice>}
        {error && <Notice tone="danger">{error}</Notice>}
        <button type="button" className="btn-primary" disabled={busy || twice || ready.length === 0} onClick={() => void save()}>
          {busy ? "Menyimpan..." : ready.length ? `Simpan ${ready.length} jadwal, ${formatDateKey(days[0]!, { weekday: undefined })} sampai ${formatDateKey(days[days.length - 1]!, { weekday: undefined, year: "numeric" })}` : "Simpan jadwal"}
        </button>
      </div>
    </Modal>
  );
}
