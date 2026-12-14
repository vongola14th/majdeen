"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  MessageCircleQuestion,
  X,
  Send,
  EyeOff,
  CheckCheck,
  Clock,
  CheckCircle2,
  AlertCircle,
  MessageSquare,
  Trash2,
} from "lucide-react";

const KUNCI_STORAGE_DIBACA = "arkana_tanya_ustadz_dibaca";

interface ItemTanyaUstadz {
  id: string;
  isi: string;
  anonim: boolean;
  status_baca: string;
  balasan: string | null;
  dibalas_oleh_nama?: string | null;
  dibalas_pada: string | null;
  created_at: string;
}

function formatWaktu(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function TombolTanyaUstadzMelayang({
  dalamWadah = false,
  aktifAwal,
}: {
  dalamWadah?: boolean;
  aktifAwal?: boolean;
} = {}) {
  const [aktif, setAktif] = useState(aktifAwal ?? false);
  const [modalTerbuka, setModalTerbuka] = useState(false);
  const [pillTerbuka, setPillTerbuka] = useState(false);
  const pillRef = useRef<HTMLDivElement | null>(null);
  const [tab, setTab] = useState<"tanya" | "riwayat">("tanya");
  const [riwayat, setRiwayat] = useState<ItemTanyaUstadz[]>([]);
  const [petaDibaca, setPetaDibaca] = useState<Record<string, string>>({});
  const [idDihapus, setIdDihapus] = useState<string | null>(null);
  const [isi, setIsi] = useState("");
  const [anonim, setAnonim] = useState(false);
  const [sedangKirim, setSedangKirim] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [suksesMsg, setSuksesMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KUNCI_STORAGE_DIBACA);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          setPetaDibaca(parsed as Record<string, string>);
        }
      }
    } catch {
      // Abaikan
    }
  }, []);

  const tandaiSemuaTerjawabSudahDibaca = useCallback(
    (daftar: ItemTanyaUstadz[]) => {
      const terjawab = daftar.filter((r) => Boolean(r.balasan));
      if (terjawab.length === 0) return;

      setPetaDibaca((prev) => {
        let adaPerubahan = false;
        const baru = { ...prev };
        for (const item of terjawab) {
          const cap = item.dibalas_pada || item.created_at;
          if (baru[item.id] !== cap) {
            baru[item.id] = cap;
            adaPerubahan = true;
          }
        }
        if (!adaPerubahan) return prev;
        try {
          localStorage.setItem(KUNCI_STORAGE_DIBACA, JSON.stringify(baru));
        } catch {
          // Abaikan
        }
        return baru;
      });
    },
    []
  );

  const muatData = useCallback(async () => {
    try {
      const res = await fetch("/api/ujian/pesan?mode=tanya_ustadz", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = await res.json();
      setAktif(Boolean(json.tanya_ustadz_aktif));
      setRiwayat(Array.isArray(json.pesan) ? json.pesan : []);
    } catch {
      // Abaikan jika gagal
    }
  }, []);

  useEffect(() => {
    muatData();

    const tanganiFokus = () => {
      muatData();
    };
    const tanganiVisibility = () => {
      if (document.visibilityState === "visible") {
        muatData();
      }
    };
    const tanganiSwMessage = (event: MessageEvent) => {
      if (event.data?.type === "ARKANA_PUSH_MASUK") {
        muatData();
      }
    };

    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        muatData();
      }
    }, 15000);

    window.addEventListener("focus", tanganiFokus);
    document.addEventListener("visibilitychange", tanganiVisibility);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("message", tanganiSwMessage);
    }

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", tanganiFokus);
      document.removeEventListener("visibilitychange", tanganiVisibility);
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("message", tanganiSwMessage);
      }
    };
  }, [muatData]);

  // Refresh riwayat setiap kali modal dibuka agar balasan terbaru langsung muncul
  useEffect(() => {
    if (modalTerbuka) {
      muatData();
    }
  }, [modalTerbuka, muatData]);

  // Saat modal terbuka di tab Riwayat & Balasan, tandai semua balasan sebagai sudah dibaca
  useEffect(() => {
    if (modalTerbuka && tab === "riwayat") {
      tandaiSemuaTerjawabSudahDibaca(riwayat);
    }
  }, [modalTerbuka, tab, riwayat, tandaiSemuaTerjawabSudahDibaca]);

  useEffect(() => {
    if (!pillTerbuka) return;
    const tanganiKlikLuar = (e: MouseEvent | TouchEvent) => {
      if (pillRef.current && !pillRef.current.contains(e.target as Node)) {
        setPillTerbuka(false);
      }
    };
    document.addEventListener("mousedown", tanganiKlikLuar);
    document.addEventListener("touchstart", tanganiKlikLuar);
    return () => {
      document.removeEventListener("mousedown", tanganiKlikLuar);
      document.removeEventListener("touchstart", tanganiKlikLuar);
    };
  }, [pillTerbuka]);

  if (!aktif) return null;

  const jumlahBelumDibaca = riwayat.filter((r) => {
    if (!r.balasan) return false;
    const cap = r.dibalas_pada || r.created_at;
    return petaDibaca[r.id] !== cap;
  }).length;

  async function tanganiHapusPertanyaan(id: string) {
    const konfirmasi = window.confirm(
      "Hapus pertanyaan ini dari riwayat Anda?"
    );
    if (!konfirmasi) return;

    setIdDihapus(id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/ujian/pesan?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal menghapus pertanyaan.");
      }
      setRiwayat((prev) => prev.filter((item) => item.id !== id));
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal menghapus pertanyaan."
      );
    } finally {
      setIdDihapus(null);
    }
  }

  async function tanganiKirim(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuksesMsg(null);

    const teks = isi.trim();
    if (!teks) {
      setErrorMsg("Tulis pertanyaan Anda terlebih dahulu.");
      return;
    }

    setSedangKirim(true);
    try {
      const res = await fetch("/api/ujian/pesan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sumber: "tanya_ustadz",
          isi: teks,
          anonim,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal mengirim pertanyaan.");
      }

      if (json.data) {
        setRiwayat((prev) => [json.data as ItemTanyaUstadz, ...prev]);
      }
      setIsi("");
      setTab("riwayat");
      setSuksesMsg(
        "Pertanyaan berhasil dikirim! Balasan Ustadz akan muncul di sini."
      );
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal mengirim pertanyaan."
      );
    } finally {
      setSedangKirim(false);
    }
  }

  return (
    <>
      {/* Floating Button di Kanan Bawah di Atas Mobile Navbar (Khusus Peserta) */}
      <div
        ref={pillRef}
        className={
          dalamWadah
            ? ""
            : "fixed right-4 bottom-20 lg:right-6 lg:bottom-6 z-40"
        }
      >
        <motion.div
          animate={{ y: [0, -5, 0] }}
          transition={{ repeat: Infinity, duration: 3, ease: "easeInOut" }}
        >
          {/* Mobile (< lg): 2-tap (Tap 1 expand icon -> label, Tap 2 buka modal) */}
          <motion.button
            type="button"
            layout
            onClick={() => {
              if (!pillTerbuka) {
                setPillTerbuka(true);
                return;
              }
              setPillTerbuka(false);
              if (jumlahBelumDibaca > 0) {
                setTab("riwayat");
                tandaiSemuaTerjawabSudahDibaca(riwayat);
              } else {
                setTab("tanya");
              }
              setModalTerbuka(true);
              setErrorMsg(null);
              setSuksesMsg(null);
            }}
            aria-label={
              pillTerbuka ? "Buka modal Tanya Ustadz" : "Tampilkan Tanya Ustadz"
            }
            transition={{ type: "spring", stiffness: 420, damping: 30 }}
            className="lg:hidden relative flex h-12 items-center gap-2 rounded-full bg-gradient-to-tr from-blue-700 via-blue-600 to-indigo-600 px-3.5 text-white shadow-[0_12px_30px_-6px_rgba(37,99,235,0.65)] ring-2 ring-white/85 dark:ring-slate-900/90 active:scale-95 transition-colors cursor-pointer"
          >
            <MessageCircleQuestion className="h-5 w-5 shrink-0" />
            <AnimatePresence initial={false}>
              {pillTerbuka && (
                <motion.span
                  initial={{ opacity: 0, width: 0 }}
                  animate={{ opacity: 1, width: "auto" }}
                  exit={{ opacity: 0, width: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden whitespace-nowrap text-xs font-bold tracking-wide"
                >
                  Tanya Ustadz
                </motion.span>
              )}
            </AnimatePresence>
            {jumlahBelumDibaca > 0 && (
              <span
                title={`${jumlahBelumDibaca} balasan baru belum dibaca`}
                className={
                  pillTerbuka
                    ? "flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-400 px-1 text-[10px] font-black text-slate-950 shadow-xs"
                    : "absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-400 px-1 text-[10px] font-black text-slate-950 ring-2 ring-white dark:ring-slate-900 shadow-xs"
                }
              >
                {jumlahBelumDibaca}
              </span>
            )}
          </motion.button>

          {/* Desktop (>= lg): Langsung tampil penuh, 1 klik buka modal */}
          <button
            type="button"
            onClick={() => {
              if (jumlahBelumDibaca > 0) {
                setTab("riwayat");
                tandaiSemuaTerjawabSudahDibaca(riwayat);
              } else {
                setTab("tanya");
              }
              setModalTerbuka(true);
              setErrorMsg(null);
              setSuksesMsg(null);
            }}
            aria-label="Tanya Ustadz"
            className="hidden lg:flex group relative h-12 items-center gap-2 rounded-full bg-gradient-to-tr from-blue-700 via-blue-600 to-indigo-600 px-4 text-white shadow-[0_12px_30px_-6px_rgba(37,99,235,0.65)] ring-2 ring-white/85 dark:ring-slate-900/90 hover:from-blue-600 hover:to-indigo-500 active:scale-95 transition-all cursor-pointer"
          >
            <MessageCircleQuestion className="h-5 w-5 shrink-0" />
            <span className="text-xs font-bold tracking-wide whitespace-nowrap">
              Tanya Ustadz
            </span>
            {jumlahBelumDibaca > 0 && (
              <span
                title={`${jumlahBelumDibaca} balasan baru belum dibaca`}
                className="flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-400 px-1 text-[10px] font-black text-slate-950 shadow-xs"
              >
                {jumlahBelumDibaca}
              </span>
            )}
          </button>
        </motion.div>
      </div>

      {/* Modal Tanya Ustadz */}
      <AnimatePresence>
        {modalTerbuka && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalTerbuka(false)}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            />

            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Tanya Ustadz"
              initial={{ opacity: 0, y: 24, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.97 }}
              transition={{ type: "spring", stiffness: 360, damping: 30 }}
              className="relative z-10 w-full sm:max-w-lg max-h-[88dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-white/10 shadow-2xl overflow-hidden"
            >
              {/* Header */}
              <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 bg-gradient-to-r from-blue-600/10 via-indigo-600/5 to-transparent">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-700 to-indigo-600 text-white shadow-md shadow-blue-600/25">
                    <MessageCircleQuestion className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-black text-slate-900 dark:text-white truncate">
                      Tanya Ustadz
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      Kirim pertanyaan materi langsung ke pengajar
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setModalTerbuka(false)}
                  aria-label="Tutup modal"
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Tabs */}
              <div className="px-5 pt-3.5">
                <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 dark:bg-slate-800/80 p-1">
                  <button
                    type="button"
                    onClick={() => setTab("tanya")}
                    className={`rounded-xl py-2 text-xs font-bold transition-all cursor-pointer ${
                      tab === "tanya"
                        ? "bg-white dark:bg-blue-600 text-blue-600 dark:text-white shadow-xs"
                        : "text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    Ajukan Pertanyaan
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab("riwayat")}
                    className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition-all cursor-pointer ${
                      tab === "riwayat"
                        ? "bg-white dark:bg-blue-600 text-blue-600 dark:text-white shadow-xs"
                        : "text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    <span>Riwayat &amp; Balasan</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-black ${
                        tab === "riwayat"
                          ? "bg-blue-50 text-blue-600 dark:bg-blue-700 dark:text-white"
                          : "bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      {riwayat.length}
                    </span>
                  </button>
                </div>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto p-5">
                {tab === "tanya" ? (
                  <form onSubmit={tanganiKirim} className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                        Pertanyaan Anda
                      </label>
                      <textarea
                        rows={5}
                        maxLength={1000}
                        value={isi}
                        onChange={(e) => setIsi(e.target.value)}
                        placeholder="Assalamu'alaikum Ustadz, izin bertanya mengenai..."
                        className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 px-4 py-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none resize-none"
                      />
                      <div className="flex justify-end text-[11px] text-slate-400 tabular-nums">
                        {isi.length}/1000
                      </div>
                    </div>

                    <label className="flex items-start gap-3 rounded-2xl border border-slate-200/80 dark:border-slate-700/70 bg-slate-50 dark:bg-slate-800/40 p-3.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={anonim}
                        onChange={(e) => setAnonim(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                      />
                      <div className="space-y-0.5 text-xs">
                        <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-100">
                          <EyeOff className="h-3.5 w-3.5 text-indigo-500" />
                          <span>Kirim sebagai Anonim</span>
                        </div>
                        <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                          Identitas Anda disembunyikan, namun balasan Ustadz tetap muncul di tab Riwayat Anda.
                        </p>
                      </div>
                    </label>

                    {errorMsg && (
                      <div className="flex items-center gap-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>{errorMsg}</span>
                      </div>
                    )}

                    {suksesMsg && (
                      <div className="flex items-center gap-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 px-3.5 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>{suksesMsg}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={sedangKirim || !isi.trim()}
                      className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-blue-600/25 hover:from-blue-500 hover:to-indigo-500 transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                    >
                      <Send className="h-4 w-4" />
                      <span>
                        {sedangKirim ? "Mengirim..." : "Kirim Pertanyaan"}
                      </span>
                    </button>
                  </form>
                ) : (
                  <div className="space-y-3">
                    {suksesMsg && (
                      <div className="flex items-center gap-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 px-3.5 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>{suksesMsg}</span>
                      </div>
                    )}
                    {errorMsg && (
                      <div className="flex items-center gap-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>{errorMsg}</span>
                      </div>
                    )}
                    {riwayat.length === 0 ? (
                      <div className="py-10 text-center space-y-2">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400">
                          <MessageSquare className="h-6 w-6" />
                        </div>
                        <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                          Belum ada pertanyaan
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Pertanyaan yang Anda kirim lewat Tanya Ustadz beserta jawabannya akan muncul di sini.
                        </p>
                      </div>
                    ) : (
                      riwayat.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              {item.anonim && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/60">
                                  <EyeOff className="h-2.5 w-2.5" />
                                  Anonim
                                </span>
                              )}
                              {item.balasan ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                                  <CheckCheck className="h-2.5 w-2.5" />
                                  Dijawab
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full bg-slate-200/80 dark:bg-slate-700 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                                  <Clock className="h-2.5 w-2.5" />
                                  Menunggu
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] text-slate-400">
                                {formatWaktu(item.created_at)}
                              </span>
                              <button
                                type="button"
                                disabled={idDihapus === item.id}
                                onClick={() => tanganiHapusPertanyaan(item.id)}
                                title="Hapus pertanyaan ini"
                                aria-label="Hapus pertanyaan"
                                className="flex h-6 w-6 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer disabled:opacity-40"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-100 whitespace-pre-wrap leading-relaxed">
                            {item.isi}
                          </p>

                          {item.balasan && (
                            <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/80 dark:bg-emerald-950/40 p-3 space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                                  {item.dibalas_oleh_nama
                                    ? `Dijawab oleh ${item.dibalas_oleh_nama}`
                                    : "Jawaban Ustadz / Admin"}
                                </span>
                                {item.dibalas_pada && (
                                  <span className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80">
                                    {formatWaktu(item.dibalas_pada)}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-100 whitespace-pre-wrap leading-relaxed">
                                {item.balasan}
                              </p>
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
