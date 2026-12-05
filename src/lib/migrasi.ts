import { Client } from "pg";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import { ambilPostgresUrl, bersihkanUrlPostgres } from "@/lib/instalasi";
import {
  DAFTAR_MIGRASI,
  VERSI_SKEMA_TERBARU,
} from "@/lib/install-sql.generated";

export interface RingkasanMigrasi {
  versi: string;
  deskripsi: string;
  berkas: string;
}

export interface StatusMigrasi {
  perluMigrasi: boolean;
  versiTerbaru: string;
  versiTerpasang: string[];
  migrasiTertunda: RingkasanMigrasi[];
  tabelMigrasiAda: boolean;
  postgresSiap: boolean;
}

const KUNCI_LOCK_MIGRASI = 74829103;

function adalahTabelBelumAda(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  const code = (err.code || "").toUpperCase();
  const msg = (err.message || "").toLowerCase();
  return (
    code === "PGRST205" ||
    code === "42P01" ||
    msg.includes("could not find the table") ||
    (msg.includes("relation") && msg.includes("does not exist"))
  );
}

/**
 * Mengecek daftar migrasi yang belum dijalankan pada database saat ini.
 * Aman untuk database lama yang belum memiliki tabel public.schema_migrations.
 */
export async function cekStatusMigrasi(): Promise<StatusMigrasi> {
  const postgresSiap = Boolean(ambilPostgresUrl());
  const adminDb = buatKlienSupabaseAdmin();

  const { data, error } = await adminDb
    .from("schema_migrations")
    .select("versi")
    .order("versi", { ascending: true });

  if (error) {
    if (adalahTabelBelumAda(error)) {
      return {
        perluMigrasi: DAFTAR_MIGRASI.length > 0,
        versiTerbaru: VERSI_SKEMA_TERBARU,
        versiTerpasang: [],
        migrasiTertunda: DAFTAR_MIGRASI.map((m) => ({
          versi: m.versi,
          deskripsi: m.deskripsi,
          berkas: m.berkas,
        })),
        tabelMigrasiAda: false,
        postgresSiap,
      };
    }
    throw new Error(`Gagal memeriksa status migrasi: ${error.message}`);
  }

  const setTerpasang = new Set(
    (data || []).map((row) => String((row as { versi: string }).versi))
  );

  const migrasiTertunda = DAFTAR_MIGRASI.filter(
    (m) => !setTerpasang.has(m.versi)
  ).map((m) => ({
    versi: m.versi,
    deskripsi: m.deskripsi,
    berkas: m.berkas,
  }));

  return {
    perluMigrasi: migrasiTertunda.length > 0,
    versiTerbaru: VERSI_SKEMA_TERBARU,
    versiTerpasang: [...setTerpasang],
    migrasiTertunda,
    tabelMigrasiAda: true,
    postgresSiap,
  };
}

/**
 * Menjalankan seluruh migrasi yang tertunda secara berurutan dalam 1 transaksi
 * dengan PostgreSQL advisory lock agar aman dari klik ganda / admin paralel.
 */
export async function jalankanMigrasiTertunda(): Promise<{
  dijalankan: string[];
  statusKode: number;
  pesan: string;
}> {
  const rawPostgresUrl = ambilPostgresUrl();
  if (!rawPostgresUrl) {
    return {
      dijalankan: [],
      statusKode: 400,
      pesan:
        "Variabel POSTGRES_URL_NON_POOLING tidak tersedia. Jalankan berkas migrasi SQL secara manual di Supabase SQL Editor.",
    };
  }

  const { connectionString, isLocalhost } =
    bersihkanUrlPostgres(rawPostgresUrl);

  const client = new Client({
    connectionString,
    ssl: isLocalhost ? false : { rejectUnauthorized: false },
    connectionTimeoutMillis: 15000,
  });

  await client.connect();
  try {
    await client.query("BEGIN");

    // Lock atomik per-transaksi (otomatis lepas saat COMMIT/ROLLBACK)
    const lockRes = await client.query<{ terkunci: boolean }>(
      "SELECT pg_try_advisory_xact_lock($1) AS terkunci",
      [KUNCI_LOCK_MIGRASI]
    );

    if (!lockRes.rows[0]?.terkunci) {
      await client.query("ROLLBACK");
      return {
        dijalankan: [],
        statusKode: 409,
        pesan: "Pembaruan database sedang dijalankan oleh admin lain.",
      };
    }

    // Pastikan tabel schema_migrations ada sebelum membaca daftar versi terpasang
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.schema_migrations (
        versi text PRIMARY KEY,
        deskripsi text,
        dijalankan_pada timestamptz NOT NULL DEFAULT now()
      );
      ALTER TABLE public.schema_migrations ENABLE ROW LEVEL SECURITY;
      REVOKE ALL ON TABLE public.schema_migrations FROM anon, authenticated;
      GRANT ALL ON TABLE public.schema_migrations TO service_role;
    `);

    const existingRes = await client.query<{ versi: string }>(
      "SELECT versi FROM public.schema_migrations"
    );
    const sudahAda = new Set(existingRes.rows.map((r) => r.versi));

    const dijalankan: string[] = [];

    for (const item of DAFTAR_MIGRASI) {
      if (sudahAda.has(item.versi)) continue;
      await client.query(item.sql);
      await client.query(
        `INSERT INTO public.schema_migrations (versi, deskripsi)
         VALUES ($1, $2)
         ON CONFLICT (versi) DO NOTHING`,
        [item.versi, item.deskripsi]
      );
      dijalankan.push(item.versi);
    }

    if (dijalankan.length > 0) {
      await client.query("NOTIFY pgrst, 'reload schema'");
    }

    await client.query("COMMIT");

    return {
      dijalankan,
      statusKode: 200,
      pesan:
        dijalankan.length > 0
          ? `Berhasil menerapkan ${dijalankan.length} pembaruan database (${dijalankan.join(", ")}).`
          : "Database sudah berada pada versi terbaru.",
    };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    await client.end().catch(() => {});
  }
}
