import { ImageResponse } from "next/og";
import { ambilPengaturanSitus } from "@/lib/pengaturan";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const alt = "ArkanaCBT — Murojaah & Ujian Online";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default async function OpenGraphImageUtama() {
  const pengaturan = await ambilPengaturanSitus();
  const namaSitus = pengaturan.nama_situs || "ArkanaCBT";
  const logoUrl = pengaturan.logo_url?.trim() || null;
  const judulUtama =
    pengaturan.hero_judul?.trim() ||
    "Murojaah & Ujian Online Modern, Jelas, dan Mudah Diakses";
  const deskripsi =
    pengaturan.teks_sambutan?.trim() ||
    pengaturan.hero_deskripsi?.trim() ||
    "Latihan soal interaktif, pembahasan lengkap, dan sertifikat digital ber-QR.";

  let jumlahUjianAktif = 0;
  try {
    const adminDb = buatKlienSupabaseAdmin();
    const { count } = await adminDb
      .from("ujian")
      .select("id", { count: "exact", head: true })
      .eq("status", "terbit");
    jumlahUjianAktif = count ?? 0;
  } catch {
    jumlahUjianAktif = 0;
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          background:
            "linear-gradient(135deg, #0f172a 0%, #1e293b 42%, #1e3a8a 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        {/* Aksen Latar */}
        <div
          style={{
            position: "absolute",
            top: "-120px",
            right: "-90px",
            width: "420px",
            height: "420px",
            borderRadius: "9999px",
            background: "rgba(59, 130, 246, 0.22)",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: "-140px",
            left: "-100px",
            width: "360px",
            height: "360px",
            borderRadius: "9999px",
            background: "rgba(99, 102, 241, 0.2)",
          }}
        />

        {/* Baris Atas: Logo & Nama Situs + Badge */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
            <div
              style={{
                width: "68px",
                height: "68px",
                borderRadius: "20px",
                background: "linear-gradient(135deg, #2563eb, #4f46e5)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
                border: "2px solid rgba(255,255,255,0.22)",
              }}
            >
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoUrl}
                  alt={namaSitus}
                  width={68}
                  height={68}
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              ) : (
                <svg
                  width="36"
                  height="36"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z" />
                  <path d="M22 10v6" />
                  <path d="M6 12.5V16a6 6 0 0 0 12 0v-3.5" />
                </svg>
              )}
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span
                style={{
                  fontSize: "28px",
                  fontWeight: 800,
                  letterSpacing: "-0.02em",
                }}
              >
                {namaSitus}
              </span>
              <span
                style={{
                  fontSize: "15px",
                  color: "#93c5fd",
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                }}
              >
                Portal Murojaah &amp; Ujian Online
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              padding: "10px 20px",
              borderRadius: "9999px",
              background: "rgba(16, 185, 129, 0.18)",
              border: "1px solid rgba(52, 211, 153, 0.45)",
              fontSize: "18px",
              fontWeight: 700,
              color: "#a7f3d0",
            }}
          >
            <span>
              {jumlahUjianAktif > 0
                ? `${jumlahUjianAktif} Paket Ujian Aktif`
                : "Terbuka Untuk Umum"}
            </span>
          </div>
        </div>

        {/* Tengah: Kartu Konten Utama (Safe Zone 80%) */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "18px",
            background: "rgba(255, 255, 255, 0.08)",
            border: "1px solid rgba(255, 255, 255, 0.16)",
            borderRadius: "28px",
            padding: "36px 42px",
          }}
        >
          <div
            style={{
              fontSize: "42px",
              fontWeight: 800,
              lineHeight: 1.2,
              letterSpacing: "-0.02em",
              color: "#ffffff",
            }}
          >
            {judulUtama.length > 82
              ? `${judulUtama.slice(0, 79)}...`
              : judulUtama}
          </div>
          <div
            style={{
              fontSize: "22px",
              lineHeight: 1.45,
              color: "#cbd5e1",
            }}
          >
            {deskripsi.length > 145
              ? `${deskripsi.slice(0, 142)}...`
              : deskripsi}
          </div>
        </div>

        {/* Bawah: CTA */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <span style={{ fontSize: "20px", color: "#94a3b8", fontWeight: 600 }}>
            Nyaman di HP maupun Komputer • Pembahasan &amp; Sertifikat QR
          </span>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "14px 28px",
              borderRadius: "16px",
              background: "#2563eb",
              color: "#ffffff",
              fontSize: "20px",
              fontWeight: 800,
            }}
          >
            Mulai Murojaah Sekarang →
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
