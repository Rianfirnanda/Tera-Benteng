import { useEffect, useId, useRef, useState, type ReactNode } from "react";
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

export function FieldError({ id, children }: { id: string; children?: string | null }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="mt-1 flex items-start gap-1.5 text-sm font-medium text-danger-text">
      <Icon name="error" size={16} className="mt-0.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

/** Placeholder loading statis (tanpa animasi loop) agar tata letak tidak melompat. */
export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  const widths = ["w-2/5", "w-1/2", "w-1/3", "w-3/5"];
  return (
    <div role="status" aria-label="Memuat data" className="divide-y divide-outline-variant">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="row flex items-center justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-2">
            <div className={`h-4 rounded bg-surface-2 ${widths[i % widths.length]}`} />
            <div className="h-3 w-1/4 rounded bg-surface-2" />
          </div>
          <div className="h-5 w-20 shrink-0 rounded bg-surface-2" />
        </div>
      ))}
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
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const el = ref.current;
    const prevFocus = document.activeElement as HTMLElement | null;
    if (el && !el.open) el.showModal();
    return () => {
      if (el?.open) el.close();
      prevFocus?.focus?.();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onCloseRef.current();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onCloseRef.current();
      }}
      className={`tb-dialog m-auto max-h-[calc(100dvh-24px)] w-[calc(100%-24px)] ${wide ? "max-w-2xl" : "max-w-md"} overflow-y-auto rounded-lg border border-outline-variant bg-surface p-0 text-ink`}
    >
      <div className="modal-head">
        <h2 id={titleId}>{title}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup"
          className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded hover:bg-ink/10 focus-visible:-outline-offset-2"
        >
          <Icon name="close" size={20} />
        </button>
      </div>
      <div className="space-y-4 p-4 sm:p-5">{children}</div>
    </dialog>
  );
}

/** Dialog konfirmasi pengganti window.confirm agar konsisten dengan tema & aksesibel. */
export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  cancelLabel = "Batal",
  tone = "primary",
  busy = false,
  onConfirm,
  onCancel,
}: {
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "primary" | "danger";
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal title={title} onClose={() => !busy && onCancel()}>
      {description && <p className="text-[15px] leading-6 text-muted">{description}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <button type="button" disabled={busy} onClick={onCancel} className="btn-secondary">
          {cancelLabel}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onConfirm}
          className={tone === "danger" ? "btn-danger" : "btn-primary"}
        >
          {busy ? "Memproses..." : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

function PhotoLightbox({ url, alt, onClose }: { url: string; alt: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const el = ref.current;
    const prevFocus = document.activeElement as HTMLElement | null;
    if (el && !el.open) el.showModal();
    return () => {
      if (el?.open) el.close();
      prevFocus?.focus?.();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={alt}
      onCancel={(e) => {
        e.preventDefault();
        onCloseRef.current();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onCloseRef.current();
      }}
      className="tb-lightbox m-auto max-h-dvh w-full max-w-none overflow-visible border-0 bg-transparent p-4"
    >
      <div className="relative flex min-h-[calc(100dvh-32px)] flex-col items-center justify-center" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup foto"
          className="fixed right-4 top-4 z-10 grid min-h-[44px] min-w-[44px] cursor-pointer place-items-center rounded bg-surface text-ink hover:bg-surface-2 focus-visible:outline-white"
        >
          <Icon name="close" size={20} />
        </button>
        <img src={url} alt={alt} className="max-h-[90dvh] max-w-full rounded object-contain" />
      </div>
    </dialog>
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
      <button type="button" onClick={() => setZoom(true)} className={`cursor-zoom-in ${hug ? "block max-w-full" : "block w-full"}`} aria-label={`Perbesar foto ${alt}`}>
        <img src={url} alt={alt} className={`rounded-md object-contain ${hug ? "w-auto max-w-full" : "w-full bg-surface-2"} ${className}`} />
      </button>
      {zoom && <PhotoLightbox url={url} alt={alt} onClose={() => setZoom(false)} />}
    </>
  );
}

/** Logo 3D Master TERA Benteng — ukuran minimum digital 32px, object-contain, ruang bebas opsional 1/4 lebar. */
export function AppLogo({ size = 36, clearSpace = false }: { size?: number; clearSpace?: boolean }) {
  const safeSize = Math.max(size, 32);
  const pad = clearSpace ? Math.round(safeSize * 0.25) : 0;
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center"
      style={pad > 0 ? { padding: pad } : undefined}
    >
      <img
        src="/logo-tera-3d.png"
        alt="Logo TERA Benteng"
        style={{ height: safeSize, width: safeSize }}
        className="shrink-0 object-contain"
      />
    </span>
  );
}

/** Logo resmi Badan Pusat Statistik (BPS) — transparan SVG, object-contain. */
export function BpsLogo({ size = 36, clearSpace = false }: { size?: number; clearSpace?: boolean }) {
  const safeSize = Math.max(size, 32);
  const pad = clearSpace ? Math.round(safeSize * 0.25) : 0;
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center"
      style={pad > 0 ? { padding: pad } : undefined}
    >
      <img
        src="/bps-logo.svg"
        alt="Logo BPS Kabupaten Bengkulu Tengah"
        style={{ height: safeSize, width: "auto" }}
        className="shrink-0 object-contain"
      />
    </span>
  );
}

/** Pasangan Co-Branding resmi: Logo BPS Kab. Bengkulu Tengah berdampingan Logo 3D TERA Benteng. */
export function CoBrandLogos({ size = 34, darkBg = false }: { size?: number; darkBg?: boolean }) {
  const safeSize = Math.max(size, 32);
  const pad = Math.round(safeSize * 0.25);
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-md ${
        darkBg ? "bg-white/95 shadow-sm" : "bg-surface"
      }`}
      style={{ padding: `${Math.max(4, Math.round(pad * 0.65))}px ${pad}px`, gap: pad }}
    >
      <img
        src="/bps-logo.svg"
        alt="Logo BPS Kabupaten Bengkulu Tengah"
        style={{ height: safeSize, width: "auto" }}
        className="shrink-0 object-contain"
      />
      <span
        aria-hidden="true"
        className="h-6 w-px shrink-0 bg-outline"
      />
      <img
        src="/logo-tera-3d.png"
        alt="Logo TERA Benteng"
        style={{ height: safeSize, width: safeSize }}
        className="shrink-0 object-contain"
      />
    </span>
  );
}

