"use client";

import { useEffect, useState } from "react";
import {
  X,
  Copy,
  Check,
  Download,
  Share2,
  ExternalLink,
  Image as ImageIcon,
  QrCode,
  Loader2,
} from "lucide-react";
import { buatQrDenganLogo } from "@/lib/qr-client";

export interface ModalShareUjianProps {
  ujian: {
    id: string;
    judul: string;
  } | null;
  onTutup: () => void;
}

export default function ModalShareUjian({
  ujian,
  onTutup,
}: ModalShareUjianProps) {
  const [urlShare, setUrlShare] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [blobQr, setBlobQr] = useState<Blob | null>(null);
  const [blobThumbnail, setBlobThumbnail] = useState<Blob | null>(null);
  const [previewImgUrl, setPreviewImgUrl] = useState<string | null>(null);
  const [sedangSiapkanGambar, setSedangSiapkanGambar] = useState(false);
  const [modeMedia, setModeMedia] = useState<"gambar" | "qr">("gambar");
  const [tersalin, setTersalin] = useState(false);
  const [teksTersalin, setTeksTersalin] = useState(false);
  const [statusShare, setStatusShare] = useState<string | null>(null);

  useEffect(() => {
    if (!ujian) return;
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : process.env.NEXT_PUBLIC_SITE_URL || "";
    const link = `${origin}/ujian/${ujian.id}`;
    setUrlShare(link);
    setTersalin(false);
    setTeksTersalin(false);
    setStatusShare(null);
    setBlobThumbnail(null);
    setBlobQr(null);
    setQrDataUrl(null);
    setPreviewImgUrl(null);
    setModeMedia("gambar");
    setSedangSiapkanGambar(true);

    let aktif = true;
    let objectUrlDibuat: string | null = null;

    buatQrDenganLogo(link)
      .then(({ dataUrl, blob }) => {
        if (!aktif) return;
        setQrDataUrl(dataUrl);
        setBlobQr(blob);
      })
      .catch(() => {
        if (aktif) {
          setQrDataUrl(null);
          setBlobQr(null);
        }
      });

    // Muat gambar pratinjau soal #1 (PNG) untuk preview OG thumbnail & tombol Unduh PNG
    fetch(`/ujian/${ujian.id}/opengraph-image`, { cache: "no-store" })
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (!aktif) return;
        if (blob && blob.type.startsWith("image/")) {
          setBlobThumbnail(blob);
          objectUrlDibuat = URL.createObjectURL(blob);
          setPreviewImgUrl(objectUrlDibuat);
        }
        setSedangSiapkanGambar(false);
      })
      .catch(() => {
        if (aktif) setSedangSiapkanGambar(false);
      });

    return () => {
      aktif = false;
      if (objectUrlDibuat) URL.revokeObjectURL(objectUrlDibuat);
    };
  }, [ujian]);

  if (!ujian) return null;

  const teksAjakan = `Ikut Kerjakan Soal Latihan 📝 "${ujian.judul}" di sini`;
  const teksLengkap = `${teksAjakan} ${urlShare}`;

  const slugUjian = ujian.judul
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  const namaFilePreview = `Pratinjau_${slugUjian || ujian.id}.png`;
  const namaFileQr = `qr-ujian-${slugUjian || ujian.id}.png`;

  function picuDownloadBlob(blob: Blob, namaFile: string) {
    const urlObj = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = urlObj;
    a.download = namaFile;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(urlObj);
  }

  async function salinTautan() {
    try {
      await navigator.clipboard.writeText(urlShare);
      setTersalin(true);
      setTimeout(() => setTersalin(false), 2500);
    } catch {
      // Fallback
    }
  }

  async function salinTeksDanLink() {
    try {
      await navigator.clipboard.writeText(teksLengkap);
      setTeksTersalin(true);
      setStatusShare("Teks ajakan & tautan berhasil disalin.");
      setTimeout(() => setTeksTersalin(false), 2500);
    } catch {
      // Fallback
    }
  }

  function unduhQr() {
    if (!qrDataUrl || !ujian) return;
    const a = document.createElement("a");
    a.href = qrDataUrl;
    a.download = namaFileQr;
    a.click();
  }

  function unduhPreviewGambar() {
    if (!blobThumbnail) return;
    picuDownloadBlob(blobThumbnail, namaFilePreview);
  }

  async function bagikanUtama() {
    setStatusShare(null);
    if (!ujian) return;

    // Mode QR Code: lampirkan file PNG QR Code + teks
    if (modeMedia === "qr") {
      try {
        if (blobQr) {
          const fileQr = new File([blobQr], namaFileQr, { type: "image/png" });
          if (
            typeof navigator !== "undefined" &&
            navigator.share &&
            navigator.canShare?.({ files: [fileQr] })
          ) {
            await navigator.share({
              title: ujian.judul,
              text: teksLengkap,
              files: [fileQr],
            });
            return;
          }
          picuDownloadBlob(blobQr, namaFileQr);
        }

        if (navigator?.clipboard) {
          await navigator.clipboard.writeText(teksLengkap);
        }

        if (typeof navigator !== "undefined" && navigator.share) {
          await navigator.share({
            title: ujian.judul,
            text: teksAjakan,
            url: urlShare,
          });
        } else {
          setStatusShare(
            "Gambar QR diunduh & teks disalin. Siap dibagikan ke medsos."
          );
        }
      } catch (err: unknown) {
        if ((err as { name?: string })?.name !== "AbortError") {
          if (blobQr) picuDownloadBlob(blobQr, namaFileQr);
          if (navigator?.clipboard) {
            await navigator.clipboard.writeText(teksLengkap).catch(() => {});
          }
          setStatusShare(
            "Gambar QR diunduh & teks disalin. Siap dibagikan ke medsos."
          );
        }
      }
      return;
    }

    // Mode Gambar Soal #1 (OG Preview): kirim tautan murni TANPA melampirkan file gambar
    // agar WhatsApp/Telegram/FB menampilkan og:image sebagai thumbnail link preview.
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({
          title: ujian.judul,
          text: teksAjakan,
          url: urlShare,
        });
        return;
      }

      if (navigator?.clipboard) {
        await navigator.clipboard.writeText(teksLengkap);
      }
      setStatusShare(
        "Tautan & teks ajakan disalin. Tempel di WhatsApp/medsos untuk memunculkan pratinjau soal #1."
      );
    } catch (err: unknown) {
      if ((err as { name?: string })?.name !== "AbortError") {
        if (navigator?.clipboard) {
          await navigator.clipboard.writeText(teksLengkap).catch(() => {});
        }
        setStatusShare("Tautan & teks ajakan berhasil disalin.");
      }
    }
  }

  async function bagikanKePlatform(
    platform: "whatsapp" | "instagram" | "facebook" | "telegram" | "x"
  ) {
    setStatusShare(null);

    // 1. Mode QR Code: lampirkan gambar QR di HP, atau unduh QR + buka medsos di desktop
    if (modeMedia === "qr") {
      if (blobQr && typeof navigator !== "undefined" && navigator.share) {
        const fileQr = new File([blobQr], namaFileQr, { type: "image/png" });
        if (navigator.canShare?.({ files: [fileQr] })) {
          try {
            await navigator.share({ text: teksLengkap, files: [fileQr] });
            return;
          } catch (err: unknown) {
            if ((err as { name?: string })?.name === "AbortError") return;
          }
        }
      }

      if (blobQr) {
        picuDownloadBlob(blobQr, namaFileQr);
      }
      if (navigator?.clipboard) {
        navigator.clipboard.writeText(teksLengkap).catch(() => {});
      }

      if (platform === "instagram") {
        setStatusShare("Gambar QR diunduh & teks disalin. Siap unggah ke Instagram!");
        return;
      }

      let urlTujuan = "";
      if (platform === "whatsapp") {
        urlTujuan = `https://wa.me/?text=${encodeURIComponent(teksLengkap)}`;
      } else if (platform === "telegram") {
        urlTujuan = `https://t.me/share/url?url=${encodeURIComponent(
          urlShare
        )}&text=${encodeURIComponent(teksAjakan)}`;
      } else if (platform === "facebook") {
        urlTujuan = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
          urlShare
        )}&quote=${encodeURIComponent(teksAjakan)}`;
      } else if (platform === "x") {
        urlTujuan = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
          teksAjakan
        )}&url=${encodeURIComponent(urlShare)}`;
      }

      if (urlTujuan) {
        window.open(urlTujuan, "_blank", "noopener,noreferrer");
        setStatusShare("Gambar QR diunduh & teks disalin. Lampirkan QR di chat.");
      }
      return;
    }

    // 2. Mode Gambar Soal #1 (OG Preview):
    // Instagram tidak punya link-preview share URL, jadi khusus IG unduh gambar + salin teks
    if (platform === "instagram") {
      if (blobThumbnail) {
        picuDownloadBlob(blobThumbnail, namaFilePreview);
      }
      if (navigator?.clipboard) {
        navigator.clipboard.writeText(teksLengkap).catch(() => {});
      }
      setStatusShare(
        "Gambar pratinjau soal diunduh & teks disalin. Siap unggah ke Instagram!"
      );
      return;
    }

    // WhatsApp, Telegram, Facebook, X -> kirim link + teks murni agar muncul og:image preview
    let urlTujuan = "";
    if (platform === "whatsapp") {
      urlTujuan = `https://wa.me/?text=${encodeURIComponent(teksLengkap)}`;
    } else if (platform === "telegram") {
      urlTujuan = `https://t.me/share/url?url=${encodeURIComponent(
        urlShare
      )}&text=${encodeURIComponent(teksAjakan)}`;
    } else if (platform === "facebook") {
      urlTujuan = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
        urlShare
      )}&quote=${encodeURIComponent(teksAjakan)}`;
    } else if (platform === "x") {
      urlTujuan = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
        teksAjakan
      )}&url=${encodeURIComponent(urlShare)}`;
    }

    if (urlTujuan) {
      window.open(urlTujuan, "_blank", "noopener,noreferrer");
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={onTutup}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200/80 dark:border-blue-800/60">
              <Share2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white leading-tight">
                Bagikan Ujian
              </h3>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {ujian.judul}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onTutup}
            aria-label="Tutup modal bagikan"
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Toggle Pratinjau Gambar Soal #1 vs QR Code */}
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 p-3 space-y-3">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 p-1">
            <button
              type="button"
              onClick={() => {
                setModeMedia("gambar");
                setStatusShare(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition-all cursor-pointer ${
                modeMedia === "gambar"
                  ? "bg-white dark:bg-blue-600 text-blue-600 dark:text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              <span>Gambar Soal #1</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setModeMedia("qr");
                setStatusShare(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition-all cursor-pointer ${
                modeMedia === "qr"
                  ? "bg-white dark:bg-blue-600 text-blue-600 dark:text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              <QrCode className="h-3.5 w-3.5" />
              <span>QR Code</span>
            </button>
          </div>

          {modeMedia === "gambar" ? (
            <div className="flex flex-col items-center gap-2.5">
              {sedangSiapkanGambar ? (
                <div className="w-full aspect-[1200/630] rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse flex items-center justify-center gap-2 text-xs font-semibold text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Menyiapkan gambar pratinjau...</span>
                </div>
              ) : previewImgUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewImgUrl}
                  alt={`Pratinjau soal #1 — ${ujian.judul}`}
                  className="w-full aspect-[1200/630] rounded-xl border border-slate-200 dark:border-slate-700 object-cover shadow-xs"
                />
              ) : (
                <div className="w-full aspect-[1200/630] rounded-xl border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-xs text-slate-500">
                  Pratinjau gambar belum tersedia.
                </div>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={unduhPreviewGambar}
                  disabled={!blobThumbnail}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  <span>Unduh PNG</span>
                </button>
                <a
                  href={urlShare}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
                  <span>Buka Link</span>
                </a>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2.5">
              {qrDataUrl ? (
                <div className="rounded-2xl bg-white p-2 shadow-sm border border-slate-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrDataUrl}
                    alt={`QR Code untuk ujian ${ujian.judul}`}
                    className="h-44 w-44 rounded-lg"
                  />
                </div>
              ) : (
                <div className="h-44 w-44 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
              )}
              <button
                type="button"
                onClick={unduhQr}
                disabled={!qrDataUrl}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                <span>Unduh QR (PNG)</span>
              </button>
            </div>
          )}
        </div>

        {/* Salin Link */}
        <div className="flex items-center gap-2">
          <input
            type="text"
            readOnly
            value={urlShare}
            onFocus={(e) => e.currentTarget.select()}
            className="h-10 flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none"
          />
          <button
            type="button"
            onClick={salinTautan}
            className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold text-white shadow-sm transition-all cursor-pointer ${
              tersalin
                ? "bg-emerald-600 hover:bg-emerald-500"
                : "bg-blue-600 hover:bg-blue-500"
            }`}
          >
            {tersalin ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Tersalin</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Salin</span>
              </>
            )}
          </button>
        </div>

        {statusShare && (
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 px-3 py-2 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
            {statusShare}
          </div>
        )}

        {/* Tombol Utama: Bagikan Tautan (tab Gambar) atau Bagikan QR + Teks (tab QR) */}
        <button
          type="button"
          disabled={modeMedia === "qr" && !qrDataUrl}
          onClick={bagikanUtama}
          className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-md shadow-blue-600/25 hover:from-blue-500 hover:to-indigo-500 transition-all cursor-pointer disabled:opacity-60"
        >
          <Share2 className="h-4 w-4" />
          <span>
            {modeMedia === "qr" ? "Bagikan QR + Teks" : "Bagikan Tautan Ujian"}
          </span>
        </button>

        {/* Baris Ikon Medsos Compact */}
        <div className="flex items-center justify-between gap-2">
          {/* WhatsApp */}
          <button
            type="button"
            disabled={modeMedia === "qr" && !qrDataUrl}
            onClick={() => bagikanKePlatform("whatsapp")}
            aria-label="Bagikan ke WhatsApp"
            title={
              modeMedia === "qr"
                ? "WhatsApp (Lampirkan QR)"
                : "WhatsApp (Link + Pratinjau OG)"
            }
            className="flex h-11 flex-1 items-center justify-center rounded-2xl bg-[#25D366] text-white shadow-xs hover:opacity-90 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
          >
            <svg className="h-5 w-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5l-1.406 5.156 5.281-1.375c1.469.797 3.109 1.219 4.75 1.219 5.516 0 9.969-4.453 9.969-9.969S17.547 2 12.031 2zm5.813 14.125c-.25.703-1.438 1.344-2 1.422-.531.078-1.203.109-1.938-.125-.453-.141-1.031-.344-1.766-.656-3.094-1.344-5.109-4.469-5.266-4.672-.156-.203-1.266-1.688-1.266-3.219s.797-2.281 1.078-2.594c.281-.313.609-.391.813-.391.203 0 .406.016.578.016.188 0 .438-.078.688.531.25.609.859 2.094.938 2.25.078.156.125.344.031.547-.094.203-.141.328-.297.5-.156.172-.313.391-.453.516-.156.156-.313.328-.141.625.172.297.766 1.266 1.656 2.047 1.141 1.016 2.094 1.328 2.406 1.484.313.156.484.125.672-.078.188-.203.766-.891.969-1.203.203-.313.406-.25.688-.156.281.094 1.781.844 2.094 1 .313.156.516.234.594.359.078.125.078.734-.172 1.438z" />
            </svg>
          </button>

          {/* Instagram */}
          <button
            type="button"
            disabled={modeMedia === "qr" ? !qrDataUrl : sedangSiapkanGambar}
            onClick={() => bagikanKePlatform("instagram")}
            aria-label="Bagikan ke Instagram"
            title={
              modeMedia === "qr"
                ? "Instagram (Unduh QR + Teks)"
                : "Instagram (Unduh Gambar + Teks)"
            }
            className="flex h-11 flex-1 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white shadow-xs hover:opacity-90 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
          >
            <svg className="h-5 w-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3z" />
            </svg>
          </button>

          {/* Facebook */}
          <button
            type="button"
            disabled={modeMedia === "qr" && !qrDataUrl}
            onClick={() => bagikanKePlatform("facebook")}
            aria-label="Bagikan ke Facebook"
            title={
              modeMedia === "qr"
                ? "Facebook (Lampirkan QR)"
                : "Facebook (Link + Pratinjau OG)"
            }
            className="flex h-11 flex-1 items-center justify-center rounded-2xl bg-[#1877F2] text-white shadow-xs hover:opacity-90 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
          >
            <svg className="h-5 w-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" />
            </svg>
          </button>

          {/* Telegram */}
          <button
            type="button"
            disabled={modeMedia === "qr" && !qrDataUrl}
            onClick={() => bagikanKePlatform("telegram")}
            aria-label="Bagikan ke Telegram"
            title={
              modeMedia === "qr"
                ? "Telegram (Lampirkan QR)"
                : "Telegram (Link + Pratinjau OG)"
            }
            className="flex h-11 flex-1 items-center justify-center rounded-2xl bg-[#229ED9] text-white shadow-xs hover:opacity-90 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
          >
            <svg className="h-5 w-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 0 0-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z" />
            </svg>
          </button>

          {/* X / Twitter */}
          <button
            type="button"
            disabled={modeMedia === "qr" && !qrDataUrl}
            onClick={() => bagikanKePlatform("x")}
            aria-label="Bagikan ke X"
            title={
              modeMedia === "qr" ? "X (Lampirkan QR)" : "X (Link + Pratinjau OG)"
            }
            className="flex h-11 flex-1 items-center justify-center rounded-2xl bg-slate-900 dark:bg-slate-700 text-white shadow-xs hover:opacity-90 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
          >
            <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
            </svg>
          </button>

          {/* Salin Teks Ajakan + Link */}
          <button
            type="button"
            onClick={salinTeksDanLink}
            aria-label="Salin teks ajakan dan tautan"
            title={teksTersalin ? "Teks tersalin!" : "Salin teks ajakan"}
            className={`flex h-11 flex-1 items-center justify-center rounded-2xl border active:scale-95 transition-all cursor-pointer ${
              teksTersalin
                ? "border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400"
                : "border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
            }`}
          >
            {teksTersalin ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}
