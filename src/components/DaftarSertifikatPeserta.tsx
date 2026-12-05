"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Award,
  Download,
  ExternalLink,
  BookOpen,
  Check,
  Copy,
  Calendar,
  Share2,
  X,
  Loader2,
} from "lucide-react";
import { dapatkanInfoGrade } from "@/lib/grade";
import { buatNamaFileSertifikat } from "@/lib/sertifikat";

export interface ItemSertifikat {
  id: string;
  kode_verifikasi: string;
  percobaan_id: string;
  ujian_id: string;
  judul_ujian: string;
  nilai: number;
  grade: string | null;
  terbit_pada: string;
}

function formatTanggalIndo(isoString: string | null): string {
  if (!isoString) return "—";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function buatTeksUcapan(cert: ItemSertifikat, origin: string): string {
  const urlUjian = `${origin}/ujian/${cert.ujian_id}`;

  return `Alhamdulillah, ujian "${cert.judul_ujian}" telah dikerjakan. Semoga Allah mudahkan mengamalkan ilmunya.\n\nIkut kerjakan soal ujian "${cert.judul_ujian}" di sini:\n${urlUjian}`;
}

async function konversiSvgKePngBlob(blob: Blob): Promise<Blob | null> {
  if (blob.type === "image/png") return blob;
  try {
    const svgText = await blob.text();
    const svgBlob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = (e) => reject(e);
      el.src = url;
    });

    const lebar = img.naturalWidth || 1754;
    const tinggi = img.naturalHeight || 1240;
    const canvas = document.createElement("canvas");
    canvas.width = lebar;
    canvas.height = tinggi;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      URL.revokeObjectURL(url);
      return null;
    }

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, lebar, tinggi);
    ctx.drawImage(img, 0, 0, lebar, tinggi);
    URL.revokeObjectURL(url);

    return await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((hasil) => resolve(hasil), "image/png", 0.95);
    });
  } catch {
    return null;
  }
}

export default function DaftarSertifikatPeserta({
  daftarSertifikat,
  namaPeserta = "Peserta",
}: {
  daftarSertifikat: ItemSertifikat[];
  namaPeserta?: string;
}) {
  const [kodeTersalin, setKodeTersalin] = useState<string | null>(null);
  const [certDibagikan, setCertDibagikan] = useState<ItemSertifikat | null>(null);
  const [blobSertifikat, setBlobSertifikat] = useState<Blob | null>(null);
  const [sedangSiapkanGambar, setSedangSiapkanGambar] = useState(false);
  const [sedangUnduhPdfId, setSedangUnduhPdfId] = useState<string | null>(null);
  const [sedangUnduhPngId, setSedangUnduhPngId] = useState<string | null>(null);
  const [statusShare, setStatusShare] = useState<string | null>(null);

  // Pra-muat & konversi SVG sertifikat menjadi PNG biner asli saat modal dibuka
  // agar Web Share API & unduhan gambar tidak pernah korup.
  useEffect(() => {
    if (!certDibagikan) {
      setBlobSertifikat(null);
      return;
    }

    let batal = false;
    setSedangSiapkanGambar(true);
    fetch(`/api/sertifikat/unduh?percobaan_id=${certDibagikan.percobaan_id}&format=png`)
      .then((res) => (res.ok ? res.blob() : null))
      .then((rawBlob) => (rawBlob ? konversiSvgKePngBlob(rawBlob) : null))
      .then((pngBlob) => {
        if (!batal) {
          setBlobSertifikat(pngBlob);
          setSedangSiapkanGambar(false);
        }
      })
      .catch(() => {
        if (!batal) {
          setBlobSertifikat(null);
          setSedangSiapkanGambar(false);
        }
      });

    return () => {
      batal = true;
    };
  }, [certDibagikan]);

  const salinKode = (kode: string) => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(kode);
      setKodeTersalin(kode);
      setTimeout(() => setKodeTersalin(null), 2500);
    }
  };

  const dapatkanOrigin = () => {
    if (typeof window !== "undefined") return window.location.origin;
    return process.env.NEXT_PUBLIC_SITE_URL || "";
  };

  const picuDownloadBlob = (blob: Blob, namaFile: string) => {
    const urlObj = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = urlObj;
    a.download = namaFile;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(urlObj);
  };

  const bagikanNativeDenganGambar = async (cert: ItemSertifikat) => {
    setStatusShare(null);
    const origin = dapatkanOrigin();
    const teks = buatTeksUcapan(cert, origin);
    const urlUjian = `${origin}/ujian/${cert.ujian_id}`;

    const namaFilePng = buatNamaFileSertifikat(namaPeserta, cert.judul_ujian, "png");

    try {
      if (blobSertifikat) {
        const file = new File([blobSertifikat], namaFilePng, {
          type: "image/png",
        });

        if (
          typeof navigator !== "undefined" &&
          navigator.share &&
          navigator.canShare?.({ files: [file] })
        ) {
          await navigator.share({
            text: teks,
            files: [file],
          });
          return;
        }

        picuDownloadBlob(blobSertifikat, namaFilePng);
      }

      if (navigator?.clipboard) {
        await navigator.clipboard.writeText(teks);
      }

      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({
          title: cert.judul_ujian,
          text: teks,
          url: urlUjian,
        });
      } else {
        setStatusShare("Gambar sertifikat diunduh & teks disalin. Siap ditempel ke medsos.");
      }
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        if (blobSertifikat) {
          picuDownloadBlob(blobSertifikat, namaFilePng);
        }
        if (navigator?.clipboard) {
          await navigator.clipboard.writeText(teks);
        }
        setStatusShare("Gambar sertifikat diunduh & teks disalin. Siap diunggah ke medsos.");
      }
    }
  };

  const bagikanKePlatform = async (
    cert: ItemSertifikat,
    platform: "whatsapp" | "instagram" | "facebook" | "telegram" | "x"
  ) => {
    const origin = dapatkanOrigin();
    const teks = buatTeksUcapan(cert, origin);
    const urlUjian = `${origin}/ujian/${cert.ujian_id}`;

    const namaFilePng = buatNamaFileSertifikat(namaPeserta, cert.judul_ujian, "png");

    // Di HP yang mendukung Web Share Level 2, langsung kirim file gambar + teks
    if (blobSertifikat && typeof navigator !== "undefined" && navigator.share) {
      const file = new File([blobSertifikat], namaFilePng, {
        type: "image/png",
      });
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ text: teks, files: [file] });
          return;
        } catch (err: any) {
          if (err?.name === "AbortError") return;
        }
      }
    }

    // Cadangan desktop / browser tanpa file-share: unduh PNG & salin teks
    if (blobSertifikat) {
      picuDownloadBlob(blobSertifikat, namaFilePng);
    }
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(teks).catch(() => {});
    }

    if (platform === "instagram") {
      setStatusShare("Gambar diunduh & teks disalin. Siap diunggah ke Instagram!");
      return;
    }

    let urlTujuan = "";
    if (platform === "whatsapp") {
      urlTujuan = `https://wa.me/?text=${encodeURIComponent(teks)}`;
    } else if (platform === "facebook") {
      urlTujuan = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
        urlUjian
      )}&quote=${encodeURIComponent(teks)}`;
    } else if (platform === "telegram") {
      urlTujuan = `https://t.me/share/url?url=${encodeURIComponent(
        urlUjian
      )}&text=${encodeURIComponent(teks)}`;
    } else if (platform === "x") {
      urlTujuan = `https://twitter.com/intent/tweet?text=${encodeURIComponent(teks)}`;
    }

    if (urlTujuan) {
      window.open(urlTujuan, "_blank", "noopener,noreferrer");
      setStatusShare("Gambar diunduh & teks disalin. Silakan lampirkan gambar jika perlu.");
    }
  };

  const salinTeksSaja = async (cert: ItemSertifikat) => {
    const teks = buatTeksUcapan(cert, dapatkanOrigin());
    if (navigator?.clipboard) {
      await navigator.clipboard.writeText(teks);
      setStatusShare("Teks ucapan berhasil disalin.");
    }
  };

  return (
    <div className="space-y-4">
      {daftarSertifikat.length === 0 ? (
        <div className="glass-card rounded-3xl p-8 sm:p-12 text-center space-y-4 shadow-xl border border-slate-200/80 dark:border-slate-800">
          <div className="mx-auto flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-500/20 to-indigo-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/30">
            <Award className="h-7 w-7 sm:h-8 sm:w-8" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              Belum Ada Sertifikat yang Diraih
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              Sertifikat kelulusan ber-QR resmi akan otomatis terbit begitu Anda berhasil mengerjakan ujian dan melampaui nilai KKM yang ditentukan.
            </p>
          </div>
          <div className="pt-1">
            <Link
              href="/ujian"
              prefetch={true}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-2.5 text-xs sm:text-sm font-bold text-white shadow-lg shadow-blue-600/30 hover:from-blue-500 hover:to-indigo-500 transition-all active:scale-[0.98]"
            >
              <BookOpen className="h-4 w-4" />
              <span>Jelajahi Paket Ulangan</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid gap-3.5 sm:gap-5 sm:grid-cols-2">
          {daftarSertifikat.map((cert, index) => {
            const infoGrade = dapatkanInfoGrade(cert.grade);
            const adalahTersalin = kodeTersalin === cert.kode_verifikasi;

            return (
              <div
                key={cert.id}
                style={{ animationDelay: `${index * 50}ms` }}
                className="animate-stagger glass-card hover:-translate-y-1 group relative flex flex-col justify-between rounded-2xl sm:rounded-3xl p-4 sm:p-5 transition-all duration-200 hover:border-blue-400 dark:hover:border-blue-500 shadow-md border border-slate-200/80 dark:border-slate-800"
              >
                <div className="space-y-3">
                  {/* Baris Atas: Tanggal, Nilai, & Grade sejajar */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-blue-500" />
                      {formatTanggalIndo(cert.terbit_pada)}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {infoGrade.grade && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-50/80 dark:bg-blue-950/60 px-2.5 py-0.5 text-[11px] font-bold text-blue-700 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800/50">
                          <span className="font-arabic-amiri text-xs">
                            {infoGrade.arab}
                          </span>
                          <span>• {infoGrade.label}</span>
                        </span>
                      )}
                      <span className="rounded-full bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-0.5 text-[11px] sm:text-xs font-black text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60 tabular-nums">
                        Nilai: {Math.round(Number(cert.nilai || 0))}
                      </span>
                    </div>
                  </div>

                  {/* Judul Ujian */}
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors leading-snug truncate">
                    {cert.judul_ujian}
                  </h3>

                  {/* Nomor Registrasi Verifikasi Ringkas (1 Baris) */}
                  <div className="rounded-xl bg-slate-100/70 dark:bg-slate-800/60 px-3 py-2 border border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider shrink-0">
                        Kode:
                      </span>
                      <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                        {cert.kode_verifikasi}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => salinKode(cert.kode_verifikasi)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:text-blue-600 hover:bg-slate-50 dark:hover:bg-slate-600 transition-colors shadow-xs shrink-0 cursor-pointer"
                      title="Salin Nomor Sertifikat"
                    >
                      {adalahTersalin ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 stroke-[2.5]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Tombol Aksi Kompak: PDF, PNG, Bagikan, Verifikasi */}
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={sedangUnduhPdfId === cert.id}
                    onClick={async () => {
                      setSedangUnduhPdfId(cert.id);
                      try {
                        const res = await fetch(
                          `/api/sertifikat/unduh?percobaan_id=${cert.percobaan_id}&format=pdf`
                        );
                        if (!res.ok) return;
                        const pdfBlob = await res.blob();
                        picuDownloadBlob(
                          pdfBlob,
                          buatNamaFileSertifikat(namaPeserta, cert.judul_ujian, "pdf")
                        );
                      } finally {
                        setSedangUnduhPdfId(null);
                      }
                    }}
                    className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white shadow-md shadow-blue-600/20 hover:bg-blue-500 transition-all active:scale-[0.98] cursor-pointer disabled:opacity-60"
                  >
                    {sedangUnduhPdfId === cert.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                    <span>PDF</span>
                  </button>

                  <button
                    type="button"
                    disabled={sedangUnduhPngId === cert.id}
                    onClick={async () => {
                      setSedangUnduhPngId(cert.id);
                      try {
                        const res = await fetch(
                          `/api/sertifikat/unduh?percobaan_id=${cert.percobaan_id}&format=png`
                        );
                        if (!res.ok) return;
                        const pngBlob = await konversiSvgKePngBlob(await res.blob());
                        if (pngBlob) {
                          picuDownloadBlob(
                            pngBlob,
                            buatNamaFileSertifikat(namaPeserta, cert.judul_ujian, "png")
                          );
                        }
                      } finally {
                        setSedangUnduhPngId(null);
                      }
                    }}
                    className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-all active:scale-[0.98] cursor-pointer disabled:opacity-60"
                  >
                    {sedangUnduhPngId === cert.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                    <span>PNG</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setStatusShare(null);
                      setCertDibagikan(cert);
                    }}
                    className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/50 px-3 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-all active:scale-[0.98] cursor-pointer"
                    title="Bagikan ke Media Sosial"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    <span>Bagikan</span>
                  </button>

                  <Link
                    href={`/verify/${cert.kode_verifikasi}`}
                    prefetch={true}
                    className="min-h-[40px] w-10 inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-blue-600 hover:bg-slate-50 dark:hover:bg-slate-700 transition-all shrink-0 active:scale-[0.98]"
                    title="Verifikasi Keaslian Sertifikat"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL BAGIKAN SERTIFIKAT (TENGAH LAYAR, KOMPAK, IKON MEDSOS)         */}
      {/* ==================================================================== */}
      {certDibagikan && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4"
          onClick={() => setCertDibagikan(null)}
        >
          <div
            className="w-full max-w-sm max-h-[85dvh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-2xl space-y-3.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Share2 className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
                  <span>Bagikan Capaian</span>
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {certDibagikan.judul_ujian}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCertDibagikan(null)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                aria-label="Tutup"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Pratinjau Teks Ucapan Syukur */}
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 p-3 text-xs text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed break-words">
              {buatTeksUcapan(certDibagikan, dapatkanOrigin())}
            </div>

            {statusShare && (
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 px-3 py-2 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                {statusShare}
              </div>
            )}

            {/* Tombol Utama: Bagikan Gambar + Teks (Native Share) */}
            <button
              type="button"
              disabled={sedangSiapkanGambar}
              onClick={() => bagikanNativeDenganGambar(certDibagikan)}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-md shadow-blue-600/25 hover:from-blue-500 hover:to-indigo-500 transition-all cursor-pointer disabled:opacity-60"
            >
              {sedangSiapkanGambar ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Menyiapkan Gambar...</span>
                </>
              ) : (
                <>
                  <Share2 className="h-4 w-4" />
                  <span>Bagikan Gambar + Teks</span>
                </>
              )}
            </button>

            {/* Baris Ikon Medsos Saja (Compact, Gambar + Teks) */}
            <div className="flex items-center justify-between gap-2 pt-1">
              {/* WhatsApp */}
              <button
                type="button"
                disabled={sedangSiapkanGambar}
                onClick={() => bagikanKePlatform(certDibagikan, "whatsapp")}
                aria-label="Bagikan ke WhatsApp"
                title="WhatsApp (Gambar + Teks)"
                className="flex h-11 flex-1 items-center justify-center rounded-2xl bg-[#25D366] text-white shadow-xs hover:opacity-90 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
              >
                <svg className="h-5 w-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5l-1.406 5.156 5.281-1.375c1.469.797 3.109 1.219 4.75 1.219 5.516 0 9.969-4.453 9.969-9.969S17.547 2 12.031 2zm5.813 14.125c-.25.703-1.438 1.344-2 1.422-.531.078-1.203.109-1.938-.125-.453-.141-1.031-.344-1.766-.656-3.094-1.344-5.109-4.469-5.266-4.672-.156-.203-1.266-1.688-1.266-3.219s.797-2.281 1.078-2.594c.281-.313.609-.391.813-.391.203 0 .406.016.578.016.188 0 .438-.078.688.531.25.609.859 2.094.938 2.25.078.156.125.344.031.547-.094.203-.141.328-.297.5-.156.172-.313.391-.453.516-.156.156-.313.328-.141.625.172.297.766 1.266 1.656 2.047 1.141 1.016 2.094 1.328 2.406 1.484.313.156.484.125.672-.078.188-.203.766-.891.969-1.203.203-.313.406-.25.688-.156.281.094 1.781.844 2.094 1 .313.156.516.234.594.359.078.125.078.734-.172 1.438z" />
                </svg>
              </button>

              {/* Instagram */}
              <button
                type="button"
                disabled={sedangSiapkanGambar}
                onClick={() => bagikanKePlatform(certDibagikan, "instagram")}
                aria-label="Bagikan ke Instagram"
                title="Instagram (Gambar + Teks)"
                className="flex h-11 flex-1 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white shadow-xs hover:opacity-90 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
              >
                <svg className="h-5 w-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3z" />
                </svg>
              </button>

              {/* Facebook */}
              <button
                type="button"
                disabled={sedangSiapkanGambar}
                onClick={() => bagikanKePlatform(certDibagikan, "facebook")}
                aria-label="Bagikan ke Facebook"
                title="Facebook (Gambar + Teks)"
                className="flex h-11 flex-1 items-center justify-center rounded-2xl bg-[#1877F2] text-white shadow-xs hover:opacity-90 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
              >
                <svg className="h-5 w-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" />
                </svg>
              </button>

              {/* Telegram */}
              <button
                type="button"
                disabled={sedangSiapkanGambar}
                onClick={() => bagikanKePlatform(certDibagikan, "telegram")}
                aria-label="Bagikan ke Telegram"
                title="Telegram (Gambar + Teks)"
                className="flex h-11 flex-1 items-center justify-center rounded-2xl bg-[#229ED9] text-white shadow-xs hover:opacity-90 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
              >
                <svg className="h-5 w-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 0 0-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z" />
                </svg>
              </button>

              {/* X / Twitter */}
              <button
                type="button"
                disabled={sedangSiapkanGambar}
                onClick={() => bagikanKePlatform(certDibagikan, "x")}
                aria-label="Bagikan ke X"
                title="X (Gambar + Teks)"
                className="flex h-11 flex-1 items-center justify-center rounded-2xl bg-slate-900 dark:bg-slate-700 text-white shadow-xs hover:opacity-90 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
              >
                <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </button>

              {/* Salin Teks */}
              <button
                type="button"
                onClick={() => salinTeksSaja(certDibagikan)}
                aria-label="Salin Teks Ucapan"
                title="Salin Teks"
                className="flex h-11 flex-1 items-center justify-center rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95 transition-all cursor-pointer"
              >
                <Copy className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
