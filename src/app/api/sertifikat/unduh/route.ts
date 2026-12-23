import { type NextRequest } from "next/server";
import fs from "fs";
import path from "path";
import QRCode from "qrcode";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, StandardFonts, type PDFFont } from "pdf-lib";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import {
  ambilPengaturanSitus,
  ambilPengaturanSitusSegar,
} from "@/lib/pengaturan";
import { ambilOriginSitus } from "@/lib/situs";
import { buatTokenQrSertifikat } from "@/lib/sertifikat-token";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import { dapatkanInfoGrade } from "@/lib/grade";
import { rapikanNamaPeserta } from "@/lib/nama";
import { pastikanSertifikatTerbit } from "@/lib/sertifikat-server";
import {
  buatNamaFileSertifikat,
  ELEMEN_DEFAULT_SERTIFIKAT,
  FAKTOR_SKALA_FONT_SERTIFIKAT,
  LATAR_DEFAULT_SERTIFIKAT,
  LEBAR_PDF_SERTIFIKAT,
  parseTeksBergayaSertifikat,
  TINGGI_PDF_SERTIFIKAT,
  type SegmenTeksSertifikat,
} from "@/lib/sertifikat";
import type {
  PercobaanUjian,
  Sertifikat,
  TemplateSertifikat,
  Ujian,
} from "@/types/database";

export const dynamic = "force-dynamic";

// Cache biner font Google Fonts (.ttf) di memori agar unduhan berikutnya instan
const cacheFontTtf = new Map<string, Uint8Array | null>();

const REGEX_ARAB = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

function bersihkanTeksWinAnsi(teks: string): string {
  if (!teks) return "";
  return teks
    .replace(/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/g, "")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, " ")
    .replace(/\(\s*\)/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function hexToRgb(hex: string) {
  const bersih = (hex || "#0f172a").replace("#", "");
  const bigint = parseInt(bersih, 16);
  if (Number.isNaN(bigint)) return rgb(0.06, 0.09, 0.16);
  const r = ((bigint >> 16) & 255) / 255;
  const g = ((bigint >> 8) & 255) / 255;
  const b = (bigint & 255) / 255;
  return rgb(r, g, b);
}

function formatTanggalIndo(isoString: string): string {
  if (!isoString) return "—";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function escapeXml(teks: string): string {
  return (teks || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function normalisasiBobotFont(weight?: string): number {
  if (!weight) return 400;
  const w = weight.toLowerCase();
  if (w === "bold") return 700;
  if (w === "semibold") return 600;
  if (w === "medium") return 500;
  if (w === "normal") return 400;
  const num = parseInt(w, 10);
  return Number.isNaN(num) ? 400 : num;
}

/**
 * Mengunduh file .ttf dari Google Fonts CSS API (dengan User-Agent non-WOFF2)
 * lalu menyimpannya di cache memori.
 */
async function ambilBytesGoogleFont(
  family: string,
  weight: number,
  italic: boolean
): Promise<Uint8Array | null> {
  const namaBersih = family.trim();
  const kunci = `${namaBersih}:${weight}:${italic ? "i" : "n"}`;
  if (cacheFontTtf.has(kunci)) {
    return cacheFontTtf.get(kunci) ?? null;
  }

  const kandidatUrl: string[] = [];
  if (italic) {
    kandidatUrl.push(
      `https://fonts.googleapis.com/css2?family=${encodeURIComponent(namaBersih)}:ital,wght@1,${weight}&display=swap`
    );
  }
  kandidatUrl.push(
    `https://fonts.googleapis.com/css2?family=${encodeURIComponent(namaBersih)}:wght@${weight}&display=swap`
  );
  if (weight !== 400) {
    kandidatUrl.push(
      `https://fonts.googleapis.com/css2?family=${encodeURIComponent(namaBersih)}&display=swap`
    );
  }

  for (const cssUrl of kandidatUrl) {
    try {
      const resCss = await fetch(cssUrl, {
        headers: { "User-Agent": "Mozilla/4.0" },
        signal: AbortSignal.timeout(5000),
      });
      if (!resCss.ok) continue;

      const css = await resCss.text();
      const match = css.match(/url\((https:\/\/[^)]+\.ttf)\)/i);
      if (!match?.[1]) continue;

      const resFont = await fetch(match[1], {
        signal: AbortSignal.timeout(6000),
      });
      if (!resFont.ok) continue;

      const bytes = new Uint8Array(await resFont.arrayBuffer());
      cacheFontTtf.set(kunci, bytes);
      return bytes;
    } catch {
      // Coba kandidat berikutnya
    }
  }

  cacheFontTtf.set(kunci, null);
  return null;
}

/**
 * Memuat gambar latar sertifikat baik dari URL remote (Supabase Storage)
 * maupun dari folder public/ (termasuk /sertifikat-dummy.png).
 */
async function muatBytesGambarLatar(latarPath?: string | null): Promise<Uint8Array | null> {
  const pathBersih = (latarPath || "").trim();
  const sumber =
    !pathBersih || pathBersih === "/sertifikat-dummy.png"
      ? LATAR_DEFAULT_SERTIFIKAT
      : pathBersih;
  if (!sumber) return null;

  try {
    if (sumber.startsWith("http://") || sumber.startsWith("https://")) {
      const res = await fetch(sumber, { signal: AbortSignal.timeout(8000) });
      if (!res.ok) return null;
      return new Uint8Array(await res.arrayBuffer());
    }

    const relatif = sumber.startsWith("/") ? sumber.slice(1) : sumber;
    const lokasiFile = path.join(process.cwd(), "public", relatif);
    if (fs.existsSync(lokasiFile)) {
      return new Uint8Array(fs.readFileSync(lokasiFile));
    }
  } catch {
    // Fallback ke bingkai vektor bawaan
  }

  return null;
}

function adalahPng(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  );
}

interface SegmenTeks {
  teks: string;
  arab: boolean;
}

function pecahSegmenArab(teks: string): SegmenTeks[] {
  const hasil: SegmenTeks[] = [];
  const regex = /([\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+(?:\s+[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+)*)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(teks)) !== null) {
    if (match.index > lastIdx) {
      hasil.push({ teks: teks.slice(lastIdx, match.index), arab: false });
    }
    hasil.push({ teks: match[0], arab: true });
    lastIdx = match.index + match[0].length;
  }
  if (lastIdx < teks.length) {
    hasil.push({ teks: teks.slice(lastIdx), arab: false });
  }
  return hasil;
}

function ukurLebarBaris(
  baris: string,
  ukuranFont: number,
  fontUtama: PDFFont,
  fontArab: PDFFont | null
): number {
  if (!fontArab || !REGEX_ARAB.test(baris)) {
    return fontUtama.widthOfTextAtSize(baris, ukuranFont);
  }
  let total = 0;
  for (const seg of pecahSegmenArab(baris)) {
    const f = seg.arab ? fontArab : fontUtama;
    const t = seg.arab ? seg.teks.replace(/[\u064B-\u065F\u0670]/g, "") : seg.teks;
    total += f.widthOfTextAtSize(t, ukuranFont);
  }
  return total;
}

function bungkusTeksBaris(
  teks: string,
  maksLebar: number,
  ukuranFont: number,
  fontUtama: PDFFont,
  fontArab: PDFFont | null,
  bolehWrap: boolean
): string[] {
  if (!bolehWrap || maksLebar <= 0) return [teks];

  const kataKata = teks.split(/\s+/).filter(Boolean);
  if (kataKata.length <= 1) return [teks];

  const barisHasil: string[] = [];
  let barisAktif = kataKata[0];

  for (let i = 1; i < kataKata.length; i++) {
    const kandidat = `${barisAktif} ${kataKata[i]}`;
    const lebar = ukurLebarBaris(kandidat, ukuranFont, fontUtama, fontArab);
    if (lebar <= maksLebar) {
      barisAktif = kandidat;
    } else {
      barisHasil.push(barisAktif);
      barisAktif = kataKata[i];
    }
  }
  if (barisAktif) barisHasil.push(barisAktif);
  return barisHasil;
}

export async function GET(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi) {
      return new Response("Silakan masuk terlebih dahulu.", { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const percobaanId = searchParams.get("percobaan_id")?.trim();
    const format = (searchParams.get("format") || "pdf").toLowerCase();

    if (!percobaanId) {
      return new Response("Parameter percobaan_id wajib disertakan.", {
        status: 400,
      });
    }

    const adminDb = buatKlienSupabaseAdmin();

    // 1. Ambil percobaan, ujian, dan profil peserta
    const { data: percobaanData, error: errPercobaan } = await adminDb
      .from("percobaan_ujian")
      .select("*, ujian:ujian_id(*), profil:peserta_id(*)")
      .eq("id", percobaanId)
      .maybeSingle();

    if (errPercobaan || !percobaanData) {
      return new Response("Data percobaan ujian tidak ditemukan.", {
        status: 404,
      });
    }

    const percobaan = percobaanData as PercobaanUjian & {
      ujian: Ujian;
      profil: { id: string; nama_lengkap: string; email: string };
    };

    // Validasi izin akses (hanya pemilik atau staf)
    const adalahStaf =
      sesi.profil.peran === "admin" || sesi.profil.peran === "editor_soal";
    const adalahPemilik = percobaan.peserta_id === sesi.user.id;

    if (!adalahStaf && !adalahPemilik) {
      return new Response("Akses ditolak.", { status: 403 });
    }

    // Validasi status kelulusan
    if (percobaan.status !== "selesai" || !percobaan.lulus) {
      return new Response(
        "Sertifikat hanya dapat diunduh untuk percobaan ujian yang berstatus selesai dan lulus.",
        { status: 403 }
      );
    }

    // Validasi saklar sertifikat pada ujian (kecuali staf yang sedang Uji PDF Real di desainer)
    if (!adalahStaf && !percobaan.ujian?.aktif_sertifikat) {
      return new Response(
        "Sertifikat kelulusan tidak diaktifkan untuk ujian ini.",
        { status: 403 }
      );
    }

    // 2 & 3. Ambil pengaturan situs, template aktif terbaru, & pastikan baris sertifikat terbit
    const pengaturanSitus = await ambilPengaturanSitusSegar();
    const { sertifikat, templateAktif } = await pastikanSertifikatTerbit(
      adminDb,
      {
        percobaanId: percobaan.id,
        pesertaId: percobaan.peserta_id,
        ujianId: percobaan.ujian_id,
        namaPeserta: percobaan.profil.nama_lengkap || "Peserta Ujian",
        judulUjian: percobaan.ujian.judul || "Ujian Pembelajaran",
        nilai: Number(percobaan.nilai) || 0,
        grade: percobaan.grade,
        waktuSelesai: percobaan.waktu_selesai,
        namaPenyelenggara: pengaturanSitus.nama_situs || "ArkanaCBT",
      }
    );

    if (!sertifikat) {
      return new Response("Gagal membuat sertifikat kelulusan.", {
        status: 500,
      });
    }

    const dataSertifikat = sertifikat.snapshot_data_json;
    const sumberTemplate = (templateAktif ||
      sertifikat.snapshot_template_json ||
      {}) as Partial<TemplateSertifikat>;

    const rawElemen =
      Array.isArray(sumberTemplate.elemen_json) &&
      sumberTemplate.elemen_json.length > 0
        ? sumberTemplate.elemen_json
        : ELEMEN_DEFAULT_SERTIFIKAT;

    const template: TemplateSertifikat = {
      id: sumberTemplate.id || "default",
      nama: sumberTemplate.nama || "Template Sertifikat Standar",
      adalah_bawaan: sumberTemplate.adalah_bawaan ?? true,
      aktif: true,
      latar_path:
        !sumberTemplate.latar_path ||
        sumberTemplate.latar_path === "/sertifikat-dummy.png"
          ? LATAR_DEFAULT_SERTIFIKAT
          : sumberTemplate.latar_path,
      lebar_asli: sumberTemplate.lebar_asli || 1754,
      tinggi_asli: sumberTemplate.tinggi_asli || 1240,
      elemen_json: rawElemen,
      created_at: "",
      updated_at: "",
    };

    // Label predikat konsisten dengan Preview: "Mumtaz (ممتاز)"
    const infoGradeSnapshot = dapatkanInfoGrade(
      (dataSertifikat as { grade?: string | null }).grade || percobaan.grade
    );
    const teksGradeDenganArab = infoGradeSnapshot.grade
      ? `${infoGradeSnapshot.label} (${infoGradeSnapshot.arab})`
      : (dataSertifikat as { grade_label?: string }).grade_label || "";
    const teksGradeLatinFallback = infoGradeSnapshot.grade
      ? `${infoGradeSnapshot.label} (${infoGradeSnapshot.arti})`
      : (dataSertifikat as { grade_label?: string }).grade_label || "";

    // 4. Buat QR Code Verifikasi Terenkripsi (AES-256-GCM + Error Correction Level H = 30%)
    const baseUrl = ambilOriginSitus(request.url, request.headers);
    const tokenQr = await buatTokenQrSertifikat({
      id: sertifikat.id,
      kode: sertifikat.kode_verifikasi,
      nilai: Number(dataSertifikat.nilai ?? 0),
      terbit: sertifikat.terbit_pada || dataSertifikat.tanggal_lulus || "",
    });
    const urlVerifikasi = `${baseUrl}/verify/${tokenQr}`;
    const qrBuffer = await QRCode.toBuffer(urlVerifikasi, {
      margin: 1,
      width: 480,
      errorCorrectionLevel: "H",
      color: { dark: "#0f172a", light: "#ffffff" },
    });

    // Muat ikon situs (PNG/JPG) untuk disematkan di tengah QR Code
    let logoQrBytes: Uint8Array | null = null;
    const kandidatLogo = [
      pengaturanSitus.logo_url?.trim() || null,
      `${baseUrl}/pwa-icon/192`,
    ].filter((u): u is string => Boolean(u));

    for (const urlLogo of kandidatLogo) {
      try {
        const resLogo = await fetch(urlLogo, { cache: "no-store" });
        if (!resLogo.ok) continue;
        const buf = new Uint8Array(await resLogo.arrayBuffer());
        // Pastikan format PNG atau JPEG (didukung pdf-lib & SVG)
        const isPng = adalahPng(buf);
        const isJpg = buf.length > 2 && buf[0] === 0xff && buf[1] === 0xd8;
        if (isPng || isJpg) {
          logoQrBytes = buf;
          break;
        }
      } catch {
        // Coba kandidat berikutnya
      }
    }

    // Nama file informatif: Nama-Peserta_Judul-Ujian.pdf
    const namaFilePdf = buatNamaFileSertifikat(
      dataSertifikat.nama_peserta,
      dataSertifikat.judul_ujian,
      "pdf"
    );

    // 5. Mode PNG / SVG Pratinjau Cepat (dengan @font-face Base64 agar font 100% sesuai Preview)
    if (format === "png") {
      const svgWidth = template.lebar_asli || 1754;
      const svgHeight = template.tinggi_asli || 1240;
      const qrDataUrl = `data:image/png;base64,${qrBuffer.toString("base64")}`;
      const logoQrDataUrl = logoQrBytes
        ? `data:${adalahPng(logoQrBytes) ? "image/png" : "image/jpeg"};base64,${Buffer.from(
            logoQrBytes
          ).toString("base64")}`
        : "";
      const bytesLatarSvg = await muatBytesGambarLatar(template.latar_path);
      const latarDataUrl = bytesLatarSvg
        ? `data:${adalahPng(bytesLatarSvg) ? "image/png" : "image/jpeg"};base64,${Buffer.from(
            bytesLatarSvg
          ).toString("base64")}`
        : "";

      // Kumpulkan semua Google Fonts yang dipakai template + Amiri untuk Arab lalu tanam sebagai base64 @font-face
      const daftarFontUnik = new Map<
        string,
        { family: string; weight: number; italic: boolean }
      >();
      for (const el of template.elemen_json || []) {
        if (el.jenis === "qr_code") continue;
        const family = (el.font_family || "Inter").trim();
        const weight = normalisasiBobotFont(el.font_weight);
        const italic = (el.font_style || "").toLowerCase() === "italic";
        daftarFontUnik.set(`${family}:${weight}:${italic ? "i" : "n"}`, {
          family,
          weight,
          italic,
        });
        const mentah = el.teks_kustom || el.placeholder || "";
        if (mentah.includes("*")) {
          daftarFontUnik.set(`${family}:700:n`, { family, weight: 700, italic: false });
          daftarFontUnik.set(`${family}:400:i`, { family, weight: 400, italic: true });
          daftarFontUnik.set(`${family}:700:i`, { family, weight: 700, italic: true });
        }
      }
      daftarFontUnik.set("Cairo:700:n", { family: "Cairo", weight: 700, italic: false });

      const aturanFontCss: string[] = [];
      await Promise.all(
        Array.from(daftarFontUnik.values()).map(async ({ family, weight, italic }) => {
          const bytes = await ambilBytesGoogleFont(family, weight, italic);
          if (!bytes) return;
          const b64 = Buffer.from(bytes).toString("base64");
          aturanFontCss.push(
            `@font-face { font-family: '${family.replace(/'/g, "\\'")}'; font-weight: ${weight}; font-style: ${
              italic ? "italic" : "normal"
            }; src: url('data:font/ttf;base64,${b64}') format('truetype'); }`
          );
        })
      );

      const elemenSvg = (template.elemen_json || [])
        .map((el) => {
          if (el.jenis === "qr_code") {
            const qrBoxSize = Math.max(
              96,
              Math.min(540, ((el.lebar_persen || 11) / 100) * svgWidth)
            );
            const pad = 12;
            const marginAman = 48;
            const rawX = (el.x_persen / 100) * svgWidth - qrBoxSize / 2;
            const rawY = (el.y_persen / 100) * svgHeight - qrBoxSize / 2;
            const boxX = Math.max(
              marginAman,
              Math.min(svgWidth - marginAman - qrBoxSize, rawX)
            );
            const boxY = Math.max(
              marginAman,
              Math.min(svgHeight - marginAman - qrBoxSize, rawY)
            );
            const qrInnerSize = qrBoxSize - pad * 2;
            const logoFrameSize = Math.round(qrInnerSize * 0.25);
            const logoImgSize = Math.round(qrInnerSize * 0.2);
            const frameX = boxX + (qrBoxSize - logoFrameSize) / 2;
            const frameY = boxY + (qrBoxSize - logoFrameSize) / 2;
            const logoX = boxX + (qrBoxSize - logoImgSize) / 2;
            const logoY = boxY + (qrBoxSize - logoImgSize) / 2;
            const clipId = `qr-logo-clip-${Math.round(boxX)}-${Math.round(boxY)}`;
            const overlayLogoSvg = logoQrDataUrl
              ? `<defs><clipPath id="${clipId}"><rect x="${logoX}" y="${logoY}" width="${logoImgSize}" height="${logoImgSize}" rx="${Math.round(logoImgSize * 0.2)}" /></clipPath></defs>
            <rect x="${frameX}" y="${frameY}" width="${logoFrameSize}" height="${logoFrameSize}" rx="${Math.round(logoFrameSize * 0.22)}" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.5" />
            <image href="${logoQrDataUrl}" x="${logoX}" y="${logoY}" width="${logoImgSize}" height="${logoImgSize}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})" />`
              : "";
            return `<rect x="${boxX}" y="${boxY}" width="${qrBoxSize}" height="${qrBoxSize}" rx="18" fill="#ffffff" stroke="#e2e8f0" stroke-width="2" />
            <image href="${qrDataUrl}" x="${boxX + pad}" y="${boxY + pad}" width="${qrInnerSize}" height="${qrInnerSize}" />
            ${overlayLogoSvg}`;
          }

          const teksMentah = el.teks_kustom || el.placeholder || "";
          const baseWeightNum = normalisasiBobotFont(el.font_weight);
          const baseBold = baseWeightNum >= 600;
          const baseItalic = (el.font_style || "normal").toLowerCase() === "italic";
          const warnaDefault = el.warna || "#0f172a";

          const namaPesertaRapi =
            rapikanNamaPeserta(dataSertifikat.nama_peserta) ||
            dataSertifikat.nama_peserta;

          const gantiPlaceholderSvg = (s: string) =>
            s
              .replace(/\{\{nama\}\}/gi, namaPesertaRapi)
              .replace(/\{\{judul_ujian\}\}/gi, dataSertifikat.judul_ujian)
              .replace(/\{\{nilai\}\}/gi, String(dataSertifikat.nilai))
              .replace(/\{\{grade\}\}/gi, teksGradeDenganArab)
              .replace(
                /\{\{tanggal\}\}/gi,
                formatTanggalIndo(dataSertifikat.tanggal_lulus)
              )
              .replace(/\{\{kode\}\}/gi, dataSertifikat.kode_verifikasi)
              .replace(/\{\{penyelenggara\}\}/gi, dataSertifikat.penyelenggara);

          const paragrafSegmen = parseTeksBergayaSertifikat(
            teksMentah,
            baseBold,
            baseItalic
          ).map((par) =>
            par.map((seg) => ({
              ...seg,
              teks: gantiPlaceholderSvg(seg.teks),
            }))
          );

          const x = (el.x_persen / 100) * svgWidth;
          const y = (el.y_persen / 100) * svgHeight;
          const anchor =
            el.text_align === "center"
              ? "middle"
              : el.text_align === "right"
              ? "end"
              : "start";
          const fontPx =
            ((el.font_size_pt * FAKTOR_SKALA_FONT_SERTIFIKAT) / LEBAR_PDF_SERTIFIKAT) *
            svgWidth;
          const familyAttr = `${escapeXml(el.font_family || "Inter")}, Cairo, sans-serif`;

          // Bungkus baris panjang menggunakan estimasi lebar karakter sambil mempertahankan gaya per segmen
          const maksLebarPx = ((el.lebar_persen || 80) / 100) * svgWidth;
          const maksKarakterPerBaris = Math.max(
            12,
            Math.floor(maksLebarPx / (fontPx * 0.52))
          );

          const barisSegmenList: SegmenTeksSertifikat[][] = [];
          for (const par of paragrafSegmen) {
            if (el.word_wrap === false) {
              barisSegmenList.push(par);
              continue;
            }
            // Pecah paragraf menjadi unit kata bergaya + spasi
            const kataUnit: SegmenTeksSertifikat[][] = [];
            let kataAktif: SegmenTeksSertifikat[] = [];
            for (const seg of par) {
              const bagian = seg.teks.split(/(\s+)/);
              for (const b of bagian) {
                if (!b) continue;
                if (/^\s+$/.test(b)) {
                  if (kataAktif.length > 0) {
                    kataUnit.push(kataAktif);
                    kataAktif = [];
                  }
                } else {
                  kataAktif.push({ ...seg, teks: b });
                }
              }
            }
            if (kataAktif.length > 0) kataUnit.push(kataAktif);
            if (kataUnit.length === 0) {
              barisSegmenList.push([]);
              continue;
            }

            let barisAktif: SegmenTeksSertifikat[] = [...kataUnit[0]];
            let panjangBaris = kataUnit[0].reduce((a, s) => a + s.teks.length, 0);
            for (let i = 1; i < kataUnit.length; i++) {
              const panjangKata = kataUnit[i].reduce((a, s) => a + s.teks.length, 0);
              if (panjangBaris + 1 + panjangKata <= maksKarakterPerBaris) {
                const segRef = kataUnit[i][0];
                barisAktif.push({ ...segRef, teks: " " }, ...kataUnit[i]);
                panjangBaris += 1 + panjangKata;
              } else {
                barisSegmenList.push(barisAktif);
                barisAktif = [...kataUnit[i]];
                panjangBaris = panjangKata;
              }
            }
            barisSegmenList.push(barisAktif);
          }

          const renderSpanSegmen = (segList: SegmenTeksSertifikat[]) =>
            segList
              .map((seg) => {
                const w = seg.bold ? Math.max(700, baseWeightNum) : 400;
                const st = seg.italic ? "italic" : "normal";
                const fill = seg.warna || warnaDefault;
                return `<tspan font-weight="${w}" font-style="${st}" fill="${escapeXml(fill)}">${escapeXml(seg.teks)}</tspan>`;
              })
              .join("");

          if (barisSegmenList.length <= 1) {
            return `<text x="${x}" y="${y}" dominant-baseline="central" text-anchor="${anchor}" font-family="${familyAttr}" font-size="${fontPx.toFixed(1)}px" font-weight="${baseWeightNum}" font-style="${baseItalic ? "italic" : "normal"}" fill="${escapeXml(warnaDefault)}">${renderSpanSegmen(barisSegmenList[0] || [])}</text>`;
          }

          const lineHeightPx = fontPx * 1.25;
          const startY = y - ((barisSegmenList.length - 1) * lineHeightPx) / 2;
          return barisSegmenList
            .map(
              (segList, idx) =>
                `<text x="${x}" y="${(startY + idx * lineHeightPx).toFixed(1)}" dominant-baseline="central" text-anchor="${anchor}" font-family="${familyAttr}" font-size="${fontPx.toFixed(1)}px" font-weight="${baseWeightNum}" font-style="${baseItalic ? "italic" : "normal"}" fill="${escapeXml(warnaDefault)}">${renderSpanSegmen(segList)}</text>`
            )
            .join("\n");
        })
        .join("\n");

      const svgContent = `
        <svg xmlns="http://www.w3.org/2000/svg" width="${svgWidth}" height="${svgHeight}" viewBox="0 0 ${svgWidth} ${svgHeight}">
          <defs>
            <style><![CDATA[${aturanFontCss.join("\n")}]]></style>
          </defs>
          ${
            latarDataUrl
              ? `<image href="${latarDataUrl}" x="0" y="0" width="${svgWidth}" height="${svgHeight}" preserveAspectRatio="xMidYMid slice" />`
              : `<rect width="${svgWidth}" height="${svgHeight}" fill="#ffffff" />`
          }
          ${elemenSvg}
        </svg>
      `;

      const namaFileSvg = buatNamaFileSertifikat(
        dataSertifikat.nama_peserta,
        dataSertifikat.judul_ujian,
        "png"
      ).replace(/\.png$/, ".svg");

      return new Response(svgContent, {
        headers: {
          "Content-Type": "image/svg+xml; charset=utf-8",
          "Content-Disposition": `attachment; filename="${namaFileSvg}"; filename*=UTF-8''${encodeURIComponent(
            namaFileSvg
          )}`,
          "Cache-Control": "no-store",
        },
      });
    }

    // 6. Generator PDF (A4 Landscape: 842 x 595 pt) — WYSIWYG dengan Preview Admin
    const pdfDoc = await PDFDocument.create();
    pdfDoc.registerFontkit(fontkit);

    const PAGE_WIDTH = LEBAR_PDF_SERTIFIKAT;
    const PAGE_HEIGHT = TINGGI_PDF_SERTIFIKAT;
    const page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);

    // Latar gambar (termasuk /sertifikat-dummy.png & gambar upload Supabase)
    let latarTerpasang = false;
    const bytesLatar = await muatBytesGambarLatar(template.latar_path);
    if (bytesLatar) {
      try {
        const imgLatar = adalahPng(bytesLatar)
          ? await pdfDoc.embedPng(bytesLatar)
          : await pdfDoc.embedJpg(bytesLatar);
        page.drawImage(imgLatar, {
          x: 0,
          y: 0,
          width: PAGE_WIDTH,
          height: PAGE_HEIGHT,
        });
        latarTerpasang = true;
      } catch {
        latarTerpasang = false;
      }
    }

    // Fallback bingkai elegan hanya jika gambar latar gagal dimuat
    if (!latarTerpasang) {
      page.drawRectangle({
        x: 0,
        y: 0,
        width: PAGE_WIDTH,
        height: PAGE_HEIGHT,
        color: rgb(0.99, 0.99, 0.995),
      });
      page.drawRectangle({
        x: 20,
        y: 20,
        width: PAGE_WIDTH - 40,
        height: PAGE_HEIGHT - 40,
        borderColor: rgb(0.12, 0.23, 0.54),
        borderWidth: 2.5,
        color: rgb(1, 1, 1),
      });
      page.drawRectangle({
        x: 26,
        y: 26,
        width: PAGE_WIDTH - 52,
        height: PAGE_HEIGHT - 52,
        borderColor: rgb(0.2, 0.45, 0.85),
        borderWidth: 0.8,
      });
    }

    // Fallback Standard Fonts
    const fontHelvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontHelveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const fontTimes = await pdfDoc.embedFont(StandardFonts.TimesRoman);
    const fontTimesBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);

    // Embed Google Fonts asli yang digunakan oleh elemen-elemen template
    const embeddedFonts = new Map<string, PDFFont>();
    const muatFontElemen = async (
      family: string,
      weightStr?: string,
      styleStr?: string
    ): Promise<PDFFont> => {
      const weight = normalisasiBobotFont(weightStr);
      const italic = (styleStr || "").toLowerCase() === "italic";
      const kunci = `${family.trim()}:${weight}:${italic ? "i" : "n"}`;

      const sudahAda = embeddedFonts.get(kunci);
      if (sudahAda) return sudahAda;

      const bytes = await ambilBytesGoogleFont(family, weight, italic);
      if (bytes) {
        try {
          // Jangan gunakan { subset: true } karena fontkit memiliki bug subsetting pada Variable Fonts (mis. Inter)
          const customFont = await pdfDoc.embedFont(bytes);
          embeddedFonts.set(kunci, customFont);
          return customFont;
        } catch {
          // Fallback ke StandardFonts di bawah
        }
      }

      const adalahBold = weight >= 600;
      const namaKecil = family.toLowerCase();
      const adalahSerif =
        namaKecil.includes("playfair") ||
        namaKecil.includes("cinzel") ||
        namaKecil.includes("garamond") ||
        namaKecil.includes("merriweather");

      const fallback = adalahSerif
        ? adalahBold
          ? fontTimesBold
          : fontTimes
        : adalahBold
        ? fontHelveticaBold
        : fontHelvetica;
      embeddedFonts.set(kunci, fallback);
      return fallback;
    };

    // Muat font Arab (Cairo — kompatibel penuh dengan fontkit/pdf-lib tanpa GPOS offset)
    let fontArab: PDFFont | null = null;
    const perluFontArab = (template.elemen_json || []).some((el) => {
      const mentah = `${el.teks_kustom || ""} ${el.placeholder || ""}`;
      return /\{\{grade\}\}/i.test(mentah) || REGEX_ARAB.test(mentah);
    });
    if (perluFontArab) {
      const bytesArab = await ambilBytesGoogleFont("Cairo", 700, false);
      if (bytesArab) {
        try {
          fontArab = await pdfDoc.embedFont(bytesArab);
        } catch {
          fontArab = null;
        }
      }
    }

    // Embed QR Code & Logo Tengah QR
    const imgQr = await pdfDoc.embedPng(qrBuffer);
    let imgLogoQr: Awaited<ReturnType<typeof pdfDoc.embedPng>> | null = null;
    if (logoQrBytes) {
      try {
        imgLogoQr = adalahPng(logoQrBytes)
          ? await pdfDoc.embedPng(logoQrBytes)
          : await pdfDoc.embedJpg(logoQrBytes);
      } catch {
        imgLogoQr = null;
      }
    }

    // 7. Render Elemen-elemen Template secara WYSIWYG
    for (const el of template.elemen_json || []) {
      if (el.jenis === "qr_code") {
        // Ukuran kotak QR proporsional dengan lebar_persen (serupa Preview Canvas)
        const qrBoxSize = Math.max(
          46,
          Math.min(260, ((el.lebar_persen || 11) / 100) * PAGE_WIDTH)
        );
        const paddingQr = 6;
        const marginAman = 24;

        const rawBoxX = (el.x_persen / 100) * PAGE_WIDTH - qrBoxSize / 2;
        const rawBoxY = ((100 - el.y_persen) / 100) * PAGE_HEIGHT - qrBoxSize / 2;

        const boxX = Math.max(
          marginAman,
          Math.min(PAGE_WIDTH - marginAman - qrBoxSize, rawBoxX)
        );
        const boxY = Math.max(
          marginAman,
          Math.min(PAGE_HEIGHT - marginAman - qrBoxSize, rawBoxY)
        );

        // Kartu putih tipis di belakang QR agar rapi seperti Preview
        page.drawRectangle({
          x: boxX,
          y: boxY,
          width: qrBoxSize,
          height: qrBoxSize,
          color: rgb(1, 1, 1),
          borderColor: rgb(0.88, 0.91, 0.94),
          borderWidth: 1,
        });

        const qrInnerSizePdf = qrBoxSize - paddingQr * 2;
        page.drawImage(imgQr, {
          x: boxX + paddingQr,
          y: boxY + paddingQr,
          width: qrInnerSizePdf,
          height: qrInnerSizePdf,
        });

        // Sematkan ikon situs di tengah QR Code (aman dengan Error Correction Level H)
        if (imgLogoQr) {
          const frameSize = qrInnerSizePdf * 0.25;
          const logoSize = qrInnerSizePdf * 0.2;
          page.drawRectangle({
            x: boxX + (qrBoxSize - frameSize) / 2,
            y: boxY + (qrBoxSize - frameSize) / 2,
            width: frameSize,
            height: frameSize,
            color: rgb(1, 1, 1),
            borderColor: rgb(0.88, 0.91, 0.94),
            borderWidth: 0.75,
          });
          page.drawImage(imgLogoQr, {
            x: boxX + (qrBoxSize - logoSize) / 2,
            y: boxY + (qrBoxSize - logoSize) / 2,
            width: logoSize,
            height: logoSize,
          });
        }
      } else {
        // Teks Elemen (mendukung inline **bold**, *italic*, [color=#HEX]...[/color], & baris baru)
        const teksMentah = el.teks_kustom || el.placeholder || "";
        const baseWeightNum = normalisasiBobotFont(el.font_weight);
        const baseBold = baseWeightNum >= 600;
        const baseItalic = (el.font_style || "normal").toLowerCase() === "italic";
        const family = el.font_family || "Inter";

        const namaPesertaRapi =
          rapikanNamaPeserta(dataSertifikat.nama_peserta) ||
          dataSertifikat.nama_peserta;

        const gantiPlaceholderPdf = (s: string) => {
          let hasil = s
            .replace(/\{\{nama\}\}/gi, namaPesertaRapi)
            .replace(/\{\{judul_ujian\}\}/gi, dataSertifikat.judul_ujian)
            .replace(/\{\{nilai\}\}/gi, String(dataSertifikat.nilai))
            .replace(
              /\{\{grade\}\}/gi,
              fontArab ? teksGradeDenganArab : teksGradeLatinFallback
            )
            .replace(
              /\{\{tanggal\}\}/gi,
              formatTanggalIndo(dataSertifikat.tanggal_lulus)
            )
            .replace(/\{\{kode\}\}/gi, dataSertifikat.kode_verifikasi)
            .replace(/\{\{penyelenggara\}\}/gi, dataSertifikat.penyelenggara);
          if (!fontArab && REGEX_ARAB.test(hasil)) {
            hasil = bersihkanTeksWinAnsi(hasil);
          }
          return hasil;
        };

        const paragrafSegmen = parseTeksBergayaSertifikat(
          teksMentah,
          baseBold,
          baseItalic
        ).map((par) =>
          par
            .map((seg) => ({
              ...seg,
              teks: gantiPlaceholderPdf(seg.teks),
            }))
            .filter((seg) => seg.teks.length > 0)
        );

        const adaIsi = paragrafSegmen.some((par) =>
          par.some((seg) => seg.teks.trim().length > 0)
        );
        if (!adaIsi) continue;

        const ukuranFont = Math.max(
          8,
          el.font_size_pt * FAKTOR_SKALA_FONT_SERTIFIKAT
        );
        const maksLebar = ((el.lebar_persen || 80) / 100) * PAGE_WIDTH;
        const warnaGlobal = hexToRgb(el.warna || "#0f172a");

        // Muat font untuk setiap kombinasi bold/italic yang dipakai elemen ini
        const fontVarianMap = new Map<string, PDFFont>();
        const ambilFontSegmen = async (bold: boolean, italic: boolean) => {
          const kunci = `${bold ? "b" : "n"}:${italic ? "i" : "n"}`;
          const ada = fontVarianMap.get(kunci);
          if (ada) return ada;
          const wStr = bold
            ? baseWeightNum >= 700
              ? String(baseWeightNum)
              : "bold"
            : "normal";
          const f = await muatFontElemen(family, wStr, italic ? "italic" : "normal");
          fontVarianMap.set(kunci, f);
          return f;
        };

        for (const par of paragrafSegmen) {
          for (const seg of par) {
            await ambilFontSegmen(seg.bold, seg.italic);
          }
        }
        const fontDefault = await ambilFontSegmen(baseBold, baseItalic);

        interface PotonganPdf {
          teks: string;
          font: PDFFont;
          warna: ReturnType<typeof rgb>;
          lebar: number;
        }

        const buatPotongan = (seg: SegmenTeksSertifikat, teks: string): PotonganPdf => {
          const kunci = `${seg.bold ? "b" : "n"}:${seg.italic ? "i" : "n"}`;
          const font = fontVarianMap.get(kunci) || fontDefault;
          const warna = seg.warna ? hexToRgb(seg.warna) : warnaGlobal;
          const lebar = ukurLebarBaris(teks, ukuranFont, font, fontArab);
          return { teks, font, warna, lebar };
        };

        const barisPotonganList: PotonganPdf[][] = [];
        for (const par of paragrafSegmen) {
          if (par.length === 0) {
            barisPotonganList.push([]);
            continue;
          }

          if (el.word_wrap === false || maksLebar <= 0) {
            barisPotonganList.push(par.map((seg) => buatPotongan(seg, seg.teks)));
            continue;
          }

          // Pecah paragraf menjadi unit kata bergaya (potongan tanpa spasi yang menempel dihitung 1 kata)
          const kataList: PotonganPdf[][] = [];
          let kataAktif: PotonganPdf[] = [];
          for (const seg of par) {
            const bagian = seg.teks.split(/(\s+)/);
            for (const b of bagian) {
              if (!b) continue;
              if (/^\s+$/.test(b)) {
                if (kataAktif.length > 0) {
                  kataList.push(kataAktif);
                  kataAktif = [];
                }
              } else {
                kataAktif.push(buatPotongan(seg, b));
              }
            }
          }
          if (kataAktif.length > 0) kataList.push(kataAktif);
          if (kataList.length === 0) {
            barisPotonganList.push([]);
            continue;
          }

          let barisAktif: PotonganPdf[] = [...kataList[0]];
          let lebarBarisAktif = kataList[0].reduce((a, p) => a + p.lebar, 0);

          for (let i = 1; i < kataList.length; i++) {
            const kata = kataList[i];
            const fontSpasi = kata[0].font;
            const lebarSpasi = fontSpasi.widthOfTextAtSize(" ", ukuranFont);
            const lebarKata = kata.reduce((a, p) => a + p.lebar, 0);

            if (lebarBarisAktif + lebarSpasi + lebarKata <= maksLebar) {
              barisAktif.push({
                teks: " ",
                font: fontSpasi,
                warna: kata[0].warna,
                lebar: lebarSpasi,
              });
              barisAktif.push(...kata);
              lebarBarisAktif += lebarSpasi + lebarKata;
            } else {
              barisPotonganList.push(barisAktif);
              barisAktif = [...kata];
              lebarBarisAktif = lebarKata;
            }
          }
          barisPotonganList.push(barisAktif);
        }

        const lineHeight = ukuranFont * 1.25;
        const totalTinggiBlok = barisPotonganList.length * lineHeight;
        const pusatY = ((100 - el.y_persen) / 100) * PAGE_HEIGHT;
        // Baseline baris pertama agar seluruh blok teks terpusat secara vertikal di pusatY
        const baselinePertama =
          pusatY + totalTinggiBlok / 2 - lineHeight + ukuranFont * 0.25;

        const titikX = (el.x_persen / 100) * PAGE_WIDTH;

        barisPotonganList.forEach((barisPotongan, idxBaris) => {
          if (barisPotongan.length === 0) return;
          const totalLebarBaris = barisPotongan.reduce((a, p) => a + p.lebar, 0);
          let drawX = titikX;
          if (el.text_align === "center") {
            drawX = titikX - totalLebarBaris / 2;
          } else if (el.text_align === "right") {
            drawX = titikX - totalLebarBaris;
          }
          drawX = Math.max(16, drawX);
          const drawY = Math.max(12, baselinePertama - idxBaris * lineHeight);

          let kursorX = drawX;
          for (const pot of barisPotongan) {
            if (!fontArab || !REGEX_ARAB.test(pot.teks)) {
              page.drawText(pot.teks, {
                x: kursorX,
                y: drawY,
                size: ukuranFont,
                font: pot.font,
                color: pot.warna,
              });
              kursorX += pot.lebar;
            } else {
              for (const seg of pecahSegmenArab(pot.teks)) {
                const f = seg.arab ? fontArab : pot.font;
                // Hapus harakat kombinasi di PDF karena pdf-lib tidak menerapkan GPOS mark offset
                const teksGambar = seg.arab
                  ? seg.teks.replace(/[\u064B-\u065F\u0670]/g, "")
                  : seg.teks;
                page.drawText(teksGambar, {
                  x: kursorX,
                  y: drawY,
                  size: ukuranFont,
                  font: f,
                  color: pot.warna,
                });
                kursorX += f.widthOfTextAtSize(teksGambar, ukuranFont);
              }
            }
          }
        });
      }
    }

    const pdfBytes = await pdfDoc.save();

    return new Response(pdfBytes as BodyInit, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${namaFilePdf}"; filename*=UTF-8''${encodeURIComponent(
          namaFilePdf
        )}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err: unknown) {
    const pesan =
      err instanceof Error ? err.message : "Terjadi kesalahan internal.";
    return new Response(pesan, { status: 500 });
  }
}
