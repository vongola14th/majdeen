"use client";

import { useState, useEffect, useCallback } from "react";
import { AnimatePresence, motion } from "framer-motion";
import ToastNotifikasi from "@/components/ToastNotifikasi";
import {
  Plus,
  Search,
  Edit3,
  Copy,
  Trash2,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  Tag,
  X,
  RefreshCw,
  FileSpreadsheet,
  User,
  Pencil,
} from "lucide-react";
import EditorSoal, { type DataSoal } from "@/components/EditorSoal";
import ModalImporSoal from "@/components/ModalImporSoal";
import { adalahMultiJawaban, formatLabelKunci } from "@/lib/jawaban";
import type { Soal, StatusSoal, Ujian } from "@/types/database";

const LABEL_STATUS_SOAL: Record<StatusSoal, { teks: string; kelas: string }> = {
  aktif: {
    teks: "Aktif",
    kelas: "bg-[#f0fdf4] text-[#16a34a] border border-[#bbf7d0]",
  },
  draf: {
    teks: "Draf",
    kelas: "bg-[#fff7ed] text-[#ea580c] border border-[#fdba74]",
  },
  arsip: {
    teks: "Arsip",
    kelas: "bg-[#f1f5f9] text-[#475569] border border-[#cbd5e1]",
  },
};

function ringkasHtml(html: string, maksKarakter = 180): string {
  const polos = html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!polos) return "(Pertanyaan kosong)";
  return polos.length > maksKarakter ? `${polos.slice(0, maksKarakter)}…` : polos;
}

function soalKeDataSoal(soal: Soal): Partial<DataSoal> {
  return {
    id: soal.id,
    pertanyaan: soal.pertanyaan_html,
    opsi_a: soal.pilihan_a_html,
    opsi_b: soal.pilihan_b_html,
    opsi_c: soal.pilihan_c_html,
    opsi_d: soal.pilihan_d_html,
    jawaban_benar: soal.kunci_jawaban,
    penjelasan: soal.pembahasan_html || "",
    arah_teks: soal.pertanyaan_dir === "rtl" ? "rtl" : "ltr",
    font_arab: "amiri",
  };
}

export default function KelolaBankSoal({ ujianId }: { ujianId: string }) {
  const [infoUjian, setInfoUjian] = useState<Ujian | null>(null);
  const [daftarSoal, setDaftarSoal] = useState<Soal[]>([]);
  const [daftarKategori, setDaftarKategori] = useState<string[]>([]);
  const [sedangMuat, setSedangMuat] = useState(true);
  const [pesanError, setPesanError] = useState<string | null>(null);
  const [pesanSukses, setPesanSukses] = useState<string | null>(null);

  // Pencarian & filter
  const [kataKunci, setKataKunci] = useState("");
  const [filterKategori, setFilterKategori] = useState("semua");
  const [filterStatus, setFilterStatus] = useState("semua");
  const [modalImporTerbuka, setModalImporTerbuka] = useState(false);

  // Editor state
  const [editorTerbuka, setEditorTerbuka] = useState(false);
  const [soalDiedit, setSoalDiedit] = useState<Soal | null>(null);
  const [kategoriInput, setKategoriInput] = useState("");
  const [statusInput, setStatusInput] = useState<StatusSoal>("aktif");

  // Konfirmasi hapus
  const [soalAkanDihapus, setSoalAkanDihapus] = useState<Soal | null>(null);
  const [sedangHapus, setSedangHapus] = useState(false);
  const [idSoalDisorot, setIdSoalDisorot] = useState<string | null>(null);

  const sorotKartuSoal = useCallback((idTarget: string | null) => {
    if (!idTarget) return;
    setIdSoalDisorot(idTarget);
    requestAnimationFrame(() => {
      document
        .getElementById(`kartu-soal-${idTarget}`)
        ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
    setTimeout(() => {
      setIdSoalDisorot((curr) => (curr === idTarget ? null : curr));
    }, 3500);
  }, []);

  const muatData = useCallback(async (muatUlangDiam = false) => {
    if (!muatUlangDiam) setSedangMuat(true);
    setPesanError(null);
    try {
      const [resUjian, resSoal] = await Promise.all([
        fetch(`/api/admin/ujian?id=${encodeURIComponent(ujianId)}`, {
          cache: "no-store",
        }),
        fetch(`/api/admin/soal?ujian_id=${encodeURIComponent(ujianId)}`, {
          cache: "no-store",
        }),
      ]);

      const jsonUjian = await resUjian.json();
      if (!resUjian.ok) {
        throw new Error(jsonUjian.error || "Gagal memuat detail ujian.");
      }

      const jsonSoal = await resSoal.json();
      if (!resSoal.ok) {
        throw new Error(jsonSoal.error || "Gagal memuat daftar soal.");
      }

      setInfoUjian(jsonUjian.ujian || null);
      setDaftarSoal(jsonSoal.soal || []);
      setDaftarKategori(jsonSoal.kategori || []);
    } catch (err: unknown) {
      setPesanError(err instanceof Error ? err.message : "Gagal memuat data bank soal.");
    } finally {
      setSedangMuat(false);
    }
  }, [ujianId]);

  useEffect(() => {
    muatData();
  }, [muatData]);

  // Kunci scroll latar & dukung tombol Escape saat modal editor terbuka
  useEffect(() => {
    if (!editorTerbuka) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const tanganiKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setEditorTerbuka(false);
        setSoalDiedit(null);
      }
    };
    window.addEventListener("keydown", tanganiKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", tanganiKey);
    };
  }, [editorTerbuka]);

  const bukaTambahSoal = () => {
    setSoalDiedit(null);
    setKategoriInput("");
    setStatusInput("aktif");
    setEditorTerbuka(true);
  };

  const bukaEditSoal = (soal: Soal) => {
    setSoalDiedit(soal);
    setKategoriInput(soal.kategori || "");
    setStatusInput(soal.status);
    setEditorTerbuka(true);
  };

  const tanganiSimpanDariEditor = async (data: DataSoal) => {
    if (!data.jawaban_benar) {
      throw new Error("Pilih minimal satu kunci jawaban benar (A, B, C, atau D).");
    }

    const payload = {
      ...(soalDiedit ? { id: soalDiedit.id } : { ujian_id: ujianId }),
      kategori: kategoriInput.trim() || null,
      status: statusInput,
      pertanyaan_html: data.pertanyaan,
      pertanyaan_dir: data.arah_teks,
      pilihan_a_html: data.opsi_a,
      pilihan_a_dir: data.arah_teks,
      pilihan_b_html: data.opsi_b,
      pilihan_b_dir: data.arah_teks,
      pilihan_c_html: data.opsi_c,
      pilihan_c_dir: data.arah_teks,
      pilihan_d_html: data.opsi_d,
      pilihan_d_dir: data.arah_teks,
      kunci_jawaban: data.jawaban_benar,
      pembahasan_html: data.penjelasan || null,
      pembahasan_dir: data.arah_teks,
    };

    const res = await fetch("/api/admin/soal", {
      method: soalDiedit ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.error || "Gagal menyimpan soal.");
    }

    const idTargetSimpan = soalDiedit?.id || json.soal?.id || null;
    setEditorTerbuka(false);
    setSoalDiedit(null);
    setPesanSukses(
      soalDiedit ? "Soal berhasil diperbarui." : "Soal baru berhasil ditambahkan."
    );
    await muatData(true);
    sorotKartuSoal(idTargetSimpan);
    setTimeout(() => setPesanSukses(null), 4000);
  };

  const tanganiDuplikatDariEditor = async (data: DataSoal) => {
    setPesanError(null);
    try {
      if (!data.jawaban_benar) {
        throw new Error("Pilih kunci jawaban terlebih dahulu sebelum menduplikat.");
      }

      const res = await fetch("/api/admin/soal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ujian_id: ujianId,
          kategori: kategoriInput.trim() || null,
          status: "draf",
          pertanyaan_html: data.pertanyaan,
          pertanyaan_dir: data.arah_teks,
          pilihan_a_html: data.opsi_a,
          pilihan_a_dir: data.arah_teks,
          pilihan_b_html: data.opsi_b,
          pilihan_b_dir: data.arah_teks,
          pilihan_c_html: data.opsi_c,
          pilihan_c_dir: data.arah_teks,
          pilihan_d_html: data.opsi_d,
          pilihan_d_dir: data.arah_teks,
          kunci_jawaban: data.jawaban_benar,
          pembahasan_html: data.penjelasan || null,
          pembahasan_dir: data.arah_teks,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal menduplikat soal.");
      }
      const idSalinan = json.soal?.id || soalDiedit?.id || null;
      setEditorTerbuka(false);
      setSoalDiedit(null);
      setPesanSukses("Soal berhasil diduplikat dengan status Draf.");
      await muatData(true);
      sorotKartuSoal(idSalinan);
      setTimeout(() => setPesanSukses(null), 4000);
    } catch (err: unknown) {
      setPesanError(err instanceof Error ? err.message : "Gagal menduplikat soal.");
    }
  };

  const tanganiDuplikatSoalLangsung = async (soal: Soal) => {
    setPesanError(null);
    setPesanSukses(null);
    try {
      const res = await fetch("/api/admin/soal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ujian_id: ujianId,
          kategori: soal.kategori,
          status: "draf",
          pertanyaan_html: soal.pertanyaan_html,
          pertanyaan_dir: soal.pertanyaan_dir,
          gambar_soal_url: soal.gambar_soal_url,
          youtube_video_id: soal.youtube_video_id,
          pilihan_a_html: soal.pilihan_a_html,
          pilihan_a_dir: soal.pilihan_a_dir,
          pilihan_a_gambar_url: soal.pilihan_a_gambar_url,
          pilihan_b_html: soal.pilihan_b_html,
          pilihan_b_dir: soal.pilihan_b_dir,
          pilihan_b_gambar_url: soal.pilihan_b_gambar_url,
          pilihan_c_html: soal.pilihan_c_html,
          pilihan_c_dir: soal.pilihan_c_dir,
          pilihan_c_gambar_url: soal.pilihan_c_gambar_url,
          pilihan_d_html: soal.pilihan_d_html,
          pilihan_d_dir: soal.pilihan_d_dir,
          pilihan_d_gambar_url: soal.pilihan_d_gambar_url,
          kunci_jawaban: soal.kunci_jawaban,
          pembahasan_html: soal.pembahasan_html,
          pembahasan_dir: soal.pembahasan_dir,
          pembahasan_gambar_url: soal.pembahasan_gambar_url,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal menduplikat soal.");
      }
      const idSalinan = json.soal?.id || soal.id;
      setPesanSukses("Salinan soal berhasil dibuat dengan status Draf.");
      await muatData(true);
      sorotKartuSoal(idSalinan);
      setTimeout(() => setPesanSukses(null), 4000);
    } catch (err: unknown) {
      setPesanError(err instanceof Error ? err.message : "Gagal menduplikat soal.");
    }
  };

  const tanganiHapusSoal = async () => {
    if (!soalAkanDihapus) return;
    setSedangHapus(true);
    setPesanError(null);
    setPesanSukses(null);
    try {
      const res = await fetch(
        `/api/admin/soal?id=${encodeURIComponent(soalAkanDihapus.id)}`,
        { method: "DELETE" }
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal menghapus soal.");
      }
      setSoalAkanDihapus(null);
      setPesanSukses("Soal berhasil dihapus.");
      await muatData(true);
      setTimeout(() => setPesanSukses(null), 4000);
    } catch (err: unknown) {
      setPesanError(err instanceof Error ? err.message : "Gagal menghapus soal.");
    } finally {
      setSedangHapus(false);
    }
  };

  const soalTersaring = daftarSoal.filter((s) => {
    const cocokKategori =
      filterKategori === "semua" ||
      (filterKategori === "__tanpa_kategori__"
        ? !s.kategori
        : s.kategori === filterKategori);
    const cocokStatus = filterStatus === "semua" || s.status === filterStatus;
    const kata = kataKunci.trim().toLowerCase();
    const cocokCari =
      !kata ||
      ringkasHtml(s.pertanyaan_html, 1000).toLowerCase().includes(kata) ||
      ringkasHtml(s.pilihan_a_html, 500).toLowerCase().includes(kata) ||
      ringkasHtml(s.pilihan_b_html, 500).toLowerCase().includes(kata) ||
      ringkasHtml(s.pilihan_c_html, 500).toLowerCase().includes(kata) ||
      ringkasHtml(s.pilihan_d_html, 500).toLowerCase().includes(kata) ||
      (s.kategori || "").toLowerCase().includes(kata);

    return cocokKategori && cocokStatus && cocokCari;
  });

  return (
    <div className="space-y-6">
      {/* Header Info Ujian */}
      {infoUjian && (
        <div className="glass-card shadow-kartu-bawah rounded-2xl p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Bank Soal Ujian
            </p>
            <h1 className="text-xl font-black text-slate-900 dark:text-white sm:text-2xl mt-0.5 tracking-tight">
              {infoUjian.judul}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Total di bank soal: <strong className="text-slate-900 dark:text-white">{daftarSoal.length}</strong> soal •
              Soal tampil per peserta:{" "}
              <strong className="text-slate-900 dark:text-white">
                {infoUjian.jumlah_soal_tampil >= 200
                  ? `Semua (${daftarSoal.filter((s) => s.status === "aktif").length} aktif)`
                  : Math.min(
                    infoUjian.jumlah_soal_tampil,
                    daftarSoal.filter((s) => s.status === "aktif").length ||
                    infoUjian.jumlah_soal_tampil
                  )}
              </strong>
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setModalImporTerbuka(true)}
              className="tombol-sekunder !min-h-[46px] !text-sm flex-shrink-0 flex items-center gap-2 border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/60"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <span>Impor Excel / CSV</span>
            </button>
          </div>
        </div>
      )}

      {/* Floating Toast Notifikasi */}
      <ToastNotifikasi
        pesanSukses={pesanSukses}
        pesanError={pesanError}
        onTutup={() => {
          setPesanSukses(null);
          setPesanError(null);
        }}
      />

      {/* Modal / Bottom-Sheet Editor Soal (Ramah Mobile & Tengah Area Konten Desktop) */}
      <AnimatePresence>
        {editorTerbuka && (
          <div className="fixed inset-0 lg:pl-64 z-50 flex items-end sm:items-center justify-center sm:p-6">
            {/* Backdrop Gelap & Blur */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => {
                setEditorTerbuka(false);
                setSoalDiedit(null);
              }}
              aria-hidden="true"
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            />

            {/* Kontainer Sheet (Mobile 94dvh) / Modal Lebar (Desktop max-w-4xl) */}
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={soalDiedit ? "Edit Soal" : "Tambah Soal Baru"}
              initial={{ opacity: 0, y: 40, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 40, scale: 0.98 }}
              transition={{ type: "spring", stiffness: 360, damping: 32 }}
              className="relative z-10 flex h-[94dvh] sm:h-auto sm:max-h-[90dvh] w-full sm:max-w-4xl flex-col overflow-hidden rounded-t-[1.75rem] sm:rounded-3xl bg-white dark:bg-[#0b1120] border-t sm:border border-slate-200 dark:border-slate-800 shadow-2xl"
            >
              {/* Handle Indicator Khusus Mobile */}
              <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
                <span className="h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
              </div>

              {/* Sticky Header Modal */}
              <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3 sm:py-4 shrink-0 bg-white/95 dark:bg-[#0b1120]/95 backdrop-blur-md">
                <div className="min-w-0">
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                    {soalDiedit ? "Edit Soal" : "Tambah Soal Baru"}
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {infoUjian?.judul || "Bank Soal Ujian"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditorTerbuka(false);
                    setSoalDiedit(null);
                  }}
                  aria-label="Tutup Editor"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3 text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer shrink-0"
                >
                  <X className="h-4 w-4" />
                  <span className="hidden sm:inline">Tutup</span>
                </button>
              </div>

              {/* Body Scrollable Mandiri */}
              <div className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6 py-4 sm:py-5 pb-10 space-y-5">
                {/* Metadata Kategori & Status Soal */}
                <div className="grid gap-3.5 sm:gap-4 sm:grid-cols-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-3.5 sm:p-4">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">
                      Kategori Soal (Opsional)
                    </label>
                    <input
                      type="text"
                      list="daftar-kategori-soal"
                      value={kategoriInput}
                      onChange={(e) => setKategoriInput(e.target.value)}
                      placeholder="Contoh: Nahwu, Fiqih, Kosakata..."
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                    <datalist id="daftar-kategori-soal">
                      {daftarKategori.map((kat) => (
                        <option key={kat} value={kat} />
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">
                      Status Soal
                    </label>
                    <select
                      value={statusInput}
                      onChange={(e) => setStatusInput(e.target.value as StatusSoal)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    >
                      <option value="aktif">Aktif (Masuk ke ujian)</option>
                      <option value="draf">Draf (Disimpan sementara)</option>
                      <option value="arsip">Arsip (Disembunyikan)</option>
                    </select>
                  </div>
                </div>

                <EditorSoal
                  key={soalDiedit ? soalDiedit.id : `baru-${ujianId}`}
                  dataSoalAwal={soalDiedit ? soalKeDataSoal(soalDiedit) : undefined}
                  kunciDraft={`arkana_draft_soal_${ujianId}_${soalDiedit?.id || "baru"}`}
                  onSimpan={tanganiSimpanDariEditor}
                  onDuplikat={tanganiDuplikatDariEditor}
                />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Bar Pencarian & Filter (Compact di Mobile & Desktop) */}
      <div className="glass-card shadow-kartu-bawah rounded-2xl p-3 sm:p-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 sm:flex-1 max-w-md">
            <div className="relative flex-1 min-w-0">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={kataKunci}
                onChange={(e) => setKataKunci(e.target.value)}
                placeholder="Cari pertanyaan atau kategori..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 py-2 pl-9 pr-3 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <button
              type="button"
              onClick={() => muatData(false)}
              disabled={sedangMuat}
              aria-label="Muat Ulang Soal"
              title="Muat Ulang"
              className="sm:hidden inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${sedangMuat ? "animate-spin" : ""}`} />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <select
              value={filterKategori}
              onChange={(e) => setFilterKategori(e.target.value)}
              className="w-full sm:w-auto rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 sm:px-3 py-2 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="semua">Semua Kategori</option>
              <option value="__tanpa_kategori__">Tanpa Kategori</option>
              {daftarKategori.map((kat) => (
                <option key={kat} value={kat}>
                  {kat}
                </option>
              ))}
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full sm:w-auto rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 sm:px-3 py-2 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="semua">Semua Status</option>
              <option value="aktif">Aktif</option>
              <option value="draf">Draf</option>
              <option value="arsip">Arsip</option>
            </select>

            <button
              type="button"
              onClick={() => muatData(false)}
              disabled={sedangMuat}
              className="hidden sm:inline-flex tombol-sekunder !min-h-[38px] !px-3 !text-xs sm:!text-sm"
            >
              <RefreshCw className={`h-4 w-4 ${sedangMuat ? "animate-spin" : ""}`} />
              <span>Muat Ulang</span>
            </button>
          </div>
        </div>
      </div>

      {/* Daftar Soal */}
      {sedangMuat ? (
        <div className="glass-card rounded-2xl p-10 text-center text-sm font-medium text-slate-500 dark:text-slate-400">
          Memuat daftar soal...
        </div>
      ) : soalTersaring.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center space-y-3">
          <BookOpen className="mx-auto h-10 w-10 text-slate-400" />
          <p className="text-base font-bold text-slate-900 dark:text-white">
            {daftarSoal.length === 0
              ? "Belum ada soal di dalam ujian ini"
              : "Tidak ada soal yang sesuai dengan pencarian atau filter"}
          </p>
          {daftarSoal.length === 0 && (
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={bukaTambahSoal}
                className="tombol-utama !min-h-[44px] !text-sm shadow-md shadow-blue-500/20"
              >
                <Plus className="h-4 w-4" />
                <span>Tulis Soal</span>
              </button>
              <button
                type="button"
                onClick={() => setModalImporTerbuka(true)}
                className="tombol-sekunder !min-h-[44px] !text-sm flex items-center gap-2 border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/60"
              >
                <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>Impor Excel / CSV</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {soalTersaring.map((soal, index) => {
            const infoStatus = LABEL_STATUS_SOAL[soal.status] || LABEL_STATUS_SOAL.aktif;
            return (
              <div
                key={soal.id}
                id={`kartu-soal-${soal.id}`}
                className={`glass-card shadow-kartu-bawah rounded-2xl p-4 sm:p-5 transition-all hover:border-blue-400/60 scroll-mt-24 ${idSoalDisorot === soal.id
                    ? "ring-2 ring-emerald-500/80 border-emerald-400/80 bg-emerald-50/40 dark:bg-emerald-950/25"
                    : ""
                  }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex h-6 min-w-[28px] items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/60 px-2 text-xs font-black text-blue-600 dark:text-blue-400 border border-blue-200/60 dark:border-blue-800/60">
                        #{index + 1}
                      </span>

                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-bold text-white shadow-sm">
                        <span>Kunci: {formatLabelKunci(soal.kunci_jawaban)}</span>
                        {adalahMultiJawaban(soal.kunci_jawaban) && (
                          <span className="rounded bg-white/20 px-1 text-[10px]">
                            Multi
                          </span>
                        )}
                      </span>

                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${infoStatus.kelas}`}
                      >
                        {infoStatus.teks}
                      </span>

                      {soal.kategori && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 dark:bg-blue-950/60 px-2.5 py-0.5 text-xs font-semibold text-blue-600 dark:text-blue-400 border border-blue-200/60 dark:border-blue-800/60">
                          <Tag className="h-3 w-3" />
                          {soal.kategori}
                        </span>
                      )}
                    </div>

                    <p
                      dir={soal.pertanyaan_dir === "rtl" ? "rtl" : "ltr"}
                      className={`text-sm sm:text-base text-slate-900 dark:text-slate-100 leading-relaxed ${soal.pertanyaan_dir === "rtl" ? "font-[Amiri] text-lg" : ""
                        }`}
                    >
                      {ringkasHtml(soal.pertanyaan_html)}
                    </p>

                    {/* Jejak Pembuat / Pengimpor & Pengedit Soal */}
                    {(soal.nama_pembuat ||
                      (soal.nama_pengedit &&
                        soal.diubah_oleh !== soal.dibuat_oleh)) && (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {soal.nama_pembuat && (
                            <span
                              className="inline-flex items-center gap-1 min-w-0 max-w-full"
                              title={`Dibuat / diimpor oleh ${soal.nama_pembuat}`}
                            >
                              <User className="h-3 w-3 shrink-0 text-slate-400 dark:text-slate-500" />
                              <span className="truncate max-w-[155px] sm:max-w-[220px] font-medium">
                                {soal.nama_pembuat}
                              </span>
                            </span>
                          )}
                          {soal.nama_pengedit &&
                            soal.diubah_oleh !== soal.dibuat_oleh && (
                              <span
                                className="inline-flex items-center gap-1 min-w-0 max-w-full"
                                title={`Terakhir diedit oleh ${soal.nama_pengedit}`}
                              >
                                <Pencil className="h-3 w-3 shrink-0 text-slate-400 dark:text-slate-500" />
                                <span className="truncate max-w-[155px] sm:max-w-[220px] font-medium">
                                  {soal.nama_pengedit}
                                </span>
                              </span>
                            )}
                        </div>
                      )}
                  </div>

                  {/* Tombol Aksi Soal */}
                  <div className="flex flex-wrap items-center gap-2 sm:flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => bukaEditSoal(soal)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-200 transition-colors hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400"
                    >
                      <Edit3 className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => tanganiDuplikatSoalLangsung(soal)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-200 transition-colors hover:border-emerald-400 hover:text-emerald-600 dark:hover:text-emerald-400"
                    >
                      <Copy className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>Duplikasi</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSoalAkanDihapus(soal)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3 py-1.5 text-xs font-bold text-rose-600 dark:text-rose-400 transition-colors hover:bg-rose-100 dark:hover:bg-rose-900/60"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Hapus</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          <div className="pt-2">
            <button
              type="button"
              onClick={bukaTambahSoal}
              className="tombol-utama w-full sm:w-auto !min-h-[46px] !text-sm shadow-md shadow-blue-500/20"
            >
              <Plus className="h-4 w-4" />
              <span>Tulis Soal</span>
            </button>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Soal */}
      {soalAkanDihapus && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Hapus Soal?
                </h3>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Soal ini akan dihapus dari bank soal ujian.
                </p>
                <p className="mt-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5 text-xs text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                  {ringkasHtml(soalAkanDihapus.pertanyaan_html, 120)}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSoalAkanDihapus(null)}
                disabled={sedangHapus}
                className="tombol-sekunder !min-h-[42px] !text-sm"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={tanganiHapusSoal}
                disabled={sedangHapus}
                className="inline-flex min-h-[42px] items-center justify-center rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-60 shadow-md shadow-rose-500/20"
              >
                {sedangHapus ? "Menghapus..." : "Ya, Hapus Soal"}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Floating Action Button Tambah Soal (Kanan Bawah — Siap Klik Kapan Saja) */}
      {!editorTerbuka && !modalImporTerbuka && !soalAkanDihapus && (
        <button
          type="button"
          onClick={bukaTambahSoal}
          aria-label="Tulis Soal Baru"
          className="pointer-events-auto fixed right-4 bottom-20 lg:right-8 lg:bottom-8 z-40 inline-flex h-12 items-center gap-2 rounded-full bg-gradient-to-tr from-blue-700 via-blue-600 to-indigo-600 px-4 text-xs sm:text-sm font-bold text-white shadow-[0_14px_34px_-6px_rgba(37,99,235,0.6)] ring-2 ring-white/85 dark:ring-slate-900/90 transition-transform hover:scale-105 active:scale-95 cursor-pointer"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
          <span>Tulis Soal</span>
        </button>
      )}

      {/* Modal Impor Excel / CSV */}
      <ModalImporSoal
        ujianId={ujianId}
        namaUjian={infoUjian?.judul || "Ujian"}
        terbuka={modalImporTerbuka}
        onTutup={() => setModalImporTerbuka(false)}
        onSelesai={() => {
          muatData();
          setPesanSukses("Impor soal massal berhasil disimpan.");
        }}
      />
    </div>
  );
}
