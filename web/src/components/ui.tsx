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

/** Badge divisi: Cleaning pakai primary (#1E4B8F), Security pakai secondary (#2B7A8C). */
export function DivisionChip({ division }: { division: Division }) {
  if (division === "SECURITY") {
    return <StatusChip label="Security" icon="shield" tone="secondary" />;
  }
  return <StatusChip label="Cleaning" icon="sparkle" tone="primary" />;
}

/** Padanan VerificationStatusChip Android. */
export function VerificationChip({ status }: { status: VerificationStatus }) {
  if (status === "APPROVED") return <StatusChip label="Disetujui" icon="check" tone="success" />;
  if (status === "REJECTED") return <StatusChip label="Ditolak" icon="error" tone="danger" />;
  return <StatusChip label="Menunggu audit" icon="schedule" tone="warning" />;
}

/** Padanan SectionHeader Android. */
export function SectionHeader({ title, right }: { title: string; right?: React.ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
      <h2 className="min-w-0 break-words">{title}</h2>
      {right && <div className="shrink-0">{right}</div>}
    </div>
  );
}

/** Padanan FlatProgressBar Android (8dp, kapsul). */
export function FlatProgressBar({ value, tone = "success" }: { value: number; tone?: "success" | "primary" | "danger" }) {
  const pct = Math.max(0, Math.min(100, value));
  const bar = tone === "primary" ? "bg-primary" : tone === "danger" ? "bg-danger" : "bg-success";
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={pct}>
      <div className={`h-full rounded-full ${bar}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Padanan BrandMark Android: logo dengan sudut 24% dari ukuran. */
export function BrandMark({ size = 36 }: { size?: number }) {
  return (
    <div className="shrink-0 overflow-hidden" style={{ width: size, height: size, borderRadius: size * 0.24 }}>
      <img
        src="/logo.jpg"
        alt="Logo Tera Benteng"
        className="h-full w-full object-cover"
        style={{ transform: "scale(1.42)" }}
      />
    </div>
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

export function Initials({ name, size = 40 }: { name?: string; size?: number }) {
  const text = (name ?? "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]!.toUpperCase())
    .join("");
  return (
    <div
      className="grid shrink-0 place-items-center rounded-full bg-primary-container text-sm font-semibold text-primary"
      style={{ width: size, height: size }}
    >
      {text || "?"}
    </div>
  );
}
