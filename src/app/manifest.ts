import type { MetadataRoute } from "next";
import { ambilPengaturanSitus } from "@/lib/pengaturan";

export const dynamic = "force-dynamic";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const pengaturan = await ambilPengaturanSitus();
  const nama = pengaturan.nama_situs || "ArkanaCBT";

  return {
    name: `${nama} — Sistem Ulangan Online`,
    short_name: nama,
    description:
      pengaturan.deskripsi_situs ||
      "Sistem latihan dan ulangan pilihan ganda online yang nyaman di handphone maupun komputer.",
    start_url: "/ujian",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f4f7fb",
    theme_color: "#1e3a8a",
    lang: "id",
    icons: [
      {
        src: "/pwa-icon/192",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/pwa-icon/512",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/pwa-icon/512?maskable=1",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
