type Corner = readonly (readonly [number, number])[];

/** Satu pojok diputar empat kali menjadi denah utuh. */
const fort = (corner: Corner) =>
  `M${[0, 1, 2, 3]
    .flatMap((turn) => corner.map(([x, y]) => [[x, y], [-y, x], [-x, -y], [y, -x]][turn]!.join(" ")))
    .join("L")}Z`;

/** Denah benteng berpojok empat: bentuk dasar tema Tera. */
const FORT_PATH = fort([[30, -56], [40, -78], [100, -100], [78, -40], [56, -30]]);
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

/** Denah benteng untuk bidang gelap: tembok, parit yang sejajar tembok, dan empat ravelin di luarnya. */
export function FortPlan({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="-160 -160 320 320" aria-hidden="true" className={className} strokeLinejoin="miter">
      {/* Garis sejajar dibuat dari goresan tebal yang ditimpa warna latar. */}
      {[32, 18].map((away) => (
        <g key={away} fill="none">
          <path d={FORT_PATH} stroke="currentColor" strokeWidth={away * 2 + 0.7} />
          <path d={FORT_PATH} strokeWidth={away * 2 - 0.7} className="stroke-shell" />
        </g>
      ))}
      <path d={FORT_PATH} stroke="currentColor" strokeWidth={1.6} className="fill-shell" />
      <g fill="none" stroke="currentColor" strokeWidth={0.7}>
        <path d={FORT_PATH} transform="scale(0.52)" />
        <path d="M-13-13H13V13H-13Z" />
        {[0, 90, 180, 270].map((deg) => <path key={deg} d="M-26-100 0-138 26-100Z" className="fill-shell" transform={`rotate(${deg})`} />)}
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
