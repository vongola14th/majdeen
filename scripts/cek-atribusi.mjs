import crypto from "crypto";
import fs from "fs";
import path from "path";

const root = process.cwd();

const HASH_WAJIB = {
  "src/lib/atribusi.ts":
    "aaf932af267ada67a01ab1c410e036a47ad94b2b440174dba95e07a0b835efa0",
  "src/components/KreditArkana.tsx":
    "3d7808059ac880c402cb798357684f29918c14bac3720b84c20f285d317b169c",
};

// Mendeteksi kelas penyembunyi murni (bukan breakpoint responsif seperti lg:hidden / sm:hidden)
const POLA_SEMBUNYI_LANGSUNG =
  /(?:^|[\s"'`])(?!sm:|md:|lg:|xl:|2xl:)(?:hidden|sr-only|opacity-0|invisible|scale-0)(?:$|[\s"'`])|display\s*:\s*["']?none|visibility\s*:\s*["']?hidden/i;

// Mendeteksi kondisional falsy tepat sebelum <KreditArkana />
const POLA_FALSY =
  /(?:false|0|null|undefined)\s*(?:&&|\?)\s*[\s\S]{0,60}<KreditArkana\b/i;

function bacaNormal(rel) {
  const full = path.join(root, rel);
  if (!fs.existsSync(full)) {
    throw new Error(`[ArkanaCBT] Berkas atribusi wajib hilang: ${rel}`);
  }
  return fs.readFileSync(full, "utf8").replace(/\r\n/g, "\n");
}

function hitungSha256(teks) {
  return crypto.createHash("sha256").update(teks).digest("hex");
}

function hapusKomentar(kode) {
  return kode
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");
}

try {
  // 1. Verifikasi checksum SHA-256 file inti atribusi
  for (const [rel, hashTarget] of Object.entries(HASH_WAJIB)) {
    const isi = bacaNormal(rel);
    const hashAktual = hitungSha256(isi);
    if (hashAktual !== hashTarget) {
      throw new Error(
        `[ArkanaCBT] Integritas berkas ${rel} berubah (SHA-256 tidak cocok). Atribusi pembuat tidak boleh dihapus atau dimodifikasi. Lihat LICENSE & NOTICE.`
      );
    }
  }

  // 2. Verifikasi berkas hukum (LICENSE & NOTICE)
  for (const docHukum of ["LICENSE", "NOTICE"]) {
    const isiDoc = bacaNormal(docHukum);
    if (
      !isiDoc.includes("Azul (Andika Zulfa Saputra)") ||
      !isiDoc.includes("https://instagram.com/andika.zulfa")
    ) {
      throw new Error(
        `[ArkanaCBT] Berkas ${docHukum} tidak memuat atribusi resmi pembuat.`
      );
    }
  }

  // 3. Verifikasi globals.css tidak menyembunyikan atribusi via CSS
  const cssGlobal = hapusKomentar(bacaNormal("src/app/globals.css"));
  if (
    /(?:arkana-credit|andika\.zulfa|instagram\.com\/andika)[\s\S]{0,120}(?:display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0)/i.test(
      cssGlobal
    )
  ) {
    throw new Error(
      "[ArkanaCBT] Terdeteksi aturan CSS penyembunyi atribusi di src/app/globals.css. Lihat LICENSE."
    );
  }

  // 4. Verifikasi titik render <KreditArkana /> (tanpa komentar, falsy, atau wrapper hidden)
  const titikWajib = [
    { file: "src/components/LandingBawaan.tsx", minimal: 1 },
    { file: "src/components/LoginForm.tsx", minimal: 1 },
    { file: "src/components/AdminSidebar.tsx", minimal: 1 }, // desktop sidebar
    { file: "src/components/PengaturanSitus.tsx", minimal: 1 }, // footer pengaturan admin
    { file: "src/components/AppShellPeserta.tsx", minimal: 2 }, // desktop sidebar + mobile footer
    { file: "src/app/verify/[kode]/page.tsx", minimal: 1 },
    { file: "src/app/page.tsx", minimal: 1 }, // fallback landing custom
  ];

  for (const { file, minimal } of titikWajib) {
    const bersih = hapusKomentar(bacaNormal(file));
    const matches = [...bersih.matchAll(/<KreditArkana\b[^>]*\/?>/g)];
    if (matches.length < minimal) {
      throw new Error(
        `[ArkanaCBT] Atribusi <KreditArkana /> wajib tampil minimal ${minimal}x pada ${file} (ditemukan ${matches.length}). Lihat LICENSE.`
      );
    }

    if (POLA_FALSY.test(bersih)) {
      throw new Error(
        `[ArkanaCBT] Atribusi <KreditArkana /> dibungkus kondisi falsy pada ${file}. Lihat LICENSE.`
      );
    }

    for (const m of matches) {
      // Cek tag <KreditArkana> sendiri
      if (POLA_SEMBUNYI_LANGSUNG.test(m[0])) {
        throw new Error(
          `[ArkanaCBT] Atribusi <KreditArkana /> disembunyikan langsung pada ${file}. Lihat LICENSE.`
        );
      }

      // Cek pembungkus langsung (abaikan sibling yang sudah ditutup seperti <span className="hidden md:inline">...</span>)
      const idx = m.index ?? 0;
      const sebelum = bersih
        .slice(Math.max(0, idx - 220), idx)
        .replace(/<([a-zA-Z0-9]+)\b[^>]*>[\s\S]*?<\/\1>/g, "")
        .replace(/<[a-zA-Z0-9]+\b[^>]*\/>/g, "");
      const tagTerakhir = sebelum.match(/<[a-zA-Z0-9]+\b[^>]*>(?![\s\S]*<[a-zA-Z0-9]+\b[^>]*>)/);
      if (tagTerakhir && POLA_SEMBUNYI_LANGSUNG.test(tagTerakhir[0])) {
        throw new Error(
          `[ArkanaCBT] Elemen pembungkus <KreditArkana /> disembunyikan pada ${file}. Lihat LICENSE.`
        );
      }
    }
  }

  console.log("✓ Pemeriksaan integritas & SHA-256 atribusi ArkanaCBT lolos.");
} catch (err) {
  console.error("\n" + (err instanceof Error ? err.message : String(err)) + "\n");
  process.exit(1);
}
