import { ImageResponse } from "next/og";
import { ambilPengaturanSitus } from "@/lib/pengaturan";
import {
  angkaArabIndik,
  buatDaftarLevelSurat,
  buatOpsiUbinKata,
  DAFTAR_SURAT_JUZ30,
  INDEKS_KATA_JUZ30,
  muatDataSuratJuz30,
} from "@/lib/juz30";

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

async function dapatkanDaftarFont() {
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

function bersihkanTeksLatin(teks: string, maks: number): string {
  const polos = teks
    .replace(/[\u200B-\u200F\u202A-\u202E\uFEFF]/g, "")
    .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
  return polos.length <= maks ? polos : `${polos.slice(0, maks - 1).trim()}...`;
}

function BulatanAyatOg({ nomor }: { nomor: number }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        minWidth: "34px",
        height: "34px",
        padding: "0 8px",
        borderRadius: "999px",
        border: "2px solid #059669",
        color: "#047857",
        fontSize: "19px",
        fontWeight: 700,
      }}
    >
      {angkaArabIndik(nomor)}
    </div>
  );
}

export async function buatGambarOgJuz30(searchParams: URLSearchParams) {
  const pengaturan = await ambilPengaturanSitus();
  const namaSitus = bersihkanTeksLatin(pengaturan.nama_situs || "Arkana", 32);
  const fonts = await dapatkanDaftarFont();

  const suratParam = Number(searchParams.get("s") || "");
  const bintangParam = Number(searchParams.get("b") || "");
  const modeParam = searchParams.get("m") === "murojaah" ? "murojaah" : "menghafal";

  // ── MODE HASIL SELESAI ──
  if (
    Number.isInteger(suratParam) &&
    suratParam >= 78 &&
    suratParam <= 114 &&
    Number.isInteger(bintangParam) &&
    bintangParam >= 1 &&
    bintangParam <= 3
  ) {
    const metaSurat =
      DAFTAR_SURAT_JUZ30.surat.find((s) => s.nomor === suratParam) ||
      DAFTAR_SURAT_JUZ30.surat[DAFTAR_SURAT_JUZ30.surat.length - 1];
    const akurasi = Math.min(100, Math.max(0, Number(searchParams.get("a") || "100")));
    const xp = Math.max(10, Number(searchParams.get("xp") || "50"));
    const comboMaks = Math.max(0, Number(searchParams.get("cm") || "0"));
    const namaPeserta = bersihkanTeksLatin(searchParams.get("n") || "Peserta", 26);
    const adalahMurojaah = modeParam === "murojaah";

    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "46px 56px",
            background: adalahMurojaah
              ? "linear-gradient(135deg, #064E3B 0%, #0F172A 58%, #451A03 100%)"
              : "linear-gradient(135deg, #064E3B 0%, #0F172A 58%, #1E3A8A 100%)",
            fontFamily: "Inter, Cairo, sans-serif",
            color: "#F8FAFC",
          }}
        >
          {/* Baris Atas */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "46px",
                  height: "46px",
                  borderRadius: "14px",
                  background: "linear-gradient(135deg, #10B981, #0D9488)",
                  fontSize: "24px",
                  fontWeight: 700,
                }}
              >
                {namaSitus.slice(0, 1).toUpperCase()}
              </div>
              <div style={{ display: "flex", flexDirection: "column" }}>
                <span style={{ fontSize: "22px", fontWeight: 700, color: "#FFFFFF" }}>
                  {namaSitus}
                </span>
                <span style={{ fontSize: "15px", color: "#94A3B8" }}>
                  Mini-Game Hafalan Juz 30
                </span>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                padding: "10px 22px",
                borderRadius: "999px",
                background: adalahMurojaah ? "#F59E0B" : "#2563EB",
                color: "#FFFFFF",
                fontSize: "18px",
                fontWeight: 700,
              }}
            >
              {adalahMurojaah ? "Mode Murojaah" : "Mode Menghafal"}
            </div>
          </div>

          {/* Kartu Tengah */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              background: "rgba(255, 255, 255, 0.96)",
              color: "#0F172A",
              borderRadius: "32px",
              padding: "36px 48px",
              boxShadow: "0 24px 60px rgba(0, 0, 0, 0.35)",
              gap: "16px",
            }}
          >
            <span style={{ fontSize: "20px", fontWeight: 700, color: "#059669" }}>
              {namaPeserta} menuntaskan
            </span>

            <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
              <span style={{ fontSize: "42px", fontWeight: 700, color: "#0F172A" }}>
                QS {metaSurat.nomor} • {metaSurat.nama_latin}
              </span>
              <span
                style={{
                  fontSize: "42px",
                  fontWeight: 700,
                  color: "#047857",
                  fontFamily: "Cairo, sans-serif",
                }}
              >
                {formatTeksArabSatori(metaSurat.nama_arab)}
              </span>
            </div>

            {/* 3 Bintang */}
            <div style={{ display: "flex", alignItems: "center", gap: "16px", margin: "4px 0" }}>
              {[1, 2, 3].map((n) => {
                const nyala = n <= bintangParam;
                return (
                  <svg
                    key={n}
                    width={n === 2 ? "62" : "50"}
                    height={n === 2 ? "62" : "50"}
                    viewBox="0 0 24 24"
                    fill={nyala ? (adalahMurojaah ? "#F59E0B" : "#2563EB") : "#CBD5E1"}
                  >
                    <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                  </svg>
                );
              })}
            </div>

            {/* 3 Pill Statistik */}
            <div style={{ display: "flex", alignItems: "center", gap: "16px", marginTop: "6px" }}>
              <div
                style={{
                  display: "flex",
                  padding: "10px 22px",
                  borderRadius: "16px",
                  background: "#ECFDF5",
                  color: "#065F46",
                  fontSize: "20px",
                  fontWeight: 700,
                }}
              >
                Akurasi {akurasi}%
              </div>
              <div
                style={{
                  display: "flex",
                  padding: "10px 22px",
                  borderRadius: "16px",
                  background: "#FEF3C7",
                  color: "#92400E",
                  fontSize: "20px",
                  fontWeight: 700,
                }}
              >
                Combo x{comboMaks}
              </div>
              <div
                style={{
                  display: "flex",
                  padding: "10px 22px",
                  borderRadius: "16px",
                  background: "#EFF6FF",
                  color: "#1E40AF",
                  fontSize: "20px",
                  fontWeight: 700,
                }}
              >
                +{xp} XP
              </div>
            </div>
          </div>

          {/* Footer Ajakan */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: "19px", color: "#CBD5E1" }}>
              Alhamdulillah! Yuk uji hafalan Juz 30 kamu sekarang.
            </span>
            <span style={{ fontSize: "19px", fontWeight: 700, color: "#34D399" }}>
              Mainkan Sekarang →
            </span>
          </div>
        </div>
      ),
      { width: 1200, height: 630, fonts }
    );
  }

  // ── MODE PETA GAME (Random Surat, 3 kata terjawab + sisanya bayangan + 6 ubin) ──
  const seedParam = Number(searchParams.get("seed") || "");
  const indeksSuratAcak =
    Number.isFinite(seedParam) && seedParam > 0
      ? Math.abs(Math.floor(seedParam)) % DAFTAR_SURAT_JUZ30.surat.length
      : Math.floor(Math.random() * DAFTAR_SURAT_JUZ30.surat.length);
  const metaAcak = DAFTAR_SURAT_JUZ30.surat[indeksSuratAcak];
  const surat = await muatDataSuratJuz30(metaAcak.nomor);
  const level = surat ? buatDaftarLevelSurat(surat)[0] : null;
  const semuaToken = level
    ? level.ayat.flatMap((a) =>
        a.kata.map((teks, idx) => ({
          teks,
          nomorAyat: a.nomor,
          adalahAkhirAyat: idx === a.kata.length - 1,
        }))
      )
    : [];

  const jumlahTerjawab = 3;
  const tokenTerjawab = semuaToken.slice(0, jumlahTerjawab);
  const tokenTarget = semuaToken[jumlahTerjawab] || semuaToken[0] || { teks: "", nomorAyat: 1, adalahAkhirAyat: false };
  const tokenSisa = semuaToken.slice(jumlahTerjawab + 1, jumlahTerjawab + 11);

  const ubinOpsi = tokenTarget.teks
    ? buatOpsiUbinKata({
        kataTarget: tokenTarget.teks,
        kataSebelumnya: semuaToken[jumlahTerjawab - 1]?.teks || null,
        nomorSurat: metaAcak.nomor,
        mode: "menghafal",
        indeks: INDEKS_KATA_JUZ30,
        jumlahUbin: 6,
      })
    : [];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "36px 48px",
          background: "linear-gradient(145deg, #064E3B 0%, #0F172A 65%, #1E293B 100%)",
          fontFamily: "Inter, Cairo, sans-serif",
          color: "#F8FAFC",
        }}
      >
        {/* Header Bar */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: "42px",
                height: "42px",
                borderRadius: "12px",
                background: "linear-gradient(135deg, #10B981, #0D9488)",
                fontSize: "21px",
                fontWeight: 700,
              }}
            >
              {namaSitus.slice(0, 1).toUpperCase()}
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "20px", fontWeight: 700 }}>{namaSitus}</span>
              <span style={{ fontSize: "14px", color: "#94A3B8" }}>
                Mini-Game Hafalan Juz 30
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              padding: "8px 20px",
              borderRadius: "999px",
              background: "rgba(16, 185, 129, 0.2)",
              border: "2px solid #10B981",
              color: "#6EE7B7",
              fontSize: "17px",
              fontWeight: 700,
            }}
          >
            QS {metaAcak.nomor} • {metaAcak.nama_latin} ({metaAcak.jumlah_ayat} Ayat)
          </div>
        </div>

        {/* Kartu Mushaf Simulasi (3 kata terjawab + kotak kuning + sisanya bayangan) */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            background: "#FFFDF7",
            borderRadius: "24px",
            padding: "20px 32px",
            border: "2px solid #E7E0D0",
            gap: "14px",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              background: "linear-gradient(90deg, #047857, #0D9488)",
              borderRadius: "14px",
              padding: "8px 20px",
              color: "#FFFFFF",
              fontSize: "26px",
              fontWeight: 700,
              fontFamily: "Cairo, sans-serif",
            }}
          >
            {formatTeksArabSatori(`سورة ${metaAcak.nama_arab}`)}
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "row-reverse",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "flex-start",
              gap: "14px",
              padding: "8px 4px",
              fontFamily: "Cairo, sans-serif",
              fontSize: "30px",
              fontWeight: 700,
            }}
          >
            {tokenTerjawab.map((tok, idx) => (
              <div key={`j-${idx}`} style={{ display: "flex", flexDirection: "row-reverse", alignItems: "center", gap: "10px" }}>
                <span style={{ color: "#0F172A" }}>
                  {formatTeksArabSatori(tok.teks)}
                </span>
                {tok.adalahAkhirAyat && <BulatanAyatOg nomor={tok.nomorAyat} />}
              </div>
            ))}

            {/* Kotak Kuning Aktif (Kata ke-4) */}
            <div style={{ display: "flex", flexDirection: "row-reverse", alignItems: "center", gap: "10px" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: "4px 16px",
                  borderRadius: "12px",
                  background: "#FEF08A",
                  border: "3px solid #F59E0B",
                  color: "rgba(15, 23, 42, 0.22)",
                  minWidth: "74px",
                }}
              >
                {formatTeksArabSatori(tokenTarget.teks)}
              </div>
              {tokenTarget.adalahAkhirAyat && <BulatanAyatOg nomor={tokenTarget.nomorAyat} />}
            </div>

            {tokenSisa.map((tok, idx) => (
              <div key={`s-${idx}`} style={{ display: "flex", flexDirection: "row-reverse", alignItems: "center", gap: "10px" }}>
                <span style={{ color: "rgba(15, 23, 42, 0.16)" }}>
                  {formatTeksArabSatori(tok.teks)}
                </span>
                {tok.adalahAkhirAyat && <BulatanAyatOg nomor={tok.nomorAyat} />}
              </div>
            ))}
          </div>
        </div>

        {/* Panel 6 Ubin Pilihan Kata (3x2) */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            background: "#FFFFFF",
            borderRadius: "22px",
            padding: "16px 24px",
            gap: "10px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "15px", fontWeight: 700, color: "#475569" }}>
              Ketuk kata berikutnya ({jumlahTerjawab}/{semuaToken.length})
            </span>
            <span style={{ fontSize: "15px", fontWeight: 700, color: "#059669" }}>
              Uji Hafalan Juz 30 Sekarang →
            </span>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
            {ubinOpsi.map((u, idx) => (
              <div
                key={idx}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "32.3%",
                  height: "54px",
                  borderRadius: "14px",
                  background: "#FEFCE8",
                  border: "2px solid #FDE047",
                  borderBottom: "5px solid #FACC15",
                  color: "#0F172A",
                  fontSize: "24px",
                  fontWeight: 700,
                  fontFamily: "Cairo, sans-serif",
                }}
              >
                {formatTeksArabSatori(u.label)}
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, fonts }
  );
}
