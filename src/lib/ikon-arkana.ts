import { readFile } from "node:fs/promises";
import path from "node:path";

let cacheDataUriLogoArkana: string | null = null;

/**
 * Mengembalikan Data URI PNG (siluet putih transparan) dari logo utama Arkana
 * yang aman dirender langsung oleh Satori / Next ImageResponse.
 */
export async function ambilDataUriLogoArkana(): Promise<string> {
  if (cacheDataUriLogoArkana) return cacheDataUriLogoArkana;
  const jalur = path.join(process.cwd(), "public", "arkana-logo.png");
  const buf = await readFile(jalur);
  cacheDataUriLogoArkana = `data:image/png;base64,${buf.toString("base64")}`;
  return cacheDataUriLogoArkana;
}

/**
 * Mengonversi Data URI WebP (tidak didukung Satori) menjadi PNG Data URI.
 * URL lain (PNG/JPEG/https) dikembalikan apa adanya.
 */
export async function siapkanGambarUntukSatori(
  url: string | null | undefined
): Promise<string | null> {
  const bersih = url?.trim() || "";
  if (!bersih) return null;
  const matchWebp = bersih.match(/^data:image\/webp;base64,(.+)$/i);
  if (!matchWebp) return bersih;

  try {
    const { default: sharp } = await import("sharp");
    const pngBuf = await sharp(Buffer.from(matchWebp[1], "base64"))
      .png()
      .toBuffer();
    return `data:image/png;base64,${pngBuf.toString("base64")}`;
  } catch {
    return null;
  }
}
