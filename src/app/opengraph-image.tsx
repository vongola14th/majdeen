import fs from "fs";
import path from "path";
import { ImageResponse } from "next/og";
import { ambilPengaturanSitus } from "@/lib/pengaturan";
import {
  ambilDataUriLogoArkana,
  siapkanGambarUntukSatori,
} from "@/lib/ikon-arkana";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const alt = "ArkanaCBT — 02 Mengapa Ini Dibutuhkan";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/jpeg";

let cacheFontPlayfair: ArrayBuffer | null = null;
let cacheFontPlayfairItalic: ArrayBuffer | null = null;
let cacheFontInter: ArrayBuffer | null = null;
let cacheLatarJiping: string | null = null;
let cacheKitabPena: string | null = null;

async function muatFontTtf(urlCss: string): Promise<ArrayBuffer | null> {
  try {
    const cssRes = await fetch(urlCss, {
      headers: { "User-Agent": "Mozilla/4.0" },
      cache: "force-cache",
    });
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

async function muatAsetSection2() {
  if (!cacheLatarJiping) {
    try {
      const lokasiWebp = path.join(process.cwd(), "public", "landing", "story-jiping.webp");
      if (fs.existsSync(lokasiWebp)) {
        const { default: sharp } = await import("sharp");
        const bufJpg = await sharp(lokasiWebp)
          .resize(1200, 630, { fit: "cover", position: "center" })
          .jpeg({ quality: 82 })
          .toBuffer();
        cacheLatarJiping = `data:image/jpeg;base64,${bufJpg.toString("base64")}`;
      }
    } catch {
      cacheLatarJiping = null;
    }
  }

  if (!cacheKitabPena) {
    try {
      const lokasiPng = path.join(process.cwd(), "public", "landing", "obj-kitab-pena.png");
      if (fs.existsSync(lokasiPng)) {
        const bufPng = fs.readFileSync(lokasiPng);
        cacheKitabPena = `data:image/png;base64,${bufPng.toString("base64")}`;
      }
    } catch {
      cacheKitabPena = null;
    }
  }

  return { latar: cacheLatarJiping, kitab: cacheKitabPena };
}

export default async function OpenGraphImageUtama() {
  const [pengaturan, aset, fontPlayfair, fontPlayfairItalic, fontInter] =
    await Promise.all([
      ambilPengaturanSitus(),
      muatAsetSection2(),
      cacheFontPlayfair
        ? Promise.resolve(cacheFontPlayfair)
        : muatFontTtf(
            "https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400&display=swap"
          ).then((f) => {
            if (f) cacheFontPlayfair = f;
            return f;
          }),
      cacheFontPlayfairItalic
        ? Promise.resolve(cacheFontPlayfairItalic)
        : muatFontTtf(
            "https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@1,400&display=swap"
          ).then((f) => {
            if (f) cacheFontPlayfairItalic = f;
            return f;
          }),
      cacheFontInter
        ? Promise.resolve(cacheFontInter)
        : muatFontTtf(
            "https://fonts.googleapis.com/css2?family=Inter:wght@600&display=swap"
          ).then((f) => {
            if (f) cacheFontInter = f;
            return f;
          }),
    ]);

  const namaSitus = pengaturan.nama_situs || "Arkana";
  const logoUrl = await siapkanGambarUntukSatori(pengaturan.logo_url);
  const logoDefault = logoUrl ? null : await ambilDataUriLogoArkana();

  const fonts: Array<{
    name: string;
    data: ArrayBuffer;
    style: "normal" | "italic";
    weight: 400 | 600;
  }> = [];
  if (fontPlayfair) {
    fonts.push({ name: "Playfair", data: fontPlayfair, style: "normal", weight: 400 });
  }
  if (fontPlayfairItalic) {
    fonts.push({ name: "Playfair", data: fontPlayfairItalic, style: "italic", weight: 400 });
  }
  if (fontInter) {
    fonts.push({ name: "Inter", data: fontInter, style: "normal", weight: 600 });
  }

  const imgRes = new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "48px 60px",
          background: "#070b14",
          color: "#ffffff",
          fontFamily: fontInter ? "Inter, sans-serif" : "sans-serif",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {/* Latar Foto Section 2 (story-jiping.webp) */}
        {aset.latar && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={aset.latar}
            alt=""
            width={1200}
            height={630}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "1200px",
              height: "630px",
              objectFit: "cover",
              opacity: 0.45,
            }}
          />
        )}

        {/* Overlay Gelap Gradien */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "1200px",
            height: "630px",
            background:
              "linear-gradient(180deg, rgba(7,11,20,0.88) 0%, rgba(7,11,20,0.68) 50%, rgba(7,11,20,0.94) 100%)",
          }}
        />

        {/* Cutout PNG Kitab & Pena di Kanan */}
        {aset.kitab && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={aset.kitab}
            alt=""
            width={320}
            height={286}
            style={{
              position: "absolute",
              right: "42px",
              top: "172px",
              width: "320px",
              height: "286px",
              objectFit: "contain",
              opacity: 0.92,
            }}
          />
        )}

        {/* Baris Atas: Logo Situs + Label Section 02 */}
        <div
          style={{
            position: "relative",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "12px",
                background: "linear-gradient(135deg, #1d4ed8, #4f46e5)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
                border: "1px solid rgba(255,255,255,0.25)",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={logoUrl || logoDefault!}
                alt={namaSitus}
                width={44}
                height={44}
                style={{
                  width: logoUrl ? "100%" : "30px",
                  height: logoUrl ? "100%" : "30px",
                  objectFit: logoUrl ? "cover" : "contain",
                }}
              />
            </div>
            <span style={{ fontSize: "24px", fontWeight: 600, color: "#f8fafc" }}>
              {namaSitus}
            </span>
          </div>

          <span
            style={{
              fontSize: "15px",
              fontWeight: 600,
              letterSpacing: "0.22em",
              textTransform: "uppercase",
              color: "#fdba74",
            }}
          >
            02 — MENGAPA INI DIBUTUHKAN
          </span>
        </div>

        {/* Narasi Utama Section 02 */}
        <div
          style={{
            position: "relative",
            display: "flex",
            flexDirection: "column",
            maxWidth: "780px",
            gap: "24px",
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              fontFamily: fontPlayfair ? "Playfair, Georgia, serif" : "Georgia, serif",
              fontSize: "41px",
              lineHeight: 1.32,
              color: "#ffffff",
            }}
          >
            <span>Hadir di majelis, menyimak tenang, lalu pulang tanpa sebaris&nbsp;</span>
            <span style={{ color: "#fdba74", fontStyle: "italic" }}>catatan.</span>
            <span>&nbsp;Kebiasaan&nbsp;</span>
            <span style={{ color: "#fdba74", fontStyle: "italic" }}>&lsquo;jiping&rsquo;</span>
            <span>&nbsp;— ngaji&nbsp;</span>
            <span style={{ color: "#fdba74", fontStyle: "italic" }}>kuping</span>
            <span>&nbsp;— membuat faidah ilmu perlahan&nbsp;</span>
            <span style={{ color: "#fdba74", fontStyle: "italic" }}>menguap</span>
            <span>&nbsp;sebelum sempat diamalkan.</span>
          </div>

          {/* Garis Progres Gradien */}
          <div
            style={{
              width: "420px",
              height: "3px",
              borderRadius: "999px",
              background: "linear-gradient(90deg, #fb923c 0%, #60a5fa 50%, #34d399 100%)",
            }}
          />
        </div>

        {/* Footer Section 02 */}
        <div
          style={{
            position: "relative",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <span
            style={{
              fontSize: "17px",
              letterSpacing: "0.2em",
              textTransform: "uppercase",
              color: "#cbd5e1",
            }}
          >
            CATAT · MUROJA&apos;AH · UKUR PEMAHAMAN
          </span>
          <span style={{ fontSize: "16px", color: "#93c5fd", fontWeight: 600 }}>
            Evaluasi Kajian &amp; Hafalan Juz 30
          </span>
        </div>
      </div>
    ),
    {
      ...size,
      fonts,
    }
  );

  // Kompres hasil ImageResponse ke JPEG agar ukuran file < 150 KB (lolos batas ketat ~300 KB WhatsApp)
  const pngBuffer = Buffer.from(await imgRes.arrayBuffer());
  const { default: sharp } = await import("sharp");
  const jpgBuffer = await sharp(pngBuffer)
    .flatten({ background: "#070b14" })
    .jpeg({ quality: 84, mozjpeg: true })
    .toBuffer();

  return new Response(new Uint8Array(jpgBuffer), {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
