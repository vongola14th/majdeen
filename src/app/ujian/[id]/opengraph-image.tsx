import { ImageResponse } from "next/og";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import { cekAksesKelas } from "@/lib/akses-kelas";
import { ambilPengaturanSitus } from "@/lib/pengaturan";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const alt = "Pratinjau Soal Ujian";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

let cacheFontLatin: ArrayBuffer | null = null;
let cacheFontArab: ArrayBuffer | null = null;

async function muatGoogleFontTtf(family: string): Promise<ArrayBuffer | null> {
  try {
    const cssRes = await fetch(
      `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:wght@700&display=swap`,
      {
        headers: { "User-Agent": "Mozilla/4.0" },
        cache: "force-cache",
      }
    );
    if (!cssRes.ok) return null;
    const css = await cssRes.text();
    const match = css.match(/url\((https:\/\/[^)]+\.ttf)\)/i);
    if (!match?.[1]) return null;
    const fontRes = await fetch(match[1], { cache: "force-cache" });
    if (!fontRes.ok) return null;
    return await fontRes.arrayBuffer();
  } catch {
    return null;
  }
}

async function dapatkanDaftarFont(adaArab: boolean) {
  const daftar: Array<{
    name: string;
    data: ArrayBuffer;
    style: "normal";
    weight: 400 | 700;
  }> = [];

  if (!cacheFontLatin) {
    cacheFontLatin = await muatGoogleFontTtf("Inter");
  }
  if (cacheFontLatin) {
    daftar.push({
      name: "Inter",
      data: cacheFontLatin,
      style: "normal",
      weight: 700,
    });
  }

  if (adaArab) {
    if (!cacheFontArab) {
      cacheFontArab = await muatGoogleFontTtf("Cairo");
    }
    if (cacheFontArab) {
      daftar.push({
        name: "Cairo",
        data: cacheFontArab,
        style: "normal",
        weight: 700,
      });
    }
  }

  return daftar;
}

function formatTeksArabSatori(teks: string): string {
  if (!teks) return "";
  // Satori merender urutan kata per segmen dari kiri ke kanan,
  // sehingga run kata Arab perlu dibalik urutannya & harakat dibersihkan agar rapi.
  const tanpaHarakat = teks.replace(/[\u064B-\u065F\u0670]/g, "");
  return tanpaHarakat.replace(
    /([\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]+(?:\s+[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]+)*)/g,
    (seg) => seg.split(/\s+/).reverse().join(" ")
  );
}

function bersihkanHtml(html: string | null | undefined, maks: number): string {
  if (!html) return "";
  const polos = html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#(\d+);/g, (_, dec) => {
      const n = Number(dec);
      return Number.isFinite(n) && n >= 32 && n < 0x10000 ? String.fromCharCode(n) : " ";
    })
    // Hapus zero-width chars & emoji non-BMP yang bisa memicu error Satori
    .replace(/[\u200B-\u200F\u202A-\u202E\uFEFF]/g, "")
    .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
  const terpotong =
    polos.length <= maks ? polos : `${polos.slice(0, maks - 1).trim()}...`;
  return formatTeksArabSatori(terpotong);
}

export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const adminDb = buatKlienSupabaseAdmin();

  const [pengaturan, hasilUjian] = await Promise.all([
    ambilPengaturanSitus(),
    adminDb
      .from("ujian")
      .select("id, judul, deskripsi, durasi_menit, timer_aktif, jumlah_soal_tampil, status, kelas_id")
      .eq("id", id)
      .maybeSingle(),
  ]);

  const ujianRaw = hasilUjian.data;
  let bolehTampilPratinjau = Boolean(ujianRaw && ujianRaw.status === "terbit");
  if (bolehTampilPratinjau && ujianRaw?.kelas_id) {
    const aksesPublik = await cekAksesKelas(adminDb, ujianRaw.kelas_id, null, null);
    bolehTampilPratinjau = aksesPublik.diizinkan;
  }

  const ujian = bolehTampilPratinjau ? ujianRaw : null;
  let soalPertama: {
    pertanyaan_html: string;
    pilihan_a_html: string;
    pilihan_b_html: string;
    pilihan_c_html: string;
    pilihan_d_html: string;
  } | null = null;
  let jumlahSoalAktif = 0;

  if (bolehTampilPratinjau && ujian) {
    const [hasilSoal, hasilHitung] = await Promise.all([
      adminDb
        .from("soal")
        .select(
          "pertanyaan_html, pilihan_a_html, pilihan_b_html, pilihan_c_html, pilihan_d_html"
        )
        .eq("ujian_id", id)
        .eq("dihapus", false)
        .eq("status", "aktif")
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle(),
      adminDb
        .from("soal")
        .select("id", { count: "exact", head: true })
        .eq("ujian_id", id)
        .eq("dihapus", false)
        .eq("status", "aktif"),
    ]);
    soalPertama = hasilSoal.data;
    jumlahSoalAktif = hasilHitung.count ?? 0;
  }

  const judulUjian = bersihkanHtml(ujian?.judul || "Ujian Online", 80) || "Ujian Online";
  const teksPertanyaan = soalPertama
    ? bersihkanHtml(soalPertama.pertanyaan_html, 170)
    : bersihkanHtml(
        ujian?.deskripsi || "Ikuti latihan & ujian online secara interaktif.",
        170
      );

  const daftarPilihan = soalPertama
    ? [
        { label: "A", teks: bersihkanHtml(soalPertama.pilihan_a_html, 58) },
        { label: "B", teks: bersihkanHtml(soalPertama.pilihan_b_html, 58) },
        { label: "C", teks: bersihkanHtml(soalPertama.pilihan_c_html, 58) },
        { label: "D", teks: bersihkanHtml(soalPertama.pilihan_d_html, 58) },
      ].filter((p) => p.teks.length > 0)
    : [];

  const gabunganTeks = [
    judulUjian,
    teksPertanyaan,
    ...daftarPilihan.map((p) => p.teks),
  ].join(" ");
  const mengandungArab = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(
    gabunganTeks
  );

  const fonts = await dapatkanDaftarFont(mengandungArab);
  const fontFamily = mengandungArab
    ? '"Inter", "Cairo", sans-serif'
    : '"Inter", sans-serif';

  // Layer 1: Render dasar kartu soal #1 tajam penuh (tanpa blur palsu Satori)
  const baseImageRes = new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          padding: "40px 52px",
          backgroundImage:
            "linear-gradient(135deg, #1e1b4b 0%, #1e3a8a 48%, #0f172a 100%)",
          color: "#ffffff",
          fontFamily,
        }}
      >
        {/* Header: Brand & Judul Ujian */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "24px",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "8px",
              maxWidth: "880px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <div
                style={{
                  display: "flex",
                  padding: "6px 14px",
                  borderRadius: "999px",
                  backgroundColor: "rgba(96, 165, 250, 0.22)",
                  border: "1px solid rgba(147, 197, 253, 0.45)",
                  fontSize: "18px",
                  fontWeight: 700,
                  color: "#bfdbfe",
                  letterSpacing: "0.06em",
                }}
              >
                {pengaturan.nama_situs.toUpperCase()}
              </div>
              <div
                style={{
                  display: "flex",
                  padding: "6px 14px",
                  borderRadius: "999px",
                  backgroundColor: "rgba(16, 185, 129, 0.22)",
                  border: "1px solid rgba(110, 231, 183, 0.45)",
                  fontSize: "17px",
                  fontWeight: 700,
                  color: "#a7f3d0",
                }}
              >
                SOAL #1
              </div>
            </div>
            <div
              style={{
                display: "flex",
                fontSize: "38px",
                fontWeight: 700,
                lineHeight: 1.15,
                color: "#ffffff",
              }}
            >
              {judulUjian.length > 52 ? `${judulUjian.slice(0, 51)}...` : judulUjian}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-end",
              gap: "4px",
              padding: "12px 18px",
              borderRadius: "18px",
              backgroundColor: "rgba(255, 255, 255, 0.12)",
              border: "1px solid rgba(255, 255, 255, 0.22)",
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: "15px",
                color: "#cbd5e1",
                fontWeight: 700,
              }}
            >
              {ujian?.timer_aktif ? `${ujian.durasi_menit} Menit` : "Bebas Waktu"}
            </div>
            <div
              style={{
                display: "flex",
                fontSize: "15px",
                color: "#93c5fd",
                fontWeight: 700,
              }}
            >
              {`${
                ujian
                  ? jumlahSoalAktif > 0
                    ? Math.min(ujian.jumlah_soal_tampil, jumlahSoalAktif)
                    : ujian.jumlah_soal_tampil
                  : 10
              } Soal`}
            </div>
          </div>
        </div>

        {/* Kartu Cuplikan Soal #1 & Pilihan Jawaban */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            marginTop: "22px",
            padding: "28px 34px",
            borderRadius: "28px",
            backgroundColor: "rgba(255, 255, 255, 0.98)",
            color: "#0f172a",
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: "26px",
              fontWeight: 700,
              lineHeight: 1.4,
              color: "#0f172a",
            }}
          >
            {teksPertanyaan || "Kerjakan soal ujian ini sekarang."}
          </div>

          {daftarPilihan.length > 0 && (
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "12px",
                marginTop: "20px",
              }}
            >
              {daftarPilihan.map((opsi) => (
                <div
                  key={opsi.label}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                    width: "49%",
                    padding: "12px 16px",
                    borderRadius: "16px",
                    backgroundColor: "#f8fafc",
                    border: "1.5px solid #e2e8f0",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: "34px",
                      height: "34px",
                      borderRadius: "10px",
                      backgroundColor: "#2563eb",
                      color: "#ffffff",
                      fontSize: "18px",
                      fontWeight: 700,
                      flexShrink: 0,
                    }}
                  >
                    {opsi.label}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      fontSize: "19px",
                      fontWeight: 700,
                      color: "#334155",
                      lineHeight: 1.25,
                    }}
                  >
                    {opsi.teks}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    ),
    {
      ...size,
      ...(fonts.length > 0 ? { fonts } : {}),
    }
  );

  try {
    const { default: sharp } = await import("sharp");
    const baseBuf = Buffer.from(await baseImageRes.arrayBuffer());

    // Layer 2: Gaussian blur halus sungguhan (sigma 15) di-mask secara gradual dari tengah (36%) ke bawah (100%)
    const blurredFull = await sharp(baseBuf).blur(15).ensureAlpha().toBuffer();
    const maskSvg = Buffer.from(`
      <svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="gradBlur" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="white" stop-opacity="0"/>
            <stop offset="36%" stop-color="white" stop-opacity="0"/>
            <stop offset="56%" stop-color="white" stop-opacity="0.72"/>
            <stop offset="74%" stop-color="white" stop-opacity="1"/>
            <stop offset="100%" stop-color="white" stop-opacity="1"/>
          </linearGradient>
        </defs>
        <rect width="1200" height="630" fill="url(#gradBlur)"/>
      </svg>
    `);
    const maskedBlur = await sharp(blurredFull)
      .composite([{ input: maskSvg, blend: "dest-in" }])
      .png()
      .toBuffer();

    // Layer 3: Teks ajakan & tombol Kerjakan Sekarang tajam di atas gradual blur
    const ctaRes = new ImageResponse(
      (
        <div
          style={{
            width: "1200px",
            height: "630px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "flex-end",
            backgroundColor: "transparent",
            fontFamily,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              width: "1200px",
              padding: "32px 52px 34px 52px",
              backgroundImage:
                "linear-gradient(180deg, rgba(15,23,42,0) 0%, rgba(15,23,42,0.52) 55%, rgba(15,23,42,0.86) 100%)",
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: "19px",
                fontWeight: 700,
                color: "#ffffff",
              }}
            >
              Buka tautan untuk menjawab soal ini dan lihat hasil langsung
            </div>
            <div
              style={{
                display: "flex",
                padding: "12px 24px",
                borderRadius: "14px",
                backgroundImage: "linear-gradient(90deg, #2563eb, #4f46e5)",
                color: "#ffffff",
                fontSize: "18px",
                fontWeight: 700,
              }}
            >
              Kerjakan Sekarang
            </div>
          </div>
        </div>
      ),
      {
        ...size,
        ...(fonts.length > 0 ? { fonts } : {}),
      }
    );
    const ctaBuf = Buffer.from(await ctaRes.arrayBuffer());

    const finalPng = await sharp(baseBuf)
      .composite([
        { input: maskedBlur, blend: "over" },
        { input: ctaBuf, blend: "over" },
      ])
      .png()
      .toBuffer();

    return new Response(new Uint8Array(finalPng), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public, max-age=60, s-maxage=300",
      },
    });
  } catch {
    return baseImageRes;
  }
}
