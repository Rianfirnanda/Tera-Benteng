import { useEffect, useState } from "react";
import type { CheckpointDoc, Frequency, WithId } from "../lib/types";
import { formatCoordinates, isValidLatLng } from "../utils/office";
import { chunkArray, generateQrDataUrl } from "../utils/qr";
import Icon from "./Icon";
import { BpsLogo, BrandMark, DivisionChip } from "./ui";

const FREQ_LABEL: Record<Frequency, string> = {
  HOURLY: "Per 1 jam",
  DAILY: "Harian",
  WEEKLY: "Mingguan",
  PATROL_2H: "Per 2 jam (Siang)",
};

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

/** Mode Cetak A4 Massal (12 QR per halaman: 3 kolom × 4 baris). */
export function BulkQrPrintView({
  checkpoints,
  onBack,
}: {
  checkpoints: WithId<CheckpointDoc>[];
  onBack: () => void;
}) {
  const sheets = chunkArray(checkpoints, 12);
  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1>Pratinjau Cetak A4 (12 QR / lembar)</h1>
          <p className="text-sm text-muted">
            {checkpoints.length} stiker QR dalam {sheets.length || 1} lembar A4 siap gunting &amp; tempel.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={onBack} className="btn-secondary btn-sm !min-h-[40px]">
            Kembali
          </button>
          <button type="button" onClick={() => window.print()} className="btn-primary btn-sm !min-h-[40px]">
            <Icon name="print" size={16} />
            Cetak A4
          </button>
        </div>
      </div>

      {sheets.length === 0 ? (
        <div className="card py-12 text-center text-muted">Tidak ada checkpoint untuk dicetak.</div>
      ) : (
        sheets.map((sheet, idx) => (
          <div
            key={idx}
            className="print-sheet mx-auto grid max-w-[210mm] grid-cols-3 gap-3 rounded-md border border-outline bg-white p-4 print:max-w-none print:border-0 print:p-0"
          >
            {sheet.map((cp) => {
              const hasGps = isValidLatLng(cp.latitude, cp.longitude);
              return (
                <div
                  key={cp.id}
                  className="print-card flex flex-col items-center justify-between rounded-md border border-dashed border-outline p-3 text-center"
                >
                  <div className="flex items-center gap-1.5">
                    <BpsLogo size={16} />
                    <BrandMark size={18} />
                    <span className="text-[10px] font-bold uppercase tracking-wide text-primary">
                      Tera Benteng · BPS
                    </span>
                  </div>
                  <div className="my-2">
                    <QrCodeImg value={cp.qrCode} size={118} />
                  </div>
                  <div className="w-full space-y-0.5">
                    <div className="truncate text-xs font-bold text-ink">{cp.title}</div>
                    <div className="truncate text-[10px] text-muted">{cp.area}</div>
                    <div className="mt-1 rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink">
                      {cp.qrCode}
                    </div>
                    {hasGps && (
                      <div className="truncate font-mono text-[9px] text-muted">
                        {formatCoordinates(cp.latitude as number, cp.longitude as number)}
                        {cp.radiusMeters ? ` · ≤${cp.radiusMeters}m` : ""}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ))
      )}
    </div>
  );
}

/** Mode Cetak Poster / Stiker Pintu 1 Ruangan (siap laminating & tempel di depan ruangan). */
export function SingleRoomQrPrintView({
  checkpoint,
  onBack,
}: {
  checkpoint: WithId<CheckpointDoc>;
  onBack: () => void;
}) {
  const hasGps = isValidLatLng(checkpoint.latitude, checkpoint.longitude);
  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1>Stiker QR Ruangan: {checkpoint.title}</h1>
          <p className="text-sm text-muted">
            Format poster pintu ukuran A4/A5 siap cetak, laminating, dan tempel di depan ruangan.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onBack} className="btn-secondary btn-sm !min-h-[40px]">
            Kembali
          </button>
          <button
            type="button"
            onClick={() => downloadQrPng(checkpoint)}
            className="btn-secondary btn-sm !min-h-[40px]"
          >
            <Icon name="download" size={16} />
            Unduh PNG
          </button>
          <button type="button" onClick={() => window.print()} className="btn-primary btn-sm !min-h-[40px]">
            <Icon name="print" size={16} />
            Cetak Stiker Ruangan
          </button>
        </div>
      </div>

      <div className="print-sheet mx-auto max-w-[165mm] rounded-xl border-2 border-bps bg-white p-8 text-center print:max-w-[180mm] print:rounded-xl">
        {/* Header BPS */}
        <div className="flex items-center justify-center gap-3 border-b-2 border-bps/20 pb-5">
          <BpsLogo size={42} />
          <BrandMark size={42} />
          <div className="text-left">
            <div className="text-xs font-bold uppercase tracking-wider text-bps">
              Badan Pusat Statistik
            </div>
            <div className="text-sm font-bold text-ink">Kabupaten Bengkulu Tengah</div>
            <div className="text-[11px] font-medium text-muted">
              Sistem Monitoring Tera Benteng
            </div>
          </div>
        </div>

        {/* Badge divisi & jadwal */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <DivisionChip division={checkpoint.division} />
          <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-semibold leading-[14px] text-muted">
            {FREQ_LABEL[checkpoint.frequency]} · {checkpoint.scheduleWindow}
          </span>
        </div>

        {/* Nama Ruangan */}
        <div className="mt-4 space-y-1">
          <div className="text-xs font-semibold uppercase tracking-widest text-muted">
            Titik Scan QR Ruangan
          </div>
          <h2 className="text-3xl font-extrabold leading-tight text-ink">{checkpoint.title}</h2>
          <div className="text-base font-medium text-muted">{checkpoint.area}</div>
        </div>

        {/* Kode QR Besar */}
        <div className="my-7 flex justify-center">
          <div className="rounded-xl border-2 border-outline bg-white p-5">
            <QrCodeImg value={checkpoint.qrCode} size={280} />
          </div>
        </div>

        {/* Kode teks & Koordinat */}
        <div className="mx-auto max-w-sm space-y-2 rounded-lg border border-outline bg-canvas px-4 py-3">
          <div className="font-mono text-xl font-bold tracking-wider text-bps">
            {checkpoint.qrCode}
          </div>
          {hasGps && (
            <div className="font-mono text-xs text-muted">
              GPS: {formatCoordinates(checkpoint.latitude as number, checkpoint.longitude as number)}
              {checkpoint.radiusMeters ? ` · Radius scan ≤ ${checkpoint.radiusMeters} m` : ""}
            </div>
          )}
        </div>

        {/* Petunjuk Scan */}
        <div className="mt-6 border-t border-outline pt-4 text-xs text-muted">
          <p className="font-semibold text-ink">
            Pindai kode QR ini menggunakan aplikasi <span className="text-bps">Tera Benteng</span>
          </p>
          <p className="mt-0.5">
            Urutan rute #{checkpoint.routeOrder} · {checkpoint.checklistItems.length} item checklist ·{" "}
            {checkpoint.proofMode === "BEFORE_AFTER" ? "Foto Sebelum & Sesudah" : "Foto Sesudah"}
          </p>
        </div>
      </div>
    </div>
  );
}
