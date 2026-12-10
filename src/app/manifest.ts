import type { MetadataRoute } from "next";
import { ambilPengaturanSitusSegar } from "@/lib/pengaturan";

export const dynamic = "force-dynamic";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const pengaturan = await ambilPengaturanSitusSegar();
  const nama = pengaturan.nama_situs || "ArkanaCBT";
  const versiIkon = pengaturan.updated_at
    ? String(Date.parse(pengaturan.updated_at) || "1")
    : "1";

  return {
    id: "/",
    name: nama,
    short_name: nama,
    description:
      pengaturan.teks_sambutan ||
      pengaturan.deskripsi_situs ||
      `Portal belajar dan ujian online ${nama}.`,
    start_url: "/login",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f4f7fb",
    theme_color: "#1e3a8a",
    lang: "id",
    icons: [
      {
        src: `/pwa-icon/192?v=${versiIkon}`,
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: `/pwa-icon/512?v=${versiIkon}`,
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: `/pwa-icon/512?maskable=1&v=${versiIkon}`,
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    screenshots: [
      {
        src: `/pwa-screenshot/mobile?v=${versiIkon}`,
        sizes: "540x960",
        type: "image/png",
        form_factor: "narrow",
        label: `Tampilan Mobile ${nama}`,
      },
      {
        src: `/pwa-screenshot/desktop?v=${versiIkon}`,
        sizes: "1280x720",
        type: "image/png",
        form_factor: "wide",
        label: `Tampilan Desktop ${nama}`,
      },
    ],
  };
}
