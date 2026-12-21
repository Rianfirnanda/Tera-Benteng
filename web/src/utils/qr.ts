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

/** Bagi array menjadi potongan ukuran tetap (mis. 12 QR per lembar A4). */
export function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}
