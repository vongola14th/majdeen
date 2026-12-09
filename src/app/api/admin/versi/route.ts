import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import pkg from "../../../../../package.json";

export const dynamic = "force-dynamic";

const REPO_PUBLIK = "azulzulzul/arkanacbt";

const ISI_WORKFLOW_UPDATE = `name: Update ArkanaCBT
on:
  workflow_dispatch:
permissions:
  contents: write
jobs:
  update:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - name: Tarik versi terbaru ArkanaCBT
        run: |
          git config user.name "ArkanaCBT Updater"
          git config user.email "updater@arkanacbt.local"
          git remote add upstream https://github.com/${REPO_PUBLIK}.git
          git fetch upstream main
          git merge upstream/main --allow-unrelated-histories -X theirs --no-edit
          git push origin HEAD:main
`;

export interface EntriChangelog {
  versi: string;
  tanggal: string;
  catatan: string[];
}

function parseSemver(versi: string): [number, number, number] {
  const bersih = versi.trim().replace(/^v/i, "").split("-")[0] || "0.0.0";
  const bagian = bersih.split(".").map((n) => Number.parseInt(n, 10) || 0);
  return [bagian[0] || 0, bagian[1] || 0, bagian[2] || 0];
}

function apakahLebihBaru(kandidat: string, saatIni: string): boolean {
  const [a1, a2, a3] = parseSemver(kandidat);
  const [b1, b2, b3] = parseSemver(saatIni);
  if (a1 !== b1) return a1 > b1;
  if (a2 !== b2) return a2 > b2;
  return a3 > b3;
}

function parseChangelogMarkdown(isi: string): EntriChangelog[] {
  const hasil: EntriChangelog[] = [];
  let entriAktif: EntriChangelog | null = null;

  for (const barisMentah of isi.replace(/\r\n/g, "\n").split("\n")) {
    const baris = barisMentah.trim();
    const matchHeader = baris.match(
      /^##\s+\[?v?([0-9]+\.[0-9]+\.[0-9]+[^\]]*)\]?(?:\s*-\s*(.+))?$/i
    );
    if (matchHeader) {
      if (entriAktif) hasil.push(entriAktif);
      entriAktif = {
        versi: matchHeader[1].trim(),
        tanggal: (matchHeader[2] || "").trim(),
        catatan: [],
      };
      continue;
    }

    if (entriAktif && baris.startsWith("- ")) {
      const teks = baris.slice(2).replace(/\*\*/g, "").trim();
      if (teks) entriAktif.catatan.push(teks);
    }
  }

  if (entriAktif) hasil.push(entriAktif);
  return hasil.slice(0, 5);
}

async function ambilChangelog(): Promise<EntriChangelog[]> {
  try {
    const resRemote = await fetch(
      `https://raw.githubusercontent.com/${REPO_PUBLIK}/main/CHANGELOG.md`,
      {
        headers: { "User-Agent": "ArkanaCBT-VersionCheck" },
        next: { revalidate: 900 },
        signal: AbortSignal.timeout(3500),
      }
    );
    if (resRemote.ok) {
      const teks = await resRemote.text();
      const parsed = parseChangelogMarkdown(teks);
      if (parsed.length > 0) return parsed;
    }
  } catch {
    // Fallback ke berkas lokal jika offline
  }

  try {
    const lokalPath = path.join(process.cwd(), "CHANGELOG.md");
    if (fs.existsSync(lokalPath)) {
      return parseChangelogMarkdown(fs.readFileSync(lokalPath, "utf8"));
    }
  } catch {
    // Abaikan
  }
  return [];
}

export async function GET() {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || sesi.profil.peran !== "admin") {
      return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
    }

    const versiSaatIni = pkg.version || "1.0.0";

    if (
      (process.env.NONAKTIFKAN_CEK_UPDATE || "").trim().toLowerCase() === "true"
    ) {
      return NextResponse.json({
        aktif: false,
        adaUpdate: false,
        versiSaatIni,
        changelog: [],
      });
    }

    let versiTerbaru = "";
    let tautanRilis = `https://github.com/${REPO_PUBLIK}/releases`;

    const [resRedirect, changelog] = await Promise.all([
      fetch(`https://github.com/${REPO_PUBLIK}/releases/latest`, {
        method: "HEAD",
        redirect: "manual",
        headers: { "User-Agent": "ArkanaCBT-VersionCheck" },
        next: { revalidate: 900 },
        signal: AbortSignal.timeout(4000),
      }).catch(() => null),
      ambilChangelog(),
    ]);

    const lokasi = resRedirect?.headers.get("location") || "";
    const matchTag = lokasi.match(/\/releases\/tag\/([^/?#]+)/i);
    if (matchTag?.[1]) {
      const tagAsli = decodeURIComponent(matchTag[1]);
      versiTerbaru = tagAsli.replace(/^v/i, "");
      tautanRilis = lokasi;
    }

    if (!versiTerbaru) {
      const resRaw = await fetch(
        `https://raw.githubusercontent.com/${REPO_PUBLIK}/main/package.json`,
        {
          headers: { "User-Agent": "ArkanaCBT-VersionCheck" },
          next: { revalidate: 900 },
          signal: AbortSignal.timeout(4000),
        }
      ).catch(() => null);

      if (resRaw?.ok) {
        const dataPkg = (await resRaw.json()) as { version?: string };
        if (dataPkg.version) {
          versiTerbaru = dataPkg.version.replace(/^v/i, "");
        }
      }
    }

    const adaUpdate = Boolean(
      versiTerbaru && apakahLebihBaru(versiTerbaru, versiSaatIni)
    );

    // Deteksi otomatis repositori GitHub milik pengguna dari env bawaan Vercel
    const repoOwner = (process.env.VERCEL_GIT_REPO_OWNER || "").trim();
    const repoSlug = (process.env.VERCEL_GIT_REPO_SLUG || "").trim();
    const repoBranch = (process.env.VERCEL_GIT_COMMIT_REF || "main").trim();
    const repoTerdeteksi = Boolean(repoOwner && repoSlug);

    const tautanRepoPengguna = repoTerdeteksi
      ? `https://github.com/${encodeURIComponent(repoOwner)}/${encodeURIComponent(repoSlug)}`
      : null;
    const tautanCodespace = repoTerdeteksi
      ? `https://github.com/codespaces/new?hide_repo_select=true&ref=${encodeURIComponent(repoBranch)}&repo=${encodeURIComponent(`${repoOwner}/${repoSlug}`)}`
      : "https://github.com/codespaces/new";
    const tautanPasangWorkflow = repoTerdeteksi
      ? `https://github.com/${encodeURIComponent(repoOwner)}/${encodeURIComponent(repoSlug)}/new/${encodeURIComponent(repoBranch)}?filename=${encodeURIComponent(".github/workflows/update-arkanacbt.yml")}&value=${encodeURIComponent(ISI_WORKFLOW_UPDATE)}`
      : null;
    const tautanJalankanWorkflow = repoTerdeteksi
      ? `https://github.com/${encodeURIComponent(repoOwner)}/${encodeURIComponent(repoSlug)}/actions/workflows/update-arkanacbt.yml`
      : null;

    return NextResponse.json({
      aktif: true,
      adaUpdate,
      versiSaatIni,
      versiTerbaru: versiTerbaru || versiSaatIni,
      tautanRilis,
      tautanRepoPengguna,
      tautanCodespace,
      tautanPasangWorkflow,
      tautanJalankanWorkflow,
      changelog,
    });
  } catch {
    return NextResponse.json({
      aktif: true,
      adaUpdate: false,
      versiSaatIni: pkg.version || "1.0.0",
      changelog: [],
    });
  }
}
