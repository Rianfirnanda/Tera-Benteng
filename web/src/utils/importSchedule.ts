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

const WEEKDAY_PREFIX = /^(?:senin|selasa|rabu|kamis|jum'?at|sabtu|minggu|sen|sel|rab|kam|jum|sab|min|mon|tue|wed|thu|fri|sat|sun)[,.\s]+/i;
const MONTH_MAP: [RegExp, number][] = [
  [/^jan/i, 1], [/^feb/i, 2], [/^mar/i, 3], [/^apr/i, 4],
  [/^(?:mei|may)/i, 5], [/^jun/i, 6], [/^jul/i, 7], [/^(?:ag|aug)/i, 8],
  [/^sep/i, 9], [/^(?:okt|oct)/i, 10], [/^nov/i, 11], [/^(?:des|dec)/i, 12],
];

function parseNamedMonth(text: string): string | null {
  const m = /^(\d{1,2})[\s.-]+([A-Za-z]{3,})[\s.-]+(\d{4})$/.exec(text.trim());
  if (!m) return null;
  const month = MONTH_MAP.find(([re]) => re.test(m[2]!))?.[1];
  return month ? `${m[3]}-${String(month).padStart(2, "0")}-${m[1]!.padStart(2, "0")}` : null;
}

/** "Sen 2027-01-04", "2027-01-01", "1/1/2027", "01 Jan 2027", "01-May-2027", atau "01 Jan" dengan tahun dari luar. */
export function readDay(text: string, year: string): string | null {
  const cleaned = text.trim().replace(WEEKDAY_PREFIX, "").trim();
  if (!cleaned) return null;
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(cleaned);
  const slash4 = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(cleaned);
  const slash2 = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2})$/.exec(cleaned);
  const key = iso
    ? `${iso[1]}-${iso[2]!.padStart(2, "0")}-${iso[3]!.padStart(2, "0")}`
    : slash4
      ? `${slash4[3]}-${slash4[2]!.padStart(2, "0")}-${slash4[1]!.padStart(2, "0")}`
      : slash2
        ? `20${slash2[3]}-${slash2[2]!.padStart(2, "0")}-${slash2[1]!.padStart(2, "0")}`
        : normalizeDateLabel(cleaned)
          ?? parseNamedMonth(cleaned)
          ?? normalizeDateLabel(`${cleaned} ${year}`)
          ?? parseNamedMonth(`${cleaned} ${year}`);
  // Menolak tanggal yang tidak ada, misalnya 31 Februari.
  return key && !Number.isNaN(Date.parse(key)) && addDaysKey(key, 0) === key ? key : null;
}

const TIME_RE = /(\d{1,2})[.:](\d{2})\s*(?:-|–|s\/d)\s*(\d{1,2})[.:](\d{2})/;

function resolveShiftCell(raw: string, types: ShiftType[]): { shiftName: string; timeRange: string } | null {
  const clean = raw.replace(/^'/, "").trim();
  if (!clean || /^[-–—]+$/.test(clean)) return null;
  if (/^(?:libur|off)$/i.test(clean)) return { shiftName: OFF, timeRange: OFF };

  const norm = clean.toLowerCase().replace(/\s+/g, " ");
  const byName = types.find((t) => {
    const full = t.name.trim().toLowerCase();
    const short = full.replace(/^shift\s+/i, "");
    return norm === full || norm === short;
  });
  if (byName) return { shiftName: byName.name, timeRange: byName.timeRange };

  // Kompatibilitas label lama "Shift Siang" / "Siang" bila hanya ada "Shift Sore".
  if (/^(?:shift\s+)?siang$/i.test(norm)) {
    const sore = types.find((t) => /sore/i.test(t.name));
    if (sore) return { shiftName: sore.name, timeRange: sore.timeRange };
  }

  const m = TIME_RE.exec(clean);
  if (m) {
    const timeRange = makeRange(`${m[1]!.padStart(2, "0")}:${m[2]}`, `${m[3]!.padStart(2, "0")}:${m[4]}`);
    const label = clean.slice(0, m.index).replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").trim();
    const known = types.find((t) => t.timeRange === timeRange)?.name;
    return { timeRange, shiftName: known ?? (/^shift/i.test(label) ? label : `Shift ${label || "Khusus"}`).slice(0, 40) };
  }
  return null;
}

/**
 * Mendukung dua format:
 * 1. Format Ekspor Jadwal (matriks): baris = petugas, kolom = tanggal (mis. "Nama Petugas", "Unit", "Sen 2027-01-04", ...).
 * 2. Format vertikal lama: satu baris per tanggal, satu kolom per shift dengan jamnya.
 */
export function parseSchedule(text: string, year: string, types: ShiftType[]): Parsed {
  const table = readTable(text);
  const problems: string[] = [];

  // 1. Cek format Ekspor Jadwal (header punya kolom "Nama" + minimal satu kolom tanggal).
  const matrixHeadAt = table.findIndex((r) => {
    const nameIdx = r.findIndex((c) => /nama/i.test(c));
    return nameIdx >= 0 && r.some((c, i) => i !== nameIdx && readDay(c, year) !== null);
  });
  if (matrixHeadAt >= 0) {
    const head = table[matrixHeadAt]!;
    const nameAt = head.findIndex((c) => /nama/i.test(c));
    const dateCols = head.flatMap((title, at) => {
      if (at === nameAt || /^(?:no|unit|divisi|bagian)$/i.test(title.trim()) || !title.trim()) return [];
      const day = readDay(title, year);
      if (!day) {
        problems.push(`Kolom "${title}" dilewati karena bukan tanggal yang valid.`);
        return [];
      }
      return [{ at, day }];
    });
    const rows: ImportRow[] = [];
    const seen = new Map<string, string>();
    for (const r of table.slice(matrixHeadAt + 1)) {
      const name = (r[nameAt] ?? "").replace(/^'/, "").trim();
      if (!name || /^[-–—]+$/.test(name)) continue;
      for (const col of dateCols) {
        const raw = (r[col.at] ?? "").trim();
        const cleaned = raw.replace(/^'/, "").trim();
        if (!cleaned || /^[-–—]+$/.test(cleaned)) continue;
        const shift = resolveShiftCell(raw, types);
        if (!shift) {
          problems.push(`Shift "${cleaned}" (${name}, ${col.day}) tidak dikenali.`);
          continue;
        }
        const key = `${name.toLowerCase()}|${col.day}`;
        if (seen.has(key)) { problems.push(`${name} muncul dua kali pada ${col.day}.`); continue; }
        seen.set(key, name);
        rows.push({ day: col.day, name, shiftName: shift.shiftName, timeRange: shift.timeRange });
      }
    }
    return { rows, names: [...new Set(rows.map((r) => r.name))].sort(), problems: [...new Set(problems)] };
  }

  // 2. Fallback format vertikal lama (baris = tanggal, kolom = shift + jam).
  const headAt = table.findIndex((r) => r.some((c) => /tanggal/i.test(c)));
  if (headAt < 0) {
    return {
      rows: [],
      names: [],
      problems: ["Baris judul tidak ditemukan. Gunakan format Ekspor Jadwal (kolom Nama Petugas + kolom tanggal, mis. Sen 2027-01-04) atau kolom Tanggal."],
    };
  }
  const head = table[headAt]!;
  const dayAt = head.findIndex((c) => /tanggal/i.test(c));
  const columns = head.flatMap((title, at) => {
    if (at === dayAt || /^hari$/i.test(title) || !title) return [];
    if (/libur/i.test(title)) return [{ at, shiftName: OFF, timeRange: OFF }];
    const m = TIME_RE.exec(title);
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
