import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useStorageUrl } from "../lib/hooks/useStorageUrl";
import type { Division, VerificationStatus } from "../lib/types";
import Icon, { type IconName } from "./Icon";

export type Tone = "success" | "warning" | "danger" | "primary" | "neutral";

const STATUS: Record<Tone, string> = {
  success: "status status-success",
  warning: "status status-warning",
  danger: "status status-danger",
  primary: "status status-primary",
  neutral: "status status-neutral",
};

/** Selalu ikon + teks, tidak hanya warna. */
export function StatusChip({ label, icon, tone }: { label: string; icon: IconName; tone: Tone }) {
  return (
    <span className={STATUS[tone]}>
      <Icon name={icon} size={16} className="shrink-0" />
      <span className="truncate">{label}</span>
    </span>
  );
}

export function VerificationChip({ status }: { status: VerificationStatus }) {
  if (status === "APPROVED") return <StatusChip label="Diterima" icon="check" tone="success" />;
  if (status === "REJECTED") return <StatusChip label="Diminta ulang" icon="error" tone="danger" />;
  return <StatusChip label="Perlu dicek" icon="schedule" tone="warning" />;
}

export const divisionLabel = (d: Division) => (d === "SECURITY" ? "Security" : "Cleaning");

/** Baris nomor kolom (1) (2) (3) seperti tabel publikasi BPS; hanya tampil di tema BPS. */
export function ColNumbers({ n }: { n: number }) {
  return (
    <tr className="col-no" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => <th key={i}>({i + 1})</th>)}
    </tr>
  );
}

/** Asal data di bawah tabel; hanya tampil di tema BPS. */
export const Source = ({ children }: { children: ReactNode }) => <p className="source">Sumber: {children}</p>;

export const Tricolor = ({ className = "" }: { className?: string }) => (
  <div className={`tricolor ${className}`} aria-hidden="true"><i /><i /><i /></div>
);

/** Judul halaman + tombol aksi di kanan. */
export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1>{title}</h1>
      {children && <div className="no-print flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function Notice({ tone, children }: { tone: "success" | "danger" | "warning"; children: ReactNode }) {
  const cls = {
    success: "bg-success-container text-success-text",
    danger: "bg-danger-container text-danger-text",
    warning: "bg-warning-container text-warning-text",
  }[tone];
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={`rounded-md px-4 py-3 text-sm ${cls}`}>
      {children}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="px-4 py-10 text-center text-sm text-muted">{children}</div>;
}

/** Pilihan tunggal berbentuk tab kecil. */
export function Tabs<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: readonly { value: T; label: string }[];
}) {
  return (
    <div className="tabs">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className="tab"
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Saringan unit: tab di laptop, pilihan ringkas di HP. */
export function DivisionFilter({ value, onChange }: { value: "ALL" | Division; onChange: (v: "ALL" | Division) => void }) {
  return (
    <>
      <div className="hidden sm:block"><Tabs value={value} onChange={onChange} options={DIVISION_TABS} /></div>
      <select aria-label="Unit" value={value} onChange={(e) => onChange(e.target.value as "ALL" | Division)} className="input !w-auto shrink-0 sm:hidden">
        {DIVISION_TABS.map((o) => <option key={o.value} value={o.value}>{o.value === "ALL" ? "Semua unit" : o.label}</option>)}
      </select>
    </>
  );
}

const DIVISION_TABS = [
  { value: "ALL", label: "Semua" },
  { value: "CLEANING", label: "Cleaning" },
  { value: "SECURITY", label: "Security" },
] as const;

export function Modal({
  title,
  onClose,
  wide = false,
  children,
}: {
  title: string;
  onClose: () => void;
  wide?: boolean;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink/55 p-3" role="dialog" aria-modal="true" aria-label={title}>
      <div className={`my-3 w-full ${wide ? "max-w-2xl" : "max-w-md"} rounded-lg bg-surface`}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button type="button" onClick={onClose} aria-label="Tutup" className="grid h-11 w-11 place-items-center rounded hover:bg-ink/10">
            <Icon name="close" size={20} />
          </button>
        </div>
        <div className="space-y-4 p-4 sm:p-5">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/** Foto bukti; klik untuk memperbesar. [hug] = selebar fotonya, tanpa bidang kosong di samping. */
export function Photo({ path, alt, className = "h-64", hug = false }: { path?: string | null; alt: string; className?: string; hug?: boolean }) {
  const { url, loading, error } = useStorageUrl(path);
  const [zoom, setZoom] = useState(false);
  if (!url) {
    return (
      <div className={`grid min-h-[128px] w-full place-items-center rounded-md bg-surface-2 px-4 text-center text-sm text-muted ${className}`}>
        {loading ? "Memuat foto..." : error ? "Foto tidak dapat dimuat" : "Tidak ada foto"}
      </div>
    );
  }
  return (
    <>
      <button type="button" onClick={() => setZoom(true)} className={hug ? "block max-w-full" : "block w-full"} title="Perbesar">
        <img src={url} alt={alt} className={`rounded-md object-contain ${hug ? "w-auto max-w-full" : "w-full bg-surface-2"} ${className}`} />
      </button>
      {zoom && createPortal(
        <button
          type="button"
          onClick={() => setZoom(false)}
          aria-label="Tutup foto"
          className="fixed inset-0 z-[60] grid cursor-zoom-out place-items-center bg-ink/90 p-4"
        >
          <img src={url} alt={alt} className="max-h-[94vh] max-w-full object-contain" />
        </button>,
        document.body,
      )}
    </>
  );
}

/** Logo resmi Badan Pusat Statistik (BPS) — transparan SVG. */
export function BpsLogo({ size = 36 }: { size?: number }) {
  return (
    <img
      src="/bps-logo.svg"
      alt="Logo Badan Pusat Statistik"
      style={{ height: size, width: "auto" }}
      className="shrink-0 object-contain"
    />
  );
}

