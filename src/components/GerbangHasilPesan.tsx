"use client";

import React, { useState, useEffect } from "react";
import {
  CheckCircle2,
  HelpCircle,
  MessageSquareText,
  Send,
  EyeOff,
  ArrowRight,
  CheckCheck,
  Clock,
  Sparkles,
  AlertCircle,
} from "lucide-react";
import type { KategoriPesanPeserta, StatusBacaPesan } from "@/types/database";

export interface ItemPesanPesertaRingkas {
  id: string;
  kategori: KategoriPesanPeserta;
  isi: string;
  anonim: boolean;
  status_baca: StatusBacaPesan;
  balasan: string | null;
  dibalas_oleh_nama?: string | null;
  dibalas_pada: string | null;
  created_at: string;
}

interface GerbangHasilPesanProps {
  percobaanId: string;
  judulUjian: string;
  aktifPesanPeserta: boolean;
  promptPesanPeserta?: string | null;
  tampilkanGerbangAwal: boolean;
  daftarPesanAwal: ItemPesanPesertaRingkas[];
  children: React.ReactNode;
}

function formatWaktuSingkat(iso: string | null): string {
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

export default function GerbangHasilPesan({
  percobaanId,
  judulUjian,
  aktifPesanPeserta,
  promptPesanPeserta,
  tampilkanGerbangAwal,
  daftarPesanAwal,
  children,
}: GerbangHasilPesanProps) {
  const [gerbangAktif, setGerbangAktif] = useState(tampilkanGerbangAwal);
  const [daftarPesan, setDaftarPesan] =
    useState<ItemPesanPesertaRingkas[]>(daftarPesanAwal);

  // State form (terpisah per tab agar tidak hilang saat pindah tab)
  const [tabAktif, setTabAktif] = useState<KategoriPesanPeserta>("pertanyaan");
  const [teksPertanyaan, setTeksPertanyaan] = useState("");
  const [teksKritik, setTeksKritik] = useState("");
  const [anonim, setAnonim] = useState(false);
  const [sedangKirim, setSedangKirim] = useState(false);
  const [sedangLewati, setSedangLewati] = useState(false);
  const [errorForm, setErrorForm] = useState<string | null>(null);
  const [suksesBanner, setSuksesBanner] = useState<string | null>(null);
  const [bukaFormCadangan, setBukaFormCadangan] = useState(false);

  // Cek fallback sessionStorage agar tidak berkedip jika user baru saja klik Lewati
  useEffect(() => {
    if (!tampilkanGerbangAwal) return;
    try {
      if (sessionStorage.getItem(`arkana_pesan_lewati_${percobaanId}`) === "1") {
        setGerbangAktif(false);
      }
    } catch {
      // Abaikan
    }
  }, [percobaanId, tampilkanGerbangAwal]);

  const sudahKirimPertanyaan = daftarPesan.some(
    (p) => p.kategori === "pertanyaan"
  );
  const sudahKirimKritik = daftarPesan.some(
    (p) => p.kategori === "kritik_saran"
  );
  const masihBisaKirim =
    aktifPesanPeserta && (!sudahKirimPertanyaan || !sudahKirimKritik);

  useEffect(() => {
    if (sudahKirimPertanyaan && !sudahKirimKritik) {
      setTabAktif("kritik_saran");
    } else if (!sudahKirimPertanyaan && sudahKirimKritik) {
      setTabAktif("pertanyaan");
    }
  }, [sudahKirimPertanyaan, sudahKirimKritik]);

  const adaIsiSiapKirim =
    (!sudahKirimPertanyaan && teksPertanyaan.trim().length > 0) ||
    (!sudahKirimKritik && teksKritik.trim().length > 0);

  async function tanganiLewati() {
    setSedangLewati(true);
    setErrorForm(null);
    try {
      sessionStorage.setItem(`arkana_pesan_lewati_${percobaanId}`, "1");
    } catch {
      // Abaikan
    }
    try {
      await fetch("/api/ujian/pesan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aksi: "lewati", percobaan_id: percobaanId }),
      });
    } catch {
      // Tetap lanjut tampilkan nilai
    } finally {
      setSedangLewati(false);
      setGerbangAktif(false);
    }
  }

  async function tanganiKirim(dariGerbang: boolean) {
    setErrorForm(null);
    setSuksesBanner(null);

    const payloadPesan: Array<{ kategori: KategoriPesanPeserta; isi: string }> =
      [];
    if (!sudahKirimPertanyaan && teksPertanyaan.trim()) {
      payloadPesan.push({
        kategori: "pertanyaan",
        isi: teksPertanyaan.trim(),
      });
    }
    if (!sudahKirimKritik && teksKritik.trim()) {
      payloadPesan.push({
        kategori: "kritik_saran",
        isi: teksKritik.trim(),
      });
    }

    if (payloadPesan.length === 0) {
      setErrorForm(
        "Tulis pertanyaan atau kritik & saran terlebih dahulu, atau klik Lewati."
      );
      return;
    }

    setSedangKirim(true);
    try {
      const res = await fetch("/api/ujian/pesan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          percobaan_id: percobaanId,
          anonim,
          pesan: payloadPesan,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal mengirim pesan.");
      }

      const baru = (json.data || []) as ItemPesanPesertaRingkas[];
      setDaftarPesan((prev) => [...prev, ...baru]);
      setTeksPertanyaan("");
      setTeksKritik("");
      setBukaFormCadangan(false);
      setSuksesBanner(
        "Terima kasih! Pesan Anda telah dikirim. Balasan pengajar akan muncul di halaman ini."
      );

      if (dariGerbang) {
        try {
          sessionStorage.setItem(`arkana_pesan_lewati_${percobaanId}`, "1");
        } catch {
          // Abaikan
        }
        setGerbangAktif(false);
      }
    } catch (err: unknown) {
      setErrorForm(
        err instanceof Error ? err.message : "Gagal mengirim pesan."
      );
    } finally {
      setSedangKirim(false);
    }
  }

  const teksAktif =
    tabAktif === "pertanyaan" ? teksPertanyaan : teksKritik;
  const setTeksAktif = (val: string) => {
    if (tabAktif === "pertanyaan") setTeksPertanyaan(val);
    else setTeksKritik(val);
  };

  function renderFormIsian(dariGerbang: boolean) {
    return (
      <div className="space-y-4">
        {/* Segmented Control 50/50 */}
        <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100/90 dark:bg-slate-800/80 p-1.5 border border-slate-200/80 dark:border-slate-700/70">
          <button
            type="button"
            disabled={sudahKirimPertanyaan}
            onClick={() => setTabAktif("pertanyaan")}
            className={`relative flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs sm:text-sm font-bold transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
              tabAktif === "pertanyaan"
                ? "bg-white dark:bg-blue-600 text-blue-600 dark:text-white shadow-sm"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <HelpCircle className="h-4 w-4 shrink-0" />
            <span>Pertanyaan</span>
            {!sudahKirimPertanyaan && teksPertanyaan.trim().length > 0 && (
              <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
            )}
          </button>

          <button
            type="button"
            disabled={sudahKirimKritik}
            onClick={() => setTabAktif("kritik_saran")}
            className={`relative flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs sm:text-sm font-bold transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
              tabAktif === "kritik_saran"
                ? "bg-white dark:bg-blue-600 text-blue-600 dark:text-white shadow-sm"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <MessageSquareText className="h-4 w-4 shrink-0" />
            <span>Kritik &amp; Saran</span>
            {!sudahKirimKritik && teksKritik.trim().length > 0 && (
              <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
            )}
          </button>
        </div>

        {/* Textarea */}
        <div className="space-y-1.5">
          <textarea
            rows={4}
            maxLength={1000}
            value={teksAktif}
            onChange={(e) => setTeksAktif(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && adaIsiSiapKirim) {
                e.preventDefault();
                tanganiKirim(dariGerbang);
              }
            }}
            placeholder={
              tabAktif === "pertanyaan"
                ? "Tulis pertanyaan seputar materi atau soal ujian ini... (Anda juga bisa mengisi tab Kritik & Saran sekaligus)"
                : "Tulis kritik, saran, atau masukan untuk kualitas soal & pembelajaran..."
            }
            className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-4 py-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none resize-none"
          />
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 px-1">
            <span>Tips: Anda bisa mengisi kedua tab lalu kirim sekaligus.</span>
            <span className="tabular-nums font-semibold">
              {teksAktif.length}/1000
            </span>
          </div>
        </div>

        {/* Toggle Mode Anonim */}
        <label className="flex items-start gap-3 rounded-2xl border border-slate-200/80 dark:border-slate-700/70 bg-slate-50/80 dark:bg-slate-800/40 p-3.5 cursor-pointer select-none">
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
              Nama, email, dan nilai Anda disembunyikan dari Admin, namun Anda tetap akan menerima balasan di halaman hasil ini.
            </p>
          </div>
        </label>

        {errorForm && (
          <div className="flex items-center gap-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorForm}</span>
          </div>
        )}

        {/* Tombol Aksi */}
        {dariGerbang ? (
          <div className="flex flex-col sm:flex-row-reverse items-stretch sm:items-center gap-2.5 pt-1">
            <button
              type="button"
              disabled={sedangKirim || !adaIsiSiapKirim}
              onClick={() => tanganiKirim(true)}
              className="flex-1 min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-blue-600/25 hover:from-blue-500 hover:to-indigo-500 transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <Send className="h-4 w-4" />
              <span>{sedangKirim ? "Mengirim..." : "Kirim & Lihat Nilai"}</span>
            </button>

            <button
              type="button"
              disabled={sedangLewati || sedangKirim}
              onClick={tanganiLewati}
              className="min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <span>
                {sedangLewati ? "Membuka nilai..." : "Lewati, Langsung Lihat Nilai"}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setBukaFormCadangan(false);
                setErrorForm(null);
              }}
              className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Tutup
            </button>
            <button
              type="button"
              disabled={sedangKirim || !adaIsiSiapKirim}
              onClick={() => tanganiKirim(false)}
              className="min-h-[40px] inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-blue-600/20 hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{sedangKirim ? "Mengirim..." : "Kirim Pesan"}</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  // MODE 1: Layar Transisi Sebelum Nilai
  if (gerbangAktif) {
    return (
      <div className="max-w-xl mx-auto py-4 sm:py-8">
        <div className="glass-card rounded-3xl p-5 sm:p-8 shadow-2xl border border-slate-200/80 dark:border-white/[0.08] space-y-5">
          <div className="text-center space-y-2.5">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 px-3.5 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Jawaban berhasil disimpan</span>
            </div>

            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
              Ada Pertanyaan atau Masukan?
            </h1>

            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-md mx-auto">
              {promptPesanPeserta ||
                `Sampaikan pertanyaan materi atau kritik & saran untuk "${judulUjian}" sebelum melihat nilai (opsional).`}
            </p>
          </div>

          {renderFormIsian(true)}
        </div>
      </div>
    );
  }

  // MODE 2: Halaman Hasil Normal + Kartu Riwayat Pesan & Balasan di Bawah
  return (
    <div className="space-y-4 sm:space-y-6">
      {children}

      {/* Seksi Pesan & Balasan di Bagian Bawah Halaman Hasil */}
      {(daftarPesan.length > 0 || masihBisaKirim) && (
        <div className="glass-card rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-slate-200/80 dark:border-white/[0.08] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
                <MessageSquareText className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  Pesan &amp; Balasan Anda
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                  Pertanyaan maupun masukan terkait ujian ini beserta balasan pengajar.
                </p>
              </div>
            </div>

            {masihBisaKirim && !bukaFormCadangan && (
              <button
                type="button"
                onClick={() => setBukaFormCadangan(true)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-500 transition-colors cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {daftarPesan.length === 0
                    ? "Tulis Pertanyaan / Masukan"
                    : "Tambah Pesan Lainnya"}
                </span>
              </button>
            )}
          </div>

          {suksesBanner && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 px-3.5 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{suksesBanner}</span>
            </div>
          )}

          {daftarPesan.length > 0 && (
            <div className="space-y-3">
              {daftarPesan.map((p) => (
                <div
                  key={p.id}
                  className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/75 dark:bg-slate-900/50 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          p.kategori === "pertanyaan"
                            ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/60"
                            : "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60"
                        }`}
                      >
                        {p.kategori === "pertanyaan"
                          ? "Pertanyaan"
                          : "Kritik & Saran"}
                      </span>

                      {p.anonim && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/60">
                          <EyeOff className="h-3 w-3" />
                          Anonim
                        </span>
                      )}
                    </div>

                    <span className="text-[11px] text-slate-400">
                      {formatWaktuSingkat(p.created_at)}
                    </span>
                  </div>

                  <p className="text-sm text-slate-800 dark:text-slate-100 whitespace-pre-wrap leading-relaxed">
                    {p.isi}
                  </p>

                  {p.balasan ? (
                    <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/35 p-3.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                          <CheckCheck className="h-3.5 w-3.5" />
                          {p.dibalas_oleh_nama
                            ? `Dijawab oleh ${p.dibalas_oleh_nama}`
                            : "Balasan Pengajar / Admin"}
                        </span>
                        {p.dibalas_pada && (
                          <span className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80">
                            {formatWaktuSingkat(p.dibalas_pada)}
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-100 whitespace-pre-wrap leading-relaxed">
                        {p.balasan}
                      </p>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                      <Clock className="h-3.5 w-3.5" />
                      <span>Menunggu balasan pengajar</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {bukaFormCadangan && masihBisaKirim && (
            <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800">
              {renderFormIsian(false)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
