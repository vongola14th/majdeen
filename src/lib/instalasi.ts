import crypto from "crypto";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";

export type StatusInstalasi =
  | "terinstal"
  | "belum_terinstal"
  | "env_belum_siap"
  | "error";

export interface HasilCekInstalasi {
  status: StatusInstalasi;
  tabelSiap: boolean;
  sudahAdaAdmin: boolean;
  pesanError?: string;
}

export function cekKetersediaanEnv() {
  const supabaseUrl = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim());
  const supabaseAnonKey = Boolean(
    (
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    )?.trim()
  );
  const supabaseServiceKey = Boolean(
    (
      process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY
    )?.trim()
  );
  const postgresUrl = Boolean(ambilPostgresUrl());
  const installTokenConfigured = Boolean(process.env.INSTALL_TOKEN?.trim());

  return {
    supabaseUrl,
    supabaseAnonKey,
    supabaseServiceKey,
    postgresUrl,
    installTokenConfigured,
  };
}

export function ambilPostgresUrl(): string {
  return (
    process.env.POSTGRES_URL_NON_POOLING ||
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    ""
  ).trim();
}

/**
 * Menghapus parameter sslmode dari connection string Postgres agar tidak
 * menimpa konfigurasi objek ssl pada driver node-postgres (pg).
 */
export function bersihkanUrlPostgres(rawUrl: string): {
  connectionString: string;
  isLocalhost: boolean;
} {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    const isLocalhost =
      host === "localhost" || host === "127.0.0.1" || host === "::1";
    parsed.searchParams.delete("sslmode");
    parsed.searchParams.delete("sslcert");
    parsed.searchParams.delete("sslkey");
    parsed.searchParams.delete("sslrootcert");
    return { connectionString: parsed.toString(), isLocalhost };
  } catch {
    return { connectionString: rawUrl, isLocalhost: false };
  }
}

export function validasiTokenInstalasi(tokenInput: string | undefined): {
  valid: boolean;
  alasan?: string;
} {
  const tokenServer = (process.env.INSTALL_TOKEN || "").trim();
  const isProd = process.env.NODE_ENV === "production";

  if (!tokenServer) {
    if (isProd) {
      return {
        valid: false,
        alasan:
          "Kode Keamanan Instalasi (INSTALL_TOKEN) belum diatur di server production. Tambahkan di pengaturan Vercel lalu muat ulang.",
      };
    }
    return { valid: true };
  }

  const kandidat = (tokenInput || "").trim();
  if (!kandidat) {
    return {
      valid: false,
      alasan: "Kode Keamanan Instalasi wajib diisi.",
    };
  }

  const bufServer = Buffer.from(tokenServer, "utf8");
  const bufInput = Buffer.from(kandidat, "utf8");
  if (
    bufServer.length !== bufInput.length ||
    !crypto.timingSafeEqual(bufServer, bufInput)
  ) {
    return {
      valid: false,
      alasan: "Kode Keamanan Instalasi tidak cocok.",
    };
  }

  return { valid: true };
}

function adalahErrorTabelBelumAda(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  const code = (err.code || "").toUpperCase();
  const msg = (err.message || "").toLowerCase();
  if (code === "42703" || code === "PGRST204" || msg.includes("column")) {
    return false;
  }
  return (
    code === "PGRST205" ||
    code === "42P01" ||
    msg.includes("could not find the table") ||
    (msg.includes("relation") && msg.includes("does not exist"))
  );
}

function adalahErrorKolomBelumAda(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  const code = (err.code || "").toUpperCase();
  const msg = (err.message || "").toLowerCase();
  return (
    code === "42703" ||
    code === "PGRST204" ||
    (msg.includes("column") &&
      (msg.includes("does not exist") || msg.includes("could not find")))
  );
}

/**
 * Fungsi terpusat (tanpa cache) untuk mendeteksi status instalasi ArkanaCBT.
 * Membedakan antara tabel belum ada (PGRST205/42P01) dan error koneksi/env lain.
 */
export async function cekStatusInstalasi(): Promise<HasilCekInstalasi> {
  const env = cekKetersediaanEnv();
  if (!env.supabaseUrl || !env.supabaseServiceKey) {
    return {
      status: "env_belum_siap",
      tabelSiap: false,
      sudahAdaAdmin: false,
    };
  }

  try {
    const adminDb = buatKlienSupabaseAdmin();

    // 1. Cek apakah tabel profil sudah ada dan sudah memiliki minimal 1 admin.
    //    Jika ya, instalasi lama dianggap sudah terinstal meski migrasi-installer.sql belum dijalankan.
    const { count: jumlahAdmin, error: errAdmin } = await adminDb
      .from("profil")
      .select("id", { count: "exact", head: true })
      .eq("peran", "admin");

    if (errAdmin) {
      if (adalahErrorTabelBelumAda(errAdmin)) {
        return {
          status: "belum_terinstal",
          tabelSiap: false,
          sudahAdaAdmin: false,
        };
      }
      return {
        status: "error",
        tabelSiap: false,
        sudahAdaAdmin: false,
        pesanError: errAdmin.message,
      };
    }

    const sudahAdaAdmin = (jumlahAdmin ?? 0) > 0;
    if (sudahAdaAdmin) {
      return {
        status: "terinstal",
        tabelSiap: true,
        sudahAdaAdmin: true,
      };
    }

    // 2. Jika belum ada admin, cek kolom sudah_terinstal pada pengaturan_situs
    const { data: pengaturan, error: errPengaturan } = await adminDb
      .from("pengaturan_situs")
      .select("id, sudah_terinstal, status_instalasi")
      .eq("id", 1)
      .maybeSingle();

    if (errPengaturan) {
      if (adalahErrorKolomBelumAda(errPengaturan)) {
        return {
          status: "belum_terinstal",
          tabelSiap: false,
          sudahAdaAdmin: false,
        };
      }
      if (adalahErrorTabelBelumAda(errPengaturan)) {
        return {
          status: "belum_terinstal",
          tabelSiap: false,
          sudahAdaAdmin: false,
        };
      }
      return {
        status: "error",
        tabelSiap: false,
        sudahAdaAdmin: false,
        pesanError: errPengaturan.message,
      };
    }

    const sudahTerinstal = Boolean(
      (pengaturan as { sudah_terinstal?: boolean } | null)?.sudah_terinstal
    );

    if (sudahTerinstal) {
      return {
        status: "terinstal",
        tabelSiap: true,
        sudahAdaAdmin: false,
      };
    }

    return {
      status: "belum_terinstal",
      tabelSiap: true,
      sudahAdaAdmin: false,
    };
  } catch (err: unknown) {
    return {
      status: "error",
      tabelSiap: false,
      sudahAdaAdmin: false,
      pesanError: err instanceof Error ? err.message : "Kesalahan tidak diketahui.",
    };
  }
}
