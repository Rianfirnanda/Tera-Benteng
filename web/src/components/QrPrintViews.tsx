import { useEffect, useState, type CSSProperties } from "react";
import type { CheckpointDoc, WithId } from "../lib/types";
import { chunkArray, generateQrDataUrl, generateQrSvg } from "../utils/qr";
import { PageHeader } from "./ui";

/** Unduh QR PNG resolusi tinggi langsung ke perangkat. */
export async function downloadQrPng(cp: WithId<CheckpointDoc>) {
  const dataUrl = await generateQrDataUrl(cp.qrCode, 720);
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = `QR-${cp.qrCode}.png`;
  link.click();
}

type Paper = "A4" | "F4" | "A5";
interface Layout { paper: Paper; per: number; wide: boolean; copies: number; logo: boolean; area: boolean; code: boolean }

const PAPERS: Record<Paper, { label: string; size: [number, number] }> = {
  A4: { label: "A4 (21 x 29,7 cm)", size: [210, 297] },
  F4: { label: "F4 / Folio (21,5 x 33 cm)", size: [215, 330] },
  A5: { label: "A5 (14,8 x 21 cm)", size: [148, 210] },
};
/** Kolom dan baris pada kertas tegak; ditukar untuk kertas mendatar. */
const GRIDS: Record<number, [number, number]> = { 1: [1, 1], 2: [1, 2], 4: [2, 2], 6: [2, 3], 8: [2, 4], 9: [3, 3], 12: [3, 4], 20: [4, 5] };
const MARGIN = 10;
const SAVED = "akuso_cetak_qr";
const BASE: Layout = { paper: "A4", per: 12, wide: false, copies: 1, logo: false, area: true, code: true };

/** Pilihan terakhir diingat, tetapi isinya diperiksa dulu karena bisa berasal dari versi lama. */
function savedLayout(): Layout {
  try {
    const v = { ...BASE, ...(JSON.parse(localStorage.getItem(SAVED) ?? "{}") as Partial<Layout>) };
    return PAPERS[v.paper] && GRIDS[v.per] ? { ...v, copies: 1 } : BASE;
  } catch {
    return BASE;
  }
}

/** Ukuran isi stiker dalam milimeter, supaya QR selalu sebesar mungkin tanpa menabrak tulisan. */
function measure(l: Layout) {
  const [short, long] = PAPERS[l.paper].size;
  const [width, height] = l.wide ? [long, short] : [short, long];
  const [a, b] = GRIDS[l.per]!;
  const [cols, rows] = l.wide ? [b, a] : [a, b];
  const w = (width - MARGIN * 2) / cols;
  const h = (height - MARGIN * 2) / rows;
  const font = Math.max(2, Math.min(12, w * 0.07, h * 0.045));
  const pad = Math.min(8, w * 0.05);
  const text = font * (2.5 + (l.logo ? 2.6 : 0) + (l.area ? 1.3 : 0) + (l.code ? 2 : 0) + 1.5);
  return { width, height, cols, rows, font, pad, qr: Math.max(12, Math.min(w - pad * 2, h - pad * 2 - text)) };
}

/** Cetak stiker QR dengan ukuran kertas dan jumlah per halaman yang bisa dipilih. */
export function StickerPrintView({ checkpoints: points, onBack }: { checkpoints: WithId<CheckpointDoc>[]; onBack: () => void }) {
  const checkpoints = points.filter((c) => c.qrCode);
  const single = points.length === 1 && checkpoints.length === 1;
  const [l, setL] = useState<Layout>(() => (single ? { ...savedLayout(), per: 1, logo: true } : savedLayout()));
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const change = (patch: Partial<Layout>) => {
    const next = { ...l, ...patch };
    setL(next);
    // Cetak satu stiker punya bawaannya sendiri, jadi tidak menimpa pilihan cetak massal.
    if (!single) localStorage.setItem(SAVED, JSON.stringify(next));
  };

  const m = measure(l);
  // Ukuran mengikuti lebar lembar, jadi contoh di layar sama dengan hasil cetaknya.
  const mm = (n: number) => `${(n / m.width) * 100}cqw`;
  const chosen = checkpoints.filter((c) => !skipped.has(c.id));
  const stickers = chosen.flatMap((c) => Array.from({ length: l.copies }, (_, n) => ({ c, key: `${c.id}-${n}` })));
  const sheets = chunkArray(stickers, l.per);
  const checks = [["logo", "Logo AKUSO"], ["area", "Nama area"], ["code", "Kode titik"]] as const;

  return (
    <div className="space-y-4 print:space-y-0">
      <style>{`@media print { @page { size: ${m.width}mm ${m.height}mm; margin: 0; } }`}</style>
      <div className="no-print space-y-4">
        <PageHeader title={single ? `Cetak QR ${checkpoints[0]!.title}` : "Cetak stiker QR"}>
          <button type="button" onClick={onBack} className="btn-secondary btn-sm">Kembali</button>
          {single && <button type="button" onClick={() => downloadQrPng(checkpoints[0]!)} className="btn-secondary btn-sm">Unduh gambar</button>}
          <button type="button" disabled={sheets.length === 0} onClick={() => window.print()} className="btn-primary btn-sm">Cetak {sheets.length} halaman</button>
        </PageHeader>
        <section className="panel space-y-4 p-4">
          <div className="grid gap-3 @md:grid-cols-2 @3xl:grid-cols-4">
            <div><label className="label" htmlFor="p-per">QR per halaman</label>
              <select id="p-per" className="input" value={l.per} onChange={(e) => change({ per: Number(e.target.value) })}>
                {Object.keys(GRIDS).map((n) => <option key={n} value={n}>{n} QR</option>)}
              </select>
            </div>
            <div><label className="label" htmlFor="p-paper">Ukuran kertas</label>
              <select id="p-paper" className="input" value={l.paper} onChange={(e) => change({ paper: e.target.value as Paper })}>
                {Object.entries(PAPERS).map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}
              </select>
            </div>
            <div><label className="label" htmlFor="p-wide">Arah kertas</label>
              <select id="p-wide" className="input" value={l.wide ? "1" : "0"} onChange={(e) => change({ wide: e.target.value === "1" })}>
                <option value="0">Tegak</option>
                <option value="1">Mendatar</option>
              </select>
            </div>
            <div><label className="label" htmlFor="p-copies">Salinan tiap titik</label>
              <select id="p-copies" className="input" value={l.copies} onChange={(e) => change({ copies: Number(e.target.value) })}>
                {[1, 2, 3, 4, 6, 8, 9, 12, 20].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
          </div>
          <div className="flex flex-wrap gap-x-6">
            {checks.map(([key, label]) => (
              <label key={key} className="flex min-h-[44px] cursor-pointer items-center gap-2.5">
                <input type="checkbox" className="h-5 w-5 accent-[#217B91]" checked={l[key]} onChange={(e) => change({ [key]: e.target.checked })} />{label}
              </label>
            ))}
          </div>
          {!single && (
            <details>
              <summary className="flex min-h-[44px] cursor-pointer items-center font-semibold text-primary">Pilih titik ({chosen.length} dari {checkpoints.length})</summary>
              <div className="max-h-72 divide-y divide-outline-variant overflow-y-auto rounded border border-outline-variant">
                <label className="flex min-h-[48px] cursor-pointer items-center gap-3 bg-surface-2 px-3 font-semibold">
                  <input type="checkbox" className="h-5 w-5 accent-[#217B91]" checked={skipped.size === 0} onChange={(e) => setSkipped(e.target.checked ? new Set() : new Set(checkpoints.map((c) => c.id)))} />Semua
                </label>
                {checkpoints.map((c) => (
                  <label key={c.id} className="flex min-h-[48px] cursor-pointer items-center gap-3 px-3 hover:bg-surface-2">
                    <input type="checkbox" className="h-5 w-5 shrink-0 accent-[#217B91]" checked={!skipped.has(c.id)} onChange={() => setSkipped((old) => { const next = new Set(old); if (!next.delete(c.id)) next.add(c.id); return next; })} />
                    <span className="min-w-0 break-words">{c.title}</span>
                  </label>
                ))}
              </div>
            </details>
          )}
        </section>
      </div>
      {sheets.length === 0 && <p className="no-print text-muted">Pilih minimal satu titik.</p>}
      {sheets.map((sheet, i) => (
        <div key={i} className="sticker-sheet print-sheet" style={{ "--w": `${m.width}mm`, "--h": `${m.height}mm`, aspectRatio: `${m.width} / ${m.height}` } as CSSProperties}>
          <div className="grid h-full" style={{ padding: mm(MARGIN), gridTemplateColumns: `repeat(${m.cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${m.rows}, minmax(0, 1fr))` }}>
            {sheet.map(({ c, key }) => (
              <div key={key} className="print-card flex min-h-0 min-w-0 flex-col items-center justify-center overflow-hidden border border-dashed border-outline text-center text-ink" style={{ padding: mm(m.pad), gap: mm(m.font * 0.35), fontSize: mm(m.font), lineHeight: 1.2 }}>
                {l.logo && <img src="/logo-akuso.png" alt="AKUSO" className="shrink-0" style={{ height: mm(m.font * 2.2) }} />}
                <div className="line-clamp-2 w-full shrink-0 break-words font-semibold">{c.title}</div>
                <QrVector value={c.qrCode} size={mm(m.qr)} />
                {l.area && <div className="w-full shrink-0 truncate" style={{ fontSize: "0.8em" }}>{c.area}</div>}
                {l.code && <div className="line-clamp-2 w-full shrink-0 break-all text-muted" style={{ fontSize: "0.65em" }}>{c.qrCode}</div>}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** QR sebagai garis, bukan gambar, supaya tetap tajam walau dicetak sebesar halaman. */
function QrVector({ value, size }: { value: string; size: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let active = true;
    void generateQrSvg(value).then((url) => active && setSrc(url));
    return () => { active = false; };
  }, [value]);
  return <span className="block shrink-0" style={{ width: size, height: size }}>{src && <img src={src} alt={`QR ${value}`} className="h-full w-full" />}</span>;
}
