"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  X,
  Copy,
  Check,
  Download,
  Share2,
  Globe,
  Image as ImageIcon,
  QrCode,
  Loader2,
} from "lucide-react";
import { buatQrDenganLogo } from "@/lib/qr-client";

interface ModalShareWebProps {
  terbuka: boolean;
  namaSitus: string;
  onTutup: () => void;
}

export default function ModalShareWeb({
  terbuka,
  namaSitus,
  onTutup,
}: ModalShareWebProps) {
  const [urlUtama, setUrlUtama] = useState("");
  const [teksAjakan, setTeksAjakan] = useState("");
  const [modeMedia, setModeMedia] = useState<"og" | "qr">("og");
  const [previewOgUrl, setPreviewOgUrl] = useState<string | null>(null);
  const [blobOg, setBlobOg] = useState<Blob | null>(null);
  const [sedangMuatOg, setSedangMuatOg] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [blobQr, setBlobQr] = useState<Blob | null>(null);
  const [tersalin, setTersalin] = useState(false);
  const [teksTersalin, setTeksTersalin] = useState(false);
  const [statusShare, setStatusShare] = useState<string | null>(null);
  const [siapPortal, setSiapPortal] = useState(false);

  useEffect(() => {
    setSiapPortal(true);
  }, []);

  // Kunci scroll halaman belakang & dukung tombol Escape saat modal terbuka
  useEffect(() => {
    if (!terbuka) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const tanganiKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onTutup();
    };
    window.addEventListener("keydown", tanganiKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", tanganiKey);
    };
  }, [terbuka, onTutup]);

  useEffect(() => {
    if (!terbuka) return;
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : process.env.NEXT_PUBLIC_SITE_URL || "";
    const link = `${origin}/`;
    setUrlUtama(link);
    setTeksAjakan(
      `Yuk murojaah & latihan soal bareng di ${namaSitus}! Kerjakan kuis interaktif di sini:`
    );
    setModeMedia("og");
    setTersalin(false);
    setTeksTersalin(false);
    setStatusShare(null);
    setPreviewOgUrl(null);
    setBlobOg(null);
    setQrDataUrl(null);
    setBlobQr(null);
    setSedangMuatOg(true);

    let aktif = true;
    let objUrl: string | null = null;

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

    fetch("/opengraph-image", { cache: "no-store" })
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (!aktif) return;
        if (blob && blob.type.startsWith("image/")) {
          setBlobOg(blob);
          objUrl = URL.createObjectURL(blob);
          setPreviewOgUrl(objUrl);
        }
        setSedangMuatOg(false);
      })
      .catch(() => {
        if (aktif) setSedangMuatOg(false);
      });

    return () => {
      aktif = false;
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
  }, [terbuka, namaSitus]);

  if (!terbuka || !siapPortal) return null;

  const teksLengkap = `${teksAjakan.trim()} ${urlUtama}`.trim();

  function picuDownloadBlob(blob: Blob, namaFile: string) {
    const u = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = u;
    a.download = namaFile;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(u);
  }

  async function salinTautan() {
    try {
      await navigator.clipboard.writeText(urlUtama);
      setTersalin(true);
      setTimeout(() => setTersalin(false), 2500);
    } catch {
      // Abaikan
    }
  }

  async function salinTeksDanLink() {
    try {
      await navigator.clipboard.writeText(teksLengkap);
      setTeksTersalin(true);
      setStatusShare("Teks ajakan & tautan berhasil disalin.");
      setTimeout(() => setTeksTersalin(false), 2500);
    } catch {
      // Abaikan
    }
  }

  async function bagikanUtama() {
    setStatusShare(null);

    if (modeMedia === "qr") {
      try {
        if (blobQr) {
          const fileQr = new File([blobQr], "qr-website-utama.png", {
            type: "image/png",
          });
          if (
            typeof navigator !== "undefined" &&
            navigator.share &&
            navigator.canShare?.({ files: [fileQr] })
          ) {
            await navigator.share({
              title: namaSitus,
              text: teksLengkap,
              files: [fileQr],
            });
            return;
          }
          picuDownloadBlob(blobQr, "qr-website-utama.png");
        }
        if (navigator?.clipboard) {
          await navigator.clipboard.writeText(teksLengkap);
        }
        setStatusShare("QR Code diunduh & teks disalin. Siap dibagikan.");
      } catch (err: unknown) {
        if ((err as { name?: string })?.name !== "AbortError") {
          if (blobQr) picuDownloadBlob(blobQr, "qr-website-utama.png");
          setStatusShare("QR Code diunduh & teks disalin.");
        }
      }
      return;
    }

    // Mode OG: kirim URL + teks murni tanpa files agar WhatsApp menampilkan og:image thumbnail
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({
          title: namaSitus,
          text: teksAjakan.trim(),
          url: urlUtama,
        });
        return;
      }
      if (navigator?.clipboard) {
        await navigator.clipboard.writeText(teksLengkap);
      }
      setStatusShare(
        "Tautan & ajakan disalin. Tempel di WhatsApp untuk memunculkan pratinjau web."
      );
    } catch (err: unknown) {
      if ((err as { name?: string })?.name !== "AbortError") {
        if (navigator?.clipboard) {
          await navigator.clipboard.writeText(teksLengkap).catch(() => {});
        }
        setStatusShare("Tautan & ajakan berhasil disalin.");
      }
    }
  }

  async function bagikanKePlatform(
    platform: "whatsapp" | "telegram" | "facebook" | "x"
  ) {
    setStatusShare(null);

    if (modeMedia === "qr") {
      if (blobQr && typeof navigator !== "undefined" && navigator.share) {
        const fileQr = new File([blobQr], "qr-website-utama.png", {
          type: "image/png",
        });
        if (navigator.canShare?.({ files: [fileQr] })) {
          try {
            await navigator.share({ text: teksLengkap, files: [fileQr] });
            return;
          } catch (err: unknown) {
            if ((err as { name?: string })?.name === "AbortError") return;
          }
        }
      }
      if (blobQr) picuDownloadBlob(blobQr, "qr-website-utama.png");
      if (navigator?.clipboard) {
        navigator.clipboard.writeText(teksLengkap).catch(() => {});
      }
    }

    let urlTujuan = "";
    if (platform === "whatsapp") {
      urlTujuan = `https://wa.me/?text=${encodeURIComponent(teksLengkap)}`;
    } else if (platform === "telegram") {
      urlTujuan = `https://t.me/share/url?url=${encodeURIComponent(
        urlUtama
      )}&text=${encodeURIComponent(teksAjakan.trim())}`;
    } else if (platform === "facebook") {
      urlTujuan = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
        urlUtama
      )}&quote=${encodeURIComponent(teksAjakan.trim())}`;
    } else if (platform === "x") {
      urlTujuan = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
        teksAjakan.trim()
      )}&url=${encodeURIComponent(urlUtama)}`;
    }

    if (urlTujuan) {
      window.open(urlTujuan, "_blank", "noopener,noreferrer");
    }
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bagikan Website Utama"
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-slate-950/65 backdrop-blur-sm p-0 sm:p-4"
      onClick={onTutup}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl flex flex-col max-h-[88dvh] overflow-hidden"
      >
        {/* Header Sticky agar tombol tutup (X) selalu terlihat & mudah diklik */}
        <div className="shrink-0 flex items-start justify-between gap-3 px-5 pt-5 pb-3.5 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200/80 dark:border-blue-800/60">
              <Globe className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white leading-tight">
                Bagikan Website Utama
              </h3>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate mt-0.5">
                Ajak murojaah &amp; latihan soal di {namaSitus}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onTutup}
            aria-label="Tutup modal bagikan website"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Konten Scrollable */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-4">

        {/* Toggle OG Thumbnail vs QR Code */}
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 p-3 space-y-3">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 p-1">
            <button
              type="button"
              onClick={() => {
                setModeMedia("og");
                setStatusShare(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition-all cursor-pointer ${
                modeMedia === "og"
                  ? "bg-white dark:bg-blue-600 text-blue-600 dark:text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              <span>Pratinjau Web</span>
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
              <span>QR Code Web</span>
            </button>
          </div>

          {modeMedia === "og" ? (
            <div className="flex flex-col items-center gap-2">
              {sedangMuatOg ? (
                <div className="w-full aspect-[1200/630] rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse flex items-center justify-center gap-2 text-xs font-semibold text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Memuat pratinjau WhatsApp...</span>
                </div>
              ) : previewOgUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewOgUrl}
                  alt={`Pratinjau ${namaSitus}`}
                  className="w-full aspect-[1200/630] rounded-xl border border-slate-200 dark:border-slate-700 object-cover shadow-xs"
                />
              ) : null}

              {blobOg && (
                <button
                  type="button"
                  onClick={() => picuDownloadBlob(blobOg, "banner-website.png")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  <span>Unduh Banner PNG</span>
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2.5">
              {qrDataUrl ? (
                <div className="rounded-2xl bg-white p-2 shadow-sm border border-slate-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrDataUrl}
                    alt={`QR Code ${namaSitus}`}
                    className="h-44 w-44 rounded-lg"
                  />
                </div>
              ) : (
                <div className="h-44 w-44 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
              )}
              {qrDataUrl && (
                <button
                  type="button"
                  onClick={() => {
                    const a = document.createElement("a");
                    a.href = qrDataUrl;
                    a.download = "qr-website-utama.png";
                    a.click();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  <span>Unduh QR (PNG)</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Teks Ajakan yang Bisa Diedit */}
        <div className="space-y-1">
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Teks Ajakan
          </label>
          <textarea
            rows={2}
            value={teksAjakan}
            onChange={(e) => setTeksAjakan(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 focus:border-blue-500 focus:outline-none resize-none"
          />
        </div>

        {/* Salin Link */}
        <div className="flex items-center gap-2">
          <input
            type="text"
            readOnly
            value={urlUtama}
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

        <button
          type="button"
          disabled={modeMedia === "qr" && !qrDataUrl}
          onClick={bagikanUtama}
          className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-md shadow-blue-600/25 hover:from-blue-500 hover:to-indigo-500 transition-all cursor-pointer disabled:opacity-60"
        >
          <Share2 className="h-4 w-4" />
          <span>
            {modeMedia === "qr" ? "Bagikan QR + Ajakan" : "Bagikan Website"}
          </span>
        </button>

        {/* Baris Ikon Medsos */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => bagikanKePlatform("whatsapp")}
            aria-label="Bagikan ke WhatsApp"
            className="flex h-11 flex-1 items-center justify-center rounded-2xl bg-[#25D366] text-white shadow-xs hover:opacity-90 active:scale-95 transition-all cursor-pointer"
          >
            <svg className="h-5 w-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5l-1.406 5.156 5.281-1.375c1.469.797 3.109 1.219 4.75 1.219 5.516 0 9.969-4.453 9.969-9.969S17.547 2 12.031 2zm5.813 14.125c-.25.703-1.438 1.344-2 1.422-.531.078-1.203.109-1.938-.125-.453-.141-1.031-.344-1.766-.656-3.094-1.344-5.109-4.469-5.266-4.672-.156-.203-1.266-1.688-1.266-3.219s.797-2.281 1.078-2.594c.281-.313.609-.391.813-.391.203 0 .406.016.578.016.188 0 .438-.078.688.531.25.609.859 2.094.938 2.25.078.156.125.344.031.547-.094.203-.141.328-.297.5-.156.172-.313.391-.453.516-.156.156-.313.328-.141.625.172.297.766 1.266 1.656 2.047 1.141 1.016 2.094 1.328 2.406 1.484.313.156.484.125.672-.078.188-.203.766-.891.969-1.203.203-.313.406-.25.688-.156.281.094 1.781.844 2.094 1 .313.156.516.234.594.359.078.125.078.734-.172 1.438z" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => bagikanKePlatform("telegram")}
            aria-label="Bagikan ke Telegram"
            className="flex h-11 flex-1 items-center justify-center rounded-2xl bg-[#229ED9] text-white shadow-xs hover:opacity-90 active:scale-95 transition-all cursor-pointer"
          >
            <svg className="h-5 w-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 0 0-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => bagikanKePlatform("facebook")}
            aria-label="Bagikan ke Facebook"
            className="flex h-11 flex-1 items-center justify-center rounded-2xl bg-[#1877F2] text-white shadow-xs hover:opacity-90 active:scale-95 transition-all cursor-pointer"
          >
            <svg className="h-5 w-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => bagikanKePlatform("x")}
            aria-label="Bagikan ke X"
            className="flex h-11 flex-1 items-center justify-center rounded-2xl bg-slate-900 dark:bg-slate-700 text-white shadow-xs hover:opacity-90 active:scale-95 transition-all cursor-pointer"
          >
            <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
            </svg>
          </button>

          <button
            type="button"
            onClick={salinTeksDanLink}
            aria-label="Salin teks ajakan dan tautan"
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
    </div>,
    document.body
  );
}
