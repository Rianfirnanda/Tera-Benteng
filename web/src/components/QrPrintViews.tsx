import { useEffect, useState } from "react";
import type { CheckpointDoc, WithId } from "../lib/types";
import { chunkArray, generateQrDataUrl } from "../utils/qr";
import { BpsLogo, PageHeader } from "./ui";

export function QrCodeImg({ value, size = 180 }: { value: string; size?: number }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    generateQrDataUrl(value, Math.max(240, size * 3))
      .then((url) => active && setSrc(url))
      .catch(() => active && setSrc(null));
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!src) {
    return (
      <div
        className="grid place-items-center rounded bg-surface-2 text-[11px] text-muted"
        style={{ width: size, height: size }}
      >
        QR...
      </div>
    );
  }
  return <img src={src} alt={`QR ${value}`} width={size} height={size} className="rounded" />;
}

/** Unduh QR PNG resolusi tinggi langsung ke perangkat. */
export async function downloadQrPng(cp: WithId<CheckpointDoc>) {
  const dataUrl = await generateQrDataUrl(cp.qrCode, 720);
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = `QR-${cp.qrCode}.png`;
  link.click();
}

/** 12 stiker per lembar A4. */
export function BulkQrPrintView({ checkpoints, onBack }: { checkpoints: WithId<CheckpointDoc>[]; onBack: () => void }) {
  return (
    <div className="space-y-4">
      <div className="no-print">
        <PageHeader title={`Cetak ${checkpoints.length} stiker`}>
          <button type="button" onClick={onBack} className="btn-secondary btn-sm">Kembali</button>
          <button type="button" onClick={() => window.print()} className="btn-primary btn-sm">Cetak</button>
        </PageHeader>
      </div>
      {chunkArray(checkpoints, 12).map((sheet, i) => (
        <div key={i} className="print-sheet mx-auto grid max-w-[210mm] grid-cols-3 gap-3 bg-white p-4 print:p-0">
          {sheet.map((cp) => (
            <div key={cp.id} className="print-card flex flex-col items-center gap-2 border border-dashed border-outline p-3 text-center">
              <div className="w-full truncate text-sm font-bold">{cp.title}</div>
              <QrCodeImg value={cp.qrCode} size={128} />
              <div className="w-full truncate text-xs text-muted">{cp.area}</div>
              <div className="w-full truncate text-[10px] text-muted">{cp.qrCode}</div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/** Satu stiker besar untuk ditempel di pintu. */
export function SingleRoomQrPrintView({ checkpoint, onBack }: { checkpoint: WithId<CheckpointDoc>; onBack: () => void }) {
  return (
    <div className="space-y-4">
      <div className="no-print">
        <PageHeader title={checkpoint.title}>
          <button type="button" onClick={onBack} className="btn-secondary btn-sm">Kembali</button>
          <button type="button" onClick={() => downloadQrPng(checkpoint)} className="btn-secondary btn-sm">Unduh gambar</button>
          <button type="button" onClick={() => window.print()} className="btn-primary btn-sm">Cetak</button>
        </PageHeader>
      </div>
      <div className="print-sheet mx-auto max-w-[165mm] border-2 border-bps bg-white p-10 text-center">
        <div className="flex items-center justify-center gap-3">
          <BpsLogo size={36} />
          <span className="font-bold text-bps">BPS Kabupaten Bengkulu Tengah</span>
        </div>
        <div className="mt-8 text-4xl font-extrabold leading-tight">{checkpoint.title}</div>
        <div className="mt-1 text-lg text-muted">{checkpoint.area}</div>
        <div className="my-8 flex justify-center"><QrCodeImg value={checkpoint.qrCode} size={300} /></div>
        <p className="text-lg font-semibold">Pindai dengan aplikasi Tera Benteng</p>
        <p className="mt-1 text-sm text-muted">{checkpoint.qrCode}</p>
      </div>
    </div>
  );
}
