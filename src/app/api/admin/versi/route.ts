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

    let versiTerbaru = "";
    let tautanRilis = `https://github.com/${REPO_PUBLIK}/releases`;

    // 1. Cek bebas rate-limit via redirect 302 pada github.com/<repo>/releases/latest
    const resRedirect = await fetch(
      `https://github.com/${REPO_PUBLIK}/releases/latest`,
      {
        method: "HEAD",
        redirect: "manual",
        headers: { "User-Agent": "ArkanaCBT-VersionCheck" },
        next: { revalidate: 900 },
        signal: AbortSignal.timeout(4000),
      }
    ).catch(() => null);

    const lokasi = resRedirect?.headers.get("location") || "";
    const matchTag = lokasi.match(/\/releases\/tag\/([^/?#]+)/i);
    if (matchTag?.[1]) {
      const tagAsli = decodeURIComponent(matchTag[1]);
      versiTerbaru = tagAsli.replace(/^v/i, "");
      tautanRilis = lokasi;
    }

    // 2. Fallback bebas rate-limit via raw package.json di branch main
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
