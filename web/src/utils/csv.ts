/** Unduh tabel sebagai CSV yang langsung terbaca di Excel. */
export function downloadCsv(filename: string, rows: (string | number)[][], sep = ",") {
  const cell = (v: string | number) => {
    // Awali dengan ' agar isian dari HP tidak dijalankan Excel sebagai rumus.
    const s = typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v);
    return s.includes(sep) || /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = "\uFEFF" + rows.map((r) => r.map(cell).join(sep)).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
