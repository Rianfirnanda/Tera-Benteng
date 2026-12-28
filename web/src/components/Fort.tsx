type Corner = readonly (readonly [number, number])[];

/** Satu pojok diputar empat kali menjadi denah utuh. */
const fort = (corner: Corner) =>
  `M${[0, 1, 2, 3]
    .flatMap((turn) => corner.map(([x, y]) => [[x, y], [-y, x], [-x, -y], [y, -x]][turn]!.join(" ")))
    .join("L")}Z`;

/** Versi gempal, supaya tetap terbaca di ukuran kecil. */
const SEAL_PATH = fort([[22, -70], [34, -82], [88, -88], [82, -34], [70, -22]]);
export type SealKind = "done" | "waiting" | "redo";

const SEAL: Record<SealKind, { shape: string; sign: string }> = {
  done: { shape: "fill-success", sign: "stroke-white" },
  waiting: { shape: "fill-warning", sign: "stroke-ink" },
  redo: { shape: "fill-surface stroke-danger", sign: "stroke-danger" },
};

/** Cap kecil berbentuk benteng: centang = diterima, titik = perlu dicek, silang = diminta ulang. */
export function Seal({ kind, size = 24, className = "" }: { kind: SealKind; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="-98 -98 196 196" aria-hidden="true" className={`shrink-0 ${className}`}>
      <path d={SEAL_PATH} strokeWidth={16} strokeLinejoin="round" className={SEAL[kind].shape} />
      <g fill="none" strokeWidth={20} strokeLinecap="round" strokeLinejoin="round" className={SEAL[kind].sign}>
        {kind === "done" && <path d="M-34 2-10 26 36-24" />}
        {kind === "waiting" && <circle r={13} />}
        {kind === "redo" && <path d="M-24-24 24 24M24-24-24 24" />}
      </g>
    </svg>
  );
}

export function TeraMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="-90 -90 180 180" aria-hidden="true" className="shrink-0">
      <path d={SEAL_PATH} className="fill-current" />
      <path d="M-34 2-10 26 36-24" fill="none" strokeWidth={19} strokeLinecap="round" strokeLinejoin="round" className="stroke-warning" />
    </svg>
  );
}
