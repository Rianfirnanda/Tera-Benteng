import { useState } from "react";
import type { Division } from "../lib/types";
import { SOP_CLEANING_STEPS, SOP_SECURITY_STEPS } from "../utils/sop";
import Icon from "./Icon";

/**
 * Panel ringkas & collapsible untuk menampilkan SOP 5.1 (Cleaning Service)
 * dan SOP 5.2 (Security) sesuai dokumen Master Blueprint Halaman 4.
 */
export default function SopReferencePanel({
  title = "Ringkasan SOP Operasional Detail (SOP 5.1 & 5.2)",
  defaultOpen = false,
  initialTab = "CLEANING",
}: {
  title?: string;
  defaultOpen?: boolean;
  initialTab?: Division;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [tab, setTab] = useState<Division>(initialTab);
  const rows = tab === "CLEANING" ? SOP_CLEANING_STEPS : SOP_SECURITY_STEPS;

  return (
    <section className="card overflow-hidden !p-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 bg-bps px-4 py-3 text-left text-white transition-opacity hover:opacity-95"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <Icon name="book" size={18} />
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold">{title}</div>
            <div className="truncate text-[11px] text-white/80">
              Standar tahapan, frekuensi, SLA, dan bukti wajib Cleaning Service &amp; Security
            </div>
          </div>
        </div>
        <span className="shrink-0 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold">
          {open ? "Tutup SOP ▲" : "Lihat SOP ▼"}
        </span>
      </button>

      {open && (
        <div className="space-y-3 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTab("CLEANING")}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab === "CLEANING"
                  ? "bg-primary text-white"
                  : "bg-surface-2 text-muted hover:text-ink"
              }`}
            >
              5.1 Cleaning Service (5 Tahapan)
            </button>
            <button
              type="button"
              onClick={() => setTab("SECURITY")}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab === "SECURITY"
                  ? "bg-secondary text-white"
                  : "bg-surface-2 text-muted hover:text-ink"
              }`}
            >
              5.2 Security / Satpam (5 Tahapan)
            </button>
          </div>

          <div className="overflow-x-auto rounded-md border border-outline">
            <table className="table-flat min-w-[680px]">
              <thead>
                <tr>
                  <th className="w-10">No</th>
                  <th className="w-52">Tahapan</th>
                  <th className="w-52">Waktu / Frekuensi</th>
                  <th>Prosedur Standar &amp; Bukti Wajib</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.no} className="hover:bg-canvas/70">
                    <td className="font-semibold tabular-nums text-muted">{r.no}</td>
                    <td className="font-semibold text-ink">{r.tahapan}</td>
                    <td className="text-xs font-medium text-primary">{r.waktu}</td>
                    <td className="text-xs leading-relaxed text-muted">{r.prosedur}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
