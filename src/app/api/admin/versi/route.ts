import { NextResponse } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import pkg from "../../../../../package.json";

export const dynamic = "force-dynamic";

const REPO_PUBLIK = "azulzulzul/arkanacbt";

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
      });
    }

    const headers = {
      Accept: "application/vnd.github+json",
      "User-Agent": "ArkanaCBT-VersionCheck",
    };

    let versiTerbaru = "";
    let tautanRilis = `https://github.com/${REPO_PUBLIK}/releases`;

    // 1. Coba ambil dari GitHub Releases terlebih dahulu
    const resRelease = await fetch(
      `https://api.github.com/repos/${REPO_PUBLIK}/releases/latest`,
      { headers, next: { revalidate: 3600 } }
    ).catch(() => null);

    if (resRelease?.ok) {
      const data = (await resRelease.json()) as {
        tag_name?: string;
        html_url?: string;
      };
      if (data.tag_name) {
        versiTerbaru = data.tag_name.replace(/^v/i, "");
        if (data.html_url) tautanRilis = data.html_url;
      }
    }

    // 2. Fallback ke tag Git terbaru jika belum ada GitHub Release formal
    if (!versiTerbaru) {
      const resTags = await fetch(
        `https://api.github.com/repos/${REPO_PUBLIK}/tags?per_page=1`,
        { headers, next: { revalidate: 3600 } }
      ).catch(() => null);

      if (resTags?.ok) {
        const tags = (await resTags.json()) as Array<{ name?: string }>;
        if (tags[0]?.name) {
          versiTerbaru = tags[0].name.replace(/^v/i, "");
          tautanRilis = `https://github.com/${REPO_PUBLIK}/releases/tag/${encodeURIComponent(tags[0].name)}`;
        }
      }
    }

    const adaUpdate = Boolean(
      versiTerbaru && apakahLebihBaru(versiTerbaru, versiSaatIni)
    );

    return NextResponse.json({
      aktif: true,
      adaUpdate,
      versiSaatIni,
      versiTerbaru: versiTerbaru || versiSaatIni,
      tautanRilis,
    });
  } catch {
    return NextResponse.json({
      aktif: true,
      adaUpdate: false,
      versiSaatIni: pkg.version || "1.0.0",
    });
  }
}
