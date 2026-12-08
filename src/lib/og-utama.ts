import type { Metadata } from "next";
import { headers } from "next/headers";
import { ambilPengaturanSitus } from "@/lib/pengaturan";
import { ambilOriginSitus } from "@/lib/situs";

export async function buatMetadataWebUtama(): Promise<Metadata> {
  const [pengaturan, h] = await Promise.all([
    ambilPengaturanSitus(),
    headers(),
  ]);

  const origin = ambilOriginSitus(null, h);
  const namaSitus = pengaturan.nama_situs || "ArkanaCBT";
  const judulOg = pengaturan.hero_judul?.trim()
    ? `${namaSitus} — ${pengaturan.hero_judul.trim()}`
    : `${namaSitus} — Platform Murojaah & Ujian Online`;
  const deskripsiRaw =
    pengaturan.teks_sambutan?.trim() ||
    pengaturan.hero_deskripsi?.trim() ||
    `Yuk murojaah dan latihan soal online bersama di ${namaSitus}. Mudah diakses dari HP maupun komputer.`;
  const deskripsiOg =
    deskripsiRaw.length > 140
      ? `${deskripsiRaw.slice(0, 137)}...`
      : deskripsiRaw;

  const ogImageUrl = `${origin}/opengraph-image`;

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
          type: "image/png",
          alt: `${namaSitus} — Murojaah & Ujian Online`,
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
