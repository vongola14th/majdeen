import crypto from "crypto";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";

const KUNCI_RAHASIA_DB = "sertifikat_qr_secret";
const PREFIX_TOKEN = "q1.";

let cacheKunciBuffer: Buffer | null = null;

function normalisasiKunciKe32Byte(mentah: string): Buffer {
  const bersih = mentah.trim();
  if (/^[0-9a-fA-F]{64}$/.test(bersih)) {
    return Buffer.from(bersih, "hex");
  }
  return crypto.createHash("sha256").update(bersih).digest();
}

/**
 * Mengambil kunci rahasia 256-bit untuk enkripsi QR sertifikat.
 * Prioritas: env SERTIFIKAT_SECRET_KEY -> tabel public.rahasia_sistem -> auto-generate & simpan.
 */
async function ambilKunciEnkripsi(): Promise<Buffer> {
  if (cacheKunciBuffer) return cacheKunciBuffer;

  const dariEnv = (process.env.SERTIFIKAT_SECRET_KEY || "").trim();
  if (dariEnv) {
    cacheKunciBuffer = normalisasiKunciKe32Byte(dariEnv);
    return cacheKunciBuffer;
  }

  try {
    const adminDb = buatKlienSupabaseAdmin();
    const { data } = await adminDb
      .from("rahasia_sistem")
      .select("nilai")
      .eq("kunci", KUNCI_RAHASIA_DB)
      .maybeSingle();

    const nilaiAda = (data as { nilai?: string | null } | null)?.nilai?.trim();
    if (nilaiAda) {
      cacheKunciBuffer = normalisasiKunciKe32Byte(nilaiAda);
      return cacheKunciBuffer;
    }

    // Buat kunci baru 256-bit dan simpan secara aman (tidak menimpa jika race condition)
    const kunciBaruHex = crypto.randomBytes(32).toString("hex");
    await adminDb.from("rahasia_sistem").upsert(
      {
        kunci: KUNCI_RAHASIA_DB,
        nilai: kunciBaruHex,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "kunci", ignoreDuplicates: true }
    );

    // Baca kembali agar pasti konsisten jika dua request berjalan bersamaan
    const { data: finalData } = await adminDb
      .from("rahasia_sistem")
      .select("nilai")
      .eq("kunci", KUNCI_RAHASIA_DB)
      .maybeSingle();

    const nilaiFinal =
      (finalData as { nilai?: string | null } | null)?.nilai?.trim() ||
      kunciBaruHex;
    cacheKunciBuffer = normalisasiKunciKe32Byte(nilaiFinal);
    return cacheKunciBuffer;
  } catch {
    // Fallback deterministik dari SUPABASE_SERVICE_ROLE_KEY jika tabel rahasia_sistem belum ada
    const fallbackSeed =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_URL ||
      "arkana-cbt-fallback-secret";
    cacheKunciBuffer = crypto
      .createHash("sha256")
      .update(`arkana-qr:${fallbackSeed}`)
      .digest();
    return cacheKunciBuffer;
  }
}

export interface PayloadQrSertifikat {
  id: string;
  kode: string;
  nilai: number;
  terbit: string;
}

/**
 * Mengenkripsi & menandatangani data sertifikat (AES-256-GCM) untuk ditanam di QR Code.
 * Tanpa kunci rahasia server, QR palsu tidak mungkin dibuat atau dimodifikasi.
 */
export async function buatTokenQrSertifikat(
  payload: PayloadQrSertifikat
): Promise<string> {
  const key = await ambilKunciEnkripsi();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);

  const ringkas = JSON.stringify({
    i: payload.id,
    k: payload.kode,
    n: payload.nilai,
    t: payload.terbit,
  });

  const encrypted = Buffer.concat([
    cipher.update(ringkas, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  const gabungan = Buffer.concat([iv, authTag, encrypted]);

  return `${PREFIX_TOKEN}${gabungan.toString("base64url")}`;
}

/**
 * Mendekripsi dan memverifikasi integritas token QR sertifikat (AES-256-GCM).
 */
export async function verifikasiTokenQrSertifikat(
  token: string
): Promise<({ valid: true } & PayloadQrSertifikat) | { valid: false }> {
  try {
    if (!token.startsWith(PREFIX_TOKEN)) return { valid: false };
    const encoded = token.slice(PREFIX_TOKEN.length);
    const gabungan = Buffer.from(encoded, "base64url");
    if (gabungan.length < 29) return { valid: false }; // 12B IV + 16B tag + min 1B data

    const iv = gabungan.subarray(0, 12);
    const authTag = gabungan.subarray(12, 28);
    const ciphertext = gabungan.subarray(28);

    const key = await ambilKunciEnkripsi();
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]).toString("utf8");

    const parsed = JSON.parse(decrypted) as {
      i?: string;
      k?: string;
      n?: number;
      t?: string;
    };

    if (!parsed.i || !parsed.k) return { valid: false };

    return {
      valid: true,
      id: parsed.i,
      kode: parsed.k,
      nilai: Number(parsed.n ?? 0),
      terbit: parsed.t || "",
    };
  } catch {
    return { valid: false };
  }
}

export function apakahTokenQrTerenkripsi(nilai: string): boolean {
  return nilai.startsWith(PREFIX_TOKEN);
}
