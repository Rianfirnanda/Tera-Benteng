import { useEffect, useState, type ReactNode } from "react";
import { useStorageUrl } from "../lib/hooks/useStorageUrl";
import type { Division, VerificationStatus } from "../lib/types";
import Icon, { type IconName } from "./Icon";

export type Tone = "success" | "warning" | "danger" | "primary" | "secondary" | "neutral";

const CHIP_BASE =
  "inline-flex max-w-full shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold leading-[14px]";

const CHIP_CLASSES: Record<Tone, string> = {
  success: `${CHIP_BASE} bg-success-container text-success-text`,
  warning: `${CHIP_BASE} bg-warning-container text-warning-text`,
  danger: `${CHIP_BASE} bg-danger-container text-danger-text`,
  primary: `${CHIP_BASE} bg-primary-container text-primary`,
  secondary: `${CHIP_BASE} bg-secondary-container text-secondary-onContainer`,
  neutral: `${CHIP_BASE} bg-surface-2 text-muted`,
};

/** Padanan StatusChip Android: selalu ikon + teks, tidak hanya warna. */
export function StatusChip({ label, icon, tone }: { label: string; icon: IconName; tone: Tone }) {
  return (
    <span className={CHIP_CLASSES[tone]}>
      <Icon name={icon} size={13} className="shrink-0" />
      <span className="truncate">{label}</span>
    </span>
  );
}

/** Padanan VerificationStatusChip Android. */
export function VerificationChip({ status }: { status: VerificationStatus }) {
  if (status === "APPROVED") return <StatusChip label="Diterima" icon="check" tone="success" />;
  if (status === "REJECTED") return <StatusChip label="Diminta ulang" icon="error" tone="danger" />;
  return <StatusChip label="Perlu dicek" icon="schedule" tone="warning" />;
}

export const divisionLabel = (d: Division) => (d === "SECURITY" ? "Security" : "Cleaning");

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
    <div className="flex w-fit max-w-full gap-1 overflow-x-auto rounded bg-surface-high p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={`min-h-[36px] whitespace-nowrap rounded-[6px] px-3 text-sm font-semibold ${
            o.value === value ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export const DIVISION_TABS = [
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
  return (
    <div className="fixed inset-0 z-40 !m-0 grid place-items-center overflow-y-auto bg-ink/50 p-3" role="dialog" aria-label={title}>
      <div className={`my-3 w-full ${wide ? "max-w-2xl" : "max-w-md"} rounded-lg bg-surface`}>
        <div className="flex items-center justify-between gap-3 border-b border-outline px-5 py-3">
          <h2 className="text-lg">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Tutup" className="grid h-10 w-10 place-items-center rounded hover:bg-surface-2">
            <Icon name="close" size={20} />
          </button>
        </div>
        <div className="space-y-4 p-5">{children}</div>
      </div>
    </div>
  );
}

/** Foto bukti; klik untuk memperbesar. */
export function Photo({ path, alt, className = "h-64" }: { path?: string | null; alt: string; className?: string }) {
  const { url, loading, error } = useStorageUrl(path);
  const [zoom, setZoom] = useState(false);
  if (!url) {
    return (
      <div className={`grid w-full place-items-center rounded-md bg-surface-2 px-4 text-center text-sm text-muted ${className}`}>
        {loading ? "Memuat foto..." : error ? "Foto tidak dapat dimuat" : "Tidak ada foto"}
      </div>
    );
  }
  return (
    <>
      <button type="button" onClick={() => setZoom(true)} className="block w-full" title="Perbesar">
        <img src={url} alt={alt} className={`w-full rounded-md bg-surface-2 object-contain ${className}`} />
      </button>
      {zoom && (
        <button
          type="button"
          onClick={() => setZoom(false)}
          aria-label="Tutup foto"
          className="fixed inset-0 z-50 !m-0 grid cursor-zoom-out place-items-center bg-ink/90 p-4"
        >
          <img src={url} alt={alt} className="max-h-[94vh] max-w-full object-contain" />
        </button>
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

