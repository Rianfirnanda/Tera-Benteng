import { useEffect, useRef, useState } from "react";

const W = 600;
const H = 200;

/** Bidang tanda tangan. Disimpan sebagai garis, bukan gambar, supaya ringan dan tajam saat dicetak. */
export function SignaturePad({ onChange }: { onChange: (path: string) => void }) {
  const box = useRef<SVGSVGElement>(null);
  const drawing = useRef(false);
  const [path, setPath] = useState("");

  useEffect(() => onChange(path), [path, onChange]);

  const point = (e: React.PointerEvent) => {
    const b = box.current!.getBoundingClientRect();
    const limit = (v: number, max: number) => Math.round(Math.min(max, Math.max(0, v)));
    return `${limit(((e.clientX - b.left) / b.width) * W, W)} ${limit(((e.clientY - b.top) / b.height) * H, H)}`;
  };

  return (
    <div>
      <svg
        ref={box}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="Bidang tanda tangan"
        className="w-full cursor-crosshair touch-none rounded border border-outline bg-white"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drawing.current = true;
          const at = point(e);
          setPath((p) => (p.length > 19000 ? p : `${p}M${at}L${at}`));
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          const at = point(e);
          setPath((p) => (p.length > 19900 || p.endsWith(`L${at}`) ? p : `${p}L${at}`));
        }}
        onPointerUp={() => { drawing.current = false; }}
        onPointerCancel={() => { drawing.current = false; }}
      >
        <line x1="40" x2="560" y1="160" y2="160" stroke="#DCE4ED" strokeWidth="2" />
        <path d={path} fill="none" stroke="#14263D" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <button type="button" className="min-h-[44px] cursor-pointer px-1 text-sm font-semibold text-primary disabled:text-muted" disabled={!path} onClick={() => setPath("")}>Hapus dan ulangi</button>
    </div>
  );
}

/** Hanya huruf perintah dan angka yang digambar, sama dengan yang diterima server. */
export function Signature({ strokes, name }: { strokes: string; name: string }) {
  if (!/^[ML0-9 .]+$/.test(strokes)) return null;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Tanda tangan ${name}`} className="h-20 w-full max-w-[240px]">
      <path d={strokes} fill="none" stroke="#14263D" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
