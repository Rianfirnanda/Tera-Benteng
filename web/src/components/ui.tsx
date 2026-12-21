import type { Division, VerificationStatus } from "../lib/types";
import Icon, { type IconName } from "./Icon";

export type Tone = "success" | "warning" | "danger" | "primary" | "secondary" | "neutral";

/** Padanan StatusChip Android: selalu ikon + teks, tidak hanya warna. */
export function StatusChip({ label, icon, tone }: { label: string; icon: IconName; tone: Tone }) {
  return (
    <span className={`chip-${tone}`}>
      <Icon name={icon} size={14} />
      {label}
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
    <div className="mb-3 flex items-center justify-between gap-2">
      <h2>{title}</h2>
      {right}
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
