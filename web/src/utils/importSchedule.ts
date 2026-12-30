import type { Division } from "../lib/types";
import { addDaysKey, normalizeDateLabel } from "./date";
import { OFF, hoursOf, makeRange, type ShiftType } from "./shift";

export interface ImportRow { day: string; name: string; shiftName: string; timeRange: string }
export interface Parsed { rows: ImportRow[]; names: string[]; problems: string[] }

/** Tabel dari Excel (tab), CSV koma, atau CSV titik koma. Isi sel boleh diapit tanda kutip. */
export function readTable(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const first = clean.split("\n", 1)[0]!;
  const sep = first.includes("\t") ? "\t" : (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ";" : ",";
  const out: string[][] = [[]];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i]!;
    if (quoted) {
      if (c === '"' && clean[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell.trim() === "") { quoted = true; cell = ""; }
    else if (c === sep || c === "\n") {
      out[out.length - 1]!.push(cell.trim());
      cell = "";
      if (c === "\n") out.push([]);
    } else cell += c;
  }
  out[out.length - 1]!.push(cell.trim());
  return out.filter((r) => r.some(Boolean));
}

/** "2027-01-01", "1/1/2027", "01 Jan 2027", atau "01 Jan" dengan tahun dari luar. */
export function readDay(text: string, year: string): string | null {
  const slash = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(text.trim());
  const key = slash ? `${slash[3]}-${slash[2]!.padStart(2, "0")}-${slash[1]!.padStart(2, "0")}` : normalizeDateLabel(text) ?? normalizeDateLabel(`${text.trim()} ${year}`);
  // Menolak tanggal yang tidak ada, misalnya 31 Februari.
  return key && !Number.isNaN(Date.parse(key)) && addDaysKey(key, 0) === key ? key : null;
}

/** Satu baris per tanggal, satu kolom per shift. Jamnya dibaca dari judul kolom, misalnya "Malam 16.00-08.00". */
export function parseSchedule(text: string, year: string, types: ShiftType[]): Parsed {
  const table = readTable(text);
  const problems: string[] = [];
  const headAt = table.findIndex((r) => r.some((c) => /tanggal/i.test(c)));
  if (headAt < 0) return { rows: [], names: [], problems: ["Baris judul tidak ditemukan. Harus ada kolom Tanggal."] };
  const head = table[headAt]!;
  const dayAt = head.findIndex((c) => /tanggal/i.test(c));
  const columns = head.flatMap((title, at) => {
    if (at === dayAt || /^hari$/i.test(title) || !title) return [];
    if (/libur/i.test(title)) return [{ at, shiftName: OFF, timeRange: OFF }];
    const m = /(\d{1,2})[.:](\d{2})\s*(?:-|–|s\/d)\s*(\d{1,2})[.:](\d{2})/.exec(title);
    if (!m) { problems.push(`Kolom "${title}" dilewati karena tidak ada jamnya.`); return []; }
    const timeRange = makeRange(`${m[1]!.padStart(2, "0")}:${m[2]}`, `${m[3]!.padStart(2, "0")}:${m[4]}`);
    const label = title.slice(0, m.index).replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").trim();
    const known = types.find((t) => t.timeRange === timeRange)?.name;
    return [{ at, timeRange, shiftName: known ?? (/^shift/i.test(label) ? label : `Shift ${label || "Khusus"}`).slice(0, 40) }];
  });
  const rows: ImportRow[] = [];
  const seen = new Map<string, string>();
  for (const r of table.slice(headAt + 1)) {
    const day = readDay(r[dayAt] ?? "", year);
    if (!day) { if (r[dayAt]) problems.push(`Tanggal "${r[dayAt]}" tidak dikenali.`); continue; }
    for (const c of columns)
      for (const name of (r[c.at] ?? "").split(/[,;/&]/).map((n) => n.trim()).filter((n) => n && n !== "-")) {
        const key = `${name.toLowerCase()}|${day}`;
        if (seen.has(key)) { problems.push(`${name} muncul dua kali pada ${day}.`); continue; }
        seen.set(key, name);
        rows.push({ day, name, shiftName: c.shiftName, timeRange: c.timeRange });
      }
  }
  return { rows, names: [...new Set(rows.map((r) => r.name))].sort(), problems: [...new Set(problems)] };
}

/** Akun yang namanya paling cocok; kosong bila tidak ada atau lebih dari satu. */
export function guessAccount(name: string, people: { id: string; nama: string; divisi: Division }[]): string {
  const words = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const want = words(name);
  const exact = people.filter((p) => p.nama.trim().toLowerCase() === name.trim().toLowerCase());
  const hit = exact.length ? exact : people.filter((p) => want.every((w) => words(p.nama).includes(w)));
  return hit.length === 1 ? hit[0]!.id : "";
}

const span = (r: ImportRow): [number, number] | null => {
  const h = hoursOf(r.timeRange);
  if (!h) return null;
  const from = Date.parse(`${r.day}T${h[0]}:00Z`);
  const to = Date.parse(`${r.day}T${h[1]}:00Z`);
  return [from, to <= from ? to + 86_400_000 : to];
};

/** Berapa kali seseorang langsung masuk shift berikutnya tanpa jeda, dan jam terbanyaknya dalam seminggu (Senin–Minggu). */
export function workload(rows: ImportRow[]) {
  const spans = rows.map(span).filter((s): s is [number, number] => s !== null).sort((a, b) => a[0] - b[0]);
  const weeks = new Map<number, number>();
  for (const [from, to] of spans) {
    const week = Math.floor((from / 86_400_000 + 3) / 7);
    weeks.set(week, (weeks.get(week) ?? 0) + (to - from) / 3_600_000);
  }
  return { back: spans.filter((s, i) => i > 0 && s[0] <= spans[i - 1]![1]).length, hours: Math.max(0, ...weeks.values()) };
}
