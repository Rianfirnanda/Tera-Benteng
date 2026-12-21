import type { ReactNode } from "react";
import { FlatProgressBar } from "./ui";
import Icon, { type IconName } from "./Icon";

/** Padanan MetricCell/FlatCard Android: kartu datar, angka tabular, tanpa bayangan. */
export default function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "default",
  progress,
}: {
  label: string;
  value: string | number;
  hint?: ReactNode;
  icon?: IconName;
  tone?: "default" | "danger" | "success" | "warning";
  progress?: number;
}) {
  const color =
    tone === "danger"
      ? "text-danger-text"
      : tone === "success"
        ? "text-success-text"
        : tone === "warning"
          ? "text-warning-text"
          : "text-ink";
  const iconBg =
    tone === "danger"
      ? "bg-danger-container text-danger-text"
      : tone === "success"
        ? "bg-success-container text-success-text"
        : tone === "warning"
          ? "bg-warning-container text-warning-text"
          : "bg-primary-container text-primary";
  return (
    <div className="card">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-medium text-muted">{label}</div>
          <div className={`mt-1 text-[28px] font-semibold leading-8 tracking-display tabular-nums ${color}`}>
            {value}
          </div>
        </div>
        {icon && (
          <div className={`grid h-9 w-9 shrink-0 place-items-center rounded ${iconBg}`}>
            <Icon name={icon} />
          </div>
        )}
      </div>
      {progress !== undefined && (
        <div className="mt-3">
          <FlatProgressBar value={progress} tone={tone === "danger" ? "danger" : "success"} />
        </div>
      )}
      {hint && <div className="mt-2 text-xs text-muted">{hint}</div>}
    </div>
  );
}
