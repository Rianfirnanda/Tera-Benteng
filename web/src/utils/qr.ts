import QRCode from "qrcode";

/** Generate Data URL PNG dari payload `qrCode` checkpoint. */
export async function generateQrDataUrl(qrCode: string, width = 260): Promise<string> {
  return QRCode.toDataURL(qrCode, {
    width,
    margin: 1,
    errorCorrectionLevel: "M",
    color: {
      dark: "#0F1B2D",
      light: "#FFFFFF",
    },
  });
}

/** QR sebagai gambar garis untuk dicetak. */
export async function generateQrSvg(qrCode: string): Promise<string> {
  const svg = await QRCode.toString(qrCode, { type: "svg", margin: 2, errorCorrectionLevel: "M", color: { dark: "#0F1B2D", light: "#FFFFFF" } });
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/** Bagi array menjadi potongan ukuran tetap (mis. 12 QR per lembar A4). */
export function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

/**
 * Buat kode QR unik otomatis dari divisi, nama ruangan, dan nomor urut.
 * Contoh: "Lobby Utama" (CLEANING, #1) -> "AKS-CLN-LOBBY-UTAMA-01".
 */
export function buildAutoQrCode(
  division: "CLEANING" | "SECURITY",
  title: string,
  routeOrder: number,
  existingCodes: Iterable<string> = [],
): string {
  const divCode = division === "SECURITY" ? "SEC" : "CLN";
  const slug = title
    .toUpperCase()
    .replace(/[^A-Z0-9\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .split("-")
    .filter(Boolean)
    .slice(0, 3)
    .join("-")
    .slice(0, 24);
  const seq = String(Math.max(1, Math.min(999, Math.round(routeOrder) || 1))).padStart(2, "0");
  const base = `AKS-${divCode}-${slug || "RUANG"}-${seq}`.slice(0, 56);

  const taken = new Set(Array.from(existingCodes, (c) => c.trim().toUpperCase()));
  if (!taken.has(base)) return base;

  for (let i = 2; i < 100; i++) {
    const candidate = `${base}-${String(i).padStart(2, "0")}`.slice(0, 60);
    if (!taken.has(candidate)) return candidate;
  }
  return `${base.slice(0, 50)}-${Date.now().toString(36).toUpperCase().slice(-6)}`;
}
