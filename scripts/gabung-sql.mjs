import crypto from "crypto";
import fs from "fs";
import path from "path";

const root = process.cwd();
const modeCek = process.argv.includes("--cek");

const BERKAS_SUMBER_DASAR = [
  "supabase/schema.sql",
  "supabase/migrasi-fase-8.sql",
  "supabase/migrasi-fase-9.sql",
  "supabase/migrasi-fase-10.sql",
  "supabase/migrasi-installer.sql",
];

const DIR_MIGRASI_LANJUTAN = path.join(root, "supabase/migrations");
const TARGET_OUTPUT = path.join(root, "src/lib/install-sql.generated.ts");

function bacaSql(rel) {
  const full = path.join(root, rel);
  if (!fs.existsSync(full)) {
    throw new Error(`[gabung-sql] Berkas SQL tidak ditemukan: ${rel}`);
  }
  return fs.readFileSync(full, "utf8").replace(/\r\n/g, "\n").trim();
}

function hitungSha256(teks) {
  return crypto.createHash("sha256").update(teks).digest("hex");
}

function kumpulkanMigrasiLanjutan() {
  if (!fs.existsSync(DIR_MIGRASI_LANJUTAN)) return [];
  return fs
    .readdirSync(DIR_MIGRASI_LANJUTAN)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((namaFile) => {
      const rel = `supabase/migrations/${namaFile}`;
      const sql = bacaSql(rel);
      const versi = namaFile.replace(/\.sql$/i, "");
      const barisPertama = sql
        .split("\n")[0]
        ?.replace(/^--\s*/, "")
        .trim();
      const deskripsi = barisPertama || `Migrasi ${versi}`;
      return {
        versi,
        deskripsi,
        berkas: rel,
        sql,
        checksum: hitungSha256(sql),
      };
    });
}

function bangunIsiOutput() {
  const migrasiLanjutan = kumpulkanMigrasiLanjutan();

  const potonganLengkap = [
    ...BERKAS_SUMBER_DASAR.map((rel) => `-- >>> SUMBER: ${rel}\n${bacaSql(rel)}`),
    ...migrasiLanjutan.map((m) => {
      const versiAman = m.versi.replace(/'/g, "''");
      const deskripsiAman = m.deskripsi.replace(/'/g, "''");
      return `-- >>> MIGRASI: ${m.berkas}\n${m.sql}\n\nINSERT INTO public.schema_migrations (version, description)\nVALUES ('${versiAman}', '${deskripsiAman}')\nON CONFLICT (version) DO NOTHING;`;
    }),
  ];

  const sqlGabungan = potonganLengkap.join("\n\n") + "\n";

  const sqlDasarInstaller = bacaSql("supabase/migrasi-installer.sql");
  const daftarMigrasi = [
    {
      versi: "0001_skema_awal",
      deskripsi:
        "Skema dasar ArkanaCBT + tabel rahasia_sistem, schema_migrations, & kolom status instalasi",
      berkas: "supabase/migrasi-installer.sql",
      sql: sqlDasarInstaller,
      checksum: hitungSha256(sqlDasarInstaller),
    },
    ...migrasiLanjutan,
  ];

  const versiTerbaru = daftarMigrasi[daftarMigrasi.length - 1].versi;

  return [
    "// BERKAS INI DIHASILKAN OTOMATIS OLEH scripts/gabung-sql.mjs.",
    "// Jangan edit manual — ubah berkas sumber di folder supabase/ lalu jalankan: node scripts/gabung-sql.mjs",
    "",
    "export interface ItemMigrasiSql {",
    "  versi: string;",
    "  deskripsi: string;",
    "  berkas: string;",
    "  sql: string;",
    "  checksum: string;",
    "}",
    "",
    `export const VERSI_SKEMA_TERBARU = ${JSON.stringify(versiTerbaru)};`,
    "",
    `export const DAFTAR_MIGRASI: ItemMigrasiSql[] = ${JSON.stringify(daftarMigrasi, null, 2)};`,
    "",
    `export const SQL_INSTALASI_LENGKAP = ${JSON.stringify(sqlGabungan)};`,
    "",
  ].join("\n");
}

try {
  const isiBaru = bangunIsiOutput();

  if (modeCek) {
    if (!fs.existsSync(TARGET_OUTPUT)) {
      console.error(
        "[gabung-sql] src/lib/install-sql.generated.ts belum ada. Jalankan: node scripts/gabung-sql.mjs"
      );
      process.exit(1);
    }
    const isiSaatIni = fs
      .readFileSync(TARGET_OUTPUT, "utf8")
      .replace(/\r\n/g, "\n");
    if (isiSaatIni !== isiBaru) {
      console.error(
        "[gabung-sql] src/lib/install-sql.generated.ts tidak sinkron dengan supabase/*.sql. Jalankan: node scripts/gabung-sql.mjs"
      );
      process.exit(1);
    }
    console.log("✓ src/lib/install-sql.generated.ts sinkron dengan supabase/*.sql.");
    process.exit(0);
  }

  fs.writeFileSync(TARGET_OUTPUT, isiBaru, "utf8");
  console.log("✓ Berhasil menghasilkan src/lib/install-sql.generated.ts.");
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
}
