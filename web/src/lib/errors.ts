/** Pesan yang bisa dimengerti pengguna; detail teknis tetap di console. */
export function errorText(e: unknown, fallback = "Gagal menyimpan. Coba lagi."): string {
  console.error(e);
  const code = (e as { code?: string })?.code ?? "";
  if (code.includes("permission-denied") || code.includes("unauthorized")) return "Akun Anda tidak punya izin untuk ini.";
  if (code.includes("unavailable") || code.includes("network") || code.includes("retry-limit"))
    return "Koneksi internet terputus. Coba lagi.";
  return fallback;
}
