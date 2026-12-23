import type { Metadata } from "next";
import { headers } from "next/headers";
import { ambilPengaturanSitus } from "@/lib/pengaturan";
import { ambilOriginSitus } from "@/lib/situs";

const DESKRIPSI_SEO_DEFAULT =
  "Platform CBT & evaluasi kajian open-source, zero-cost & mobile-first. Ujian anti-curang, sertifikat QR otomatis, Tanya Ustadz anonim, & hafalan Juz 30.";

export async function buatMetadataWebUtama(
  mode: "landing" | "login" = "landing"
): Promise<Metadata> {
  const [pengaturan, h] = await Promise.all([
    ambilPengaturanSitus(),
    headers(),
  ]);

  const origin = ambilOriginSitus(null, h);
  const namaSitus = pengaturan.nama_situs || "ArkanaCBT";

  const judulOg =
    mode === "login"
      ? `Masuk · ${namaSitus}`
      : `${namaSitus} — Ujian Online & Evaluasi Kajian`;

  const deskripsiRaw =
    mode === "login"
      ? pengaturan.teks_sambutan?.trim() ||
        `Masuk ke portal ${namaSitus} untuk mengikuti evaluasi kajian, unduh sertifikat QR, dan murojaah Juz 30.`
      : pengaturan.deskripsi_situs?.trim() || DESKRIPSI_SEO_DEFAULT;

  const deskripsiOg =
    deskripsiRaw.length > 158
      ? `${deskripsiRaw.slice(0, 155).trim()}...`
      : deskripsiRaw;

  const ogImageUrl = `${origin}/opengraph-image?v=2`;

  return {
    title: judulOg,
    description: deskripsiOg,
    openGraph: {
      title: judulOg,
      description: deskripsiOg,
      type: "website",
      url: origin,
      siteName: namaSitus,
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          type: "image/jpeg",
          alt: `${namaSitus} — Ujian Online & Evaluasi Kajian`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: judulOg,
      description: deskripsiOg,
      images: [ogImageUrl],
    },
  };
}
