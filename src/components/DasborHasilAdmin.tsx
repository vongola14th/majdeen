"use client";

import { useState, useEffect, useCallback } from "react";
import * as XLSX from "xlsx";
import ToastNotifikasi from "@/components/ToastNotifikasi";
import {
  Search,
  Filter,
  Download,
  ShieldAlert,
  Ban,
  CheckCircle2,
  Clock,
  RotateCcw,
  AlertTriangle,
  FileSpreadsheet,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  SlidersHorizontal,
  Award,
  Sparkles,
  Info,
  Calendar,
  Layers,
  BarChart3,
  Radio,
  ClipboardList,
} from "lucide-react";
import { dapatkanInfoGrade, hitungGrade, type GradeArab } from "@/lib/grade";

export interface ItemPercobaanAdmin {
  id: string;
  ujian_id: string;
  peserta_id: string;
  status:
    | "berlangsung"
    | "selesai"
    | "auto_submit_waktu"
    | "auto_submit_pelanggaran"
    | "dianulir";
  waktu_mulai: string;
  batas_waktu: string | null;
  waktu_selesai: string | null;
  durasi_detik: number | null;
  jumlah_benar: number;
  total_soal: number;
  nilai: number;
  lulus: boolean;
  grade?: GradeArab | null;
  jumlah_pelanggaran: number;
  alasan_anulir: string | null;
  dianulir_oleh: string | null;
  dianulir_pada: string | null;
  created_at: string;
  peserta: {
    id: string;
    nama_lengkap: string;
    email: string;
    nomor_whatsapp: string | null;
  } | null;
  ujian: {
    id: string;
    judul: string;
    nilai_kelulusan: number;
    durasi_menit: number;
  } | null;
  admin_anulir?: {
    id: string;
    nama_lengkap: string;
    email: string;
  } | null;
  sertifikat?: Array<{
    id: string;
    kode_verifikasi: string;
    status: "valid" | "dibatalkan";
  }> | {
    id: string;
    kode_verifikasi: string;
    status: "valid" | "dibatalkan";
  } | null;
}

export interface ItemUjianFilter {
  id: string;
  judul: string;
  nilai_kelulusan: number;
  durasi_menit: number;
}

export interface LogPelanggaranItem {
  id: string;
  jenis: string;
  keterangan: string | null;
  terjadi_pada: string;
}

function formatDurasi(detik: number | null): string {
  if (!detik || detik <= 0) return "00:00";
  const mnt = Math.floor(detik / 60);
  const dtk = detik % 60;
  return `${String(mnt).padStart(2, "0")}:${String(dtk).padStart(2, "0")}`;
}

function formatTanggalWIB(isoString: string | null): string {
  if (!isoString) return "—";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function terjemahkanJenisPelanggaran(jenis: string): string {
  const map: Record<string, string> = {
    tab_switch: "Pindah Tab / Aplikasi Lain",
    window_blur: "Layar Kehilangan Fokus",
    fullscreen_exit: "Keluar dari Mode Layar Penuh",
    inspect_or_devtools: "Membuka Alat Pengembang (DevTools)",
    right_click: "Klik Kanan / Menu Konteks",
    copy_paste: "Penyalinan Teks Soal",
    auto_submit: "Diskualifikasi Otomatis Terlampaui",
  };
  return map[jenis] || jenis.replace(/_/g, " ");
}

export default function DasborHasilAdmin() {
  // State Filter & Pencarian
  const [daftarUjian, setDaftarUjian] = useState<ItemUjianFilter[]>([]);
  const [filterUjian, setFilterUjian] = useState("semua");
  const [filterStatus, setFilterStatus] = useState("semua");
  const [tanggalMulai, setTanggalMulai] = useState("");
  const [tanggalSelesai, setTanggalSelesai] = useState("");
  const [kataKunci, setKataKunci] = useState("");
  const [filterMobileTerbuka, setFilterMobileTerbuka] = useState(false);
  const [tabAktif, setTabAktif] = useState<"hasil" | "analisis">("hasil");
  const [halaman, setHalaman] = useState(1);
  const [limit, setLimit] = useState<number>(10);

  const jumlahFilterLanjutan =
    (filterUjian !== "semua" ? 1 : 0) +
    (filterStatus !== "semua" ? 1 : 0) +
    (tanggalMulai ? 1 : 0) +
    (tanggalSelesai ? 1 : 0);
  const adaFilterAktif = jumlahFilterLanjutan > 0 || Boolean(kataKunci);

  // State Data
  const [daftarPercobaan, setDaftarPercobaan] = useState<ItemPercobaanAdmin[]>([]);
  const [totalHalaman, setTotalHalaman] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [sedangMuat, setSedangMuat] = useState(true);
  const [sedangEkspor, setSedangEkspor] = useState(false);
  const [pesanError, setPesanError] = useState<string | null>(null);
  const [pesanSukses, setPesanSukses] = useState<string | null>(null);

  // Statistik Ringkasan
  const [statistik, setStatistik] = useState({
    total_percobaan: 0,
    total_lulus: 0,
    rata_rata_nilai: 0,
    total_pelanggaran: 0,
    total_dianulir: 0,
    total_berlangsung: 0,
  });

  // Analisis Butir Soal
  const [analisisSoal, setAnalisisSoal] = useState<
    Array<{
      soal_id: string;
      ringkasan: string;
      total_dijawab: number;
      total_benar: number;
      persen_benar: number;
    }>
  >([]);

  // Monitoring Live Auto-Refresh (setiap 10 detik)
  const [modeLive, setModeLive] = useState(false);

  // Modal Reset Percobaan Peserta
  const [percobaanTargetReset, setPercobaanTargetReset] =
    useState<ItemPercobaanAdmin | null>(null);
  const [sedangReset, setSedangReset] = useState(false);

  // Modal Anulir Nilai
  const [modalAnulirBuka, setModalAnulirBuka] = useState(false);
  const [percobaanTargetAnulir, setPercobaanTargetAnulir] =
    useState<ItemPercobaanAdmin | null>(null);
  const [alasanAnulirInput, setAlasanAnulirInput] = useState("");
  const [sedangMemprosesAnulir, setSedangMemprosesAnulir] = useState(false);

  // Modal Log Pelanggaran
  const [modalLogBuka, setModalLogBuka] = useState(false);
  const [logPercobaanTerpilih, setLogPercobaanTerpilih] = useState<{
    peserta_nama: string;
    ujian_judul: string;
    total: number;
    daftar: LogPelanggaranItem[];
  } | null>(null);
  const [sedangMuatLog, setSedangMuatLog] = useState(false);

  // Fetch data
  const muatData = useCallback(async () => {
    setSedangMuat(true);
    setPesanError(null);
    try {
      const params = new URLSearchParams({
        halaman: halaman.toString(),
        limit: limit.toString(),
        ...(filterUjian !== "semua" ? { ujian_id: filterUjian } : {}),
        ...(filterStatus !== "semua" ? { status: filterStatus } : {}),
        ...(tanggalMulai ? { tanggal_mulai: tanggalMulai } : {}),
        ...(tanggalSelesai ? { tanggal_selesai: tanggalSelesai } : {}),
        ...(kataKunci.trim() ? { cari: kataKunci.trim() } : {}),
      });

      const res = await fetch(`/api/admin/hasil?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();

      if (!res.ok) {
        throw new Error(json.error || "Gagal memuat data hasil ujian.");
      }

      setDaftarPercobaan(json.percobaan || []);
      setTotalHalaman(json.pagination?.total_halaman || 1);
      setTotalRecords(json.pagination?.total || 0);
      if (json.statistik) setStatistik(json.statistik);
      if (Array.isArray(json.analisis_soal)) setAnalisisSoal(json.analisis_soal);
      if (json.daftar_ujian) setDaftarUjian(json.daftar_ujian);
    } catch (err: unknown) {
      setPesanError(
        err instanceof Error ? err.message : "Terjadi kesalahan saat memuat data."
      );
    } finally {
      setSedangMuat(false);
    }
  }, [halaman, limit, filterUjian, filterStatus, tanggalMulai, tanggalSelesai, kataKunci]);

  useEffect(() => {
    muatData();
  }, [muatData]);

  useEffect(() => {
    if (!modeLive) return;
    const timer = setInterval(() => {
      void muatData();
    }, 10000);
    return () => clearInterval(timer);
  }, [modeLive, muatData]);

  const handleResetFilter = () => {
    setFilterUjian("semua");
    setFilterStatus("semua");
    setTanggalMulai("");
    setTanggalSelesai("");
    setKataKunci("");
    setHalaman(1);
  };

  const handleEksporExcel = async () => {
    setSedangEkspor(true);
    setPesanError(null);
    try {
      const params = new URLSearchParams({
        halaman: "1",
        limit: "100",
        ...(filterUjian !== "semua" ? { ujian_id: filterUjian } : {}),
        ...(filterStatus !== "semua" ? { status: filterStatus } : {}),
        ...(tanggalMulai ? { tanggal_mulai: tanggalMulai } : {}),
        ...(tanggalSelesai ? { tanggal_selesai: tanggalSelesai } : {}),
        ...(kataKunci.trim() ? { cari: kataKunci.trim() } : {}),
      });

      const res = await fetch(`/api/admin/hasil?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal mengambil data untuk ekspor Excel.");
      }

      const barisData: ItemPercobaanAdmin[] = json.percobaan || [];
      const rows = barisData.map((item, idx) => {
        const kkm = item.ujian?.nilai_kelulusan ?? 70;
        const infoGrade = dapatkanInfoGrade(
          item.grade || hitungGrade(item.nilai, kkm)
        );
        return {
          No: idx + 1,
          "Nama Peserta": item.peserta?.nama_lengkap || "Anonim",
          Email: item.peserta?.email || "-",
          WhatsApp: item.peserta?.nomor_whatsapp || "-",
          Ujian: item.ujian?.judul || "-",
          Status: item.status.replace(/_/g, " ").toUpperCase(),
          Benar: `${item.jumlah_benar}/${item.total_soal}`,
          Nilai: item.nilai,
          Grade: item.status === "dianulir" ? "Dianulir" : infoGrade.label || (item.lulus ? "Lulus" : "Tidak Lulus"),
          Pelanggaran: item.jumlah_pelanggaran,
          Durasi: formatDurasi(item.durasi_detik),
          "Waktu Selesai": formatTanggalWIB(item.waktu_selesai || item.created_at),
        };
      });

      const worksheet = XLSX.utils.json_to_sheet(rows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Rekap Nilai");
      XLSX.writeFile(
        workbook,
        `rekap-nilai-arkana-${new Date().toISOString().slice(0, 10)}.xlsx`
      );
      setPesanSukses("Rekap nilai Excel (.xlsx) berhasil diunduh.");
      setTimeout(() => setPesanSukses(null), 4000);
    } catch (err: unknown) {
      setPesanError(
        err instanceof Error ? err.message : "Gagal mengekspor Excel."
      );
    } finally {
      setSedangEkspor(false);
    }
  };

  const handleResetPercobaan = async () => {
    if (!percobaanTargetReset) return;
    setSedangReset(true);
    setPesanError(null);
    try {
      const res = await fetch(
        `/api/admin/hasil?id=${encodeURIComponent(percobaanTargetReset.id)}`,
        { method: "DELETE" }
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal mereset percobaan peserta.");
      }
      setPesanSukses(
        `Percobaan milik ${percobaanTargetReset.peserta?.nama_lengkap || "peserta"} berhasil direset.`
      );
      setPercobaanTargetReset(null);
      setTimeout(() => setPesanSukses(null), 5000);
      muatData();
    } catch (err: unknown) {
      setPesanError(
        err instanceof Error ? err.message : "Gagal mereset percobaan."
      );
    } finally {
      setSedangReset(false);
    }
  };

  const handleEksporCsv = async () => {
    setSedangEkspor(true);
    setPesanError(null);
    try {
      const params = new URLSearchParams({
        ...(filterUjian !== "semua" ? { ujian_id: filterUjian } : {}),
        ...(filterStatus !== "semua" ? { status: filterStatus } : {}),
        ...(tanggalMulai ? { tanggal_mulai: tanggalMulai } : {}),
        ...(tanggalSelesai ? { tanggal_selesai: tanggalSelesai } : {}),
        ...(kataKunci.trim() ? { cari: kataKunci.trim() } : {}),
      });

      const res = await fetch(`/api/admin/hasil/ekspor?${params.toString()}`);
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        throw new Error(json?.error || "Gagal mengekspor data ke CSV.");
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const tgl = new Date().toISOString().slice(0, 10);
      a.download = `hasil-ujian-arkanacbt-${tgl}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);

      setPesanSukses("Berkas CSV berhasil diunduh.");
      setTimeout(() => setPesanSukses(null), 4000);
    } catch (err: unknown) {
      setPesanError(
        err instanceof Error ? err.message : "Gagal mengekspor berkas CSV."
      );
    } finally {
      setSedangEkspor(false);
    }
  };

  const handleBukaModalAnulir = (item: ItemPercobaanAdmin) => {
    setPercobaanTargetAnulir(item);
    setAlasanAnulirInput("");
    setModalAnulirBuka(true);
  };

  const handleEksekusiAnulir = async () => {
    if (!percobaanTargetAnulir) return;
    if (!alasanAnulirInput.trim() || alasanAnulirInput.trim().length < 3) {
      alert("Harap masukkan alasan anulir dengan jelas (minimal 3 karakter).");
      return;
    }

    setSedangMemprosesAnulir(true);
    setPesanError(null);
    try {
      const res = await fetch("/api/admin/hasil/anulir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          percobaan_id: percobaanTargetAnulir.id,
          alasan_anulir: alasanAnulirInput.trim(),
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal menganulir nilai ujian.");
      }

      setPesanSukses(
        `Nilai peserta ${
          percobaanTargetAnulir.peserta?.nama_lengkap || "Peserta"
        } berhasil dianulir.`
      );
      setModalAnulirBuka(false);
      setPercobaanTargetAnulir(null);
      setTimeout(() => setPesanSukses(null), 5000);
      muatData();
    } catch (err: unknown) {
      setPesanError(
        err instanceof Error ? err.message : "Terjadi kesalahan saat anulir nilai."
      );
    } finally {
      setSedangMemprosesAnulir(false);
    }
  };

  const handleBukaModalLog = async (item: ItemPercobaanAdmin) => {
    setSedangMuatLog(true);
    setModalLogBuka(true);
    setLogPercobaanTerpilih(null);
    try {
      const res = await fetch(
        `/api/admin/hasil/pelanggaran?percobaan_id=${item.id}`
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal memuat log pelanggaran.");
      }

      setLogPercobaanTerpilih({
        peserta_nama: json.peserta_nama,
        ujian_judul: json.ujian_judul,
        total: json.total_pelanggaran,
        daftar: json.log || [],
      });
    } catch (err: unknown) {
      alert(
        err instanceof Error
          ? err.message
          : "Gagal mengambil detail log pelanggaran."
      );
      setModalLogBuka(false);
    } finally {
      setSedangMuatLog(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Floating Toast Notifikasi */}
      <ToastNotifikasi
        pesanSukses={pesanSukses}
        pesanError={pesanError}
        onTutup={() => {
          setPesanSukses(null);
          setPesanError(null);
        }}
      />

      {/* Header & Statistik Utama */}
      <div className="glass-card rounded-3xl p-6 sm:p-7 shadow-xs">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 dark:bg-blue-950/60 px-3 py-1 text-xs font-bold text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800/60">
                <Sparkles className="h-3.5 w-3.5 text-[#2563eb] dark:text-blue-400" />
                Monitoring & Evaluasi
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
              Dasbor Hasil & Percobaan Ujian
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-2xl">
              Pantau rekapitulasi nilai peserta, grade predikat kelulusan, audit
              log pelanggaran anti-curang, anulir nilai resmi, dan ekspor CSV.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 w-full lg:w-auto">
            <button
              type="button"
              onClick={() => setModeLive((prev) => !prev)}
              className={`col-span-2 sm:col-span-1 w-full sm:w-auto inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                modeLive
                  ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 shadow-xs"
                  : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
              }`}
              title="Aktifkan auto-refresh setiap 10 detik untuk memantau peserta yang sedang ujian"
            >
              <Radio
                className={`h-4 w-4 ${
                  modeLive ? "text-emerald-600 animate-pulse" : "text-slate-400"
                }`}
              />
              <span>
                {modeLive ? "Live Aktif" : "Pantau Live"} ({statistik.total_berlangsung || 0})
              </span>
            </button>

            <button
              type="button"
              onClick={handleEksporExcel}
              disabled={sedangEkspor || totalRecords === 0}
              className="w-full sm:w-auto inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 sm:px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-xs transition-all hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              <FileSpreadsheet className="h-4 w-4 shrink-0" />
              <span className="truncate">Ekspor Excel (.xlsx)</span>
            </button>

            <button
              onClick={handleEksporCsv}
              disabled={sedangEkspor || totalRecords === 0}
              className="w-full sm:w-auto inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#2563eb] px-3 sm:px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-xs transition-all hover:bg-[#1d4ed8] hover:shadow-md disabled:cursor-not-allowed disabled:bg-slate-300 cursor-pointer"
            >
              {sedangEkspor ? (
                <>
                  <RotateCcw className="h-4 w-4 shrink-0 animate-spin" />
                  <span>Mengekspor...</span>
                </>
              ) : (
                <>
                  <Download className="h-4 w-4 shrink-0" />
                  <span>CSV ({totalRecords})</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Kartu Ringkasan Metrik Modern (Mobile: 3 + 2 Kompak, Desktop: 5 Kolom) */}
        <div className="mt-4 sm:mt-6 grid grid-cols-6 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">
          <div className="col-span-2 sm:col-span-1 rounded-xl sm:rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50 p-2.5 sm:p-4 transition-all hover:bg-slate-50 dark:hover:bg-slate-800">
            <span className="block truncate text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <span className="sm:hidden">Percobaan</span>
              <span className="hidden sm:inline">Total Percobaan</span>
            </span>
            <p className="mt-0.5 sm:mt-1.5 text-lg sm:text-2xl font-black tabular-nums text-slate-900 dark:text-white">
              {statistik.total_percobaan}
            </p>
          </div>

          <div className="col-span-2 sm:col-span-1 rounded-xl sm:rounded-2xl border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/40 dark:bg-emerald-950/40 p-2.5 sm:p-4 transition-all hover:bg-emerald-50/70 dark:hover:bg-emerald-950/60">
            <span className="block truncate text-[10px] sm:text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-400">
              <span className="sm:hidden">Lulus</span>
              <span className="hidden sm:inline">Peserta Lulus</span>
            </span>
            <p className="mt-0.5 sm:mt-1.5 text-lg sm:text-2xl font-black tabular-nums text-emerald-700 dark:text-emerald-400">
              {statistik.total_lulus}
            </p>
          </div>

          <div className="col-span-2 sm:col-span-1 rounded-xl sm:rounded-2xl border border-blue-200/80 dark:border-blue-800/60 bg-blue-50/40 dark:bg-blue-950/40 p-2.5 sm:p-4 transition-all hover:bg-blue-50/70 dark:hover:bg-blue-950/60">
            <span className="block truncate text-[10px] sm:text-xs font-bold uppercase tracking-wider text-blue-800 dark:text-blue-400">
              <span className="sm:hidden">Rata-rata</span>
              <span className="hidden sm:inline">Rata-rata Nilai</span>
            </span>
            <p className="mt-0.5 sm:mt-1.5 text-lg sm:text-2xl font-black tabular-nums text-[#2563eb] dark:text-blue-400">
              {statistik.rata_rata_nilai}
            </p>
          </div>

          <div className="col-span-3 sm:col-span-1 flex items-center justify-between gap-2 sm:block rounded-xl sm:rounded-2xl border border-orange-200/80 dark:border-orange-800/60 bg-orange-50/40 dark:bg-orange-950/40 px-3 py-2.5 sm:p-4 transition-all hover:bg-orange-50/70 dark:hover:bg-orange-950/60">
            <span className="truncate text-[10px] sm:text-xs font-bold uppercase tracking-wider text-orange-800 dark:text-orange-400">
              Pelanggaran
            </span>
            <p className="sm:mt-1.5 text-lg sm:text-2xl font-black tabular-nums text-[#ea580c] dark:text-orange-400">
              {statistik.total_pelanggaran}
            </p>
          </div>

          <div className="col-span-3 sm:col-span-1 flex items-center justify-between gap-2 sm:block rounded-xl sm:rounded-2xl border border-rose-200/80 dark:border-rose-800/60 bg-rose-50/40 dark:bg-rose-950/40 px-3 py-2.5 sm:p-4 transition-all hover:bg-rose-50/70 dark:hover:bg-rose-950/60">
            <span className="truncate text-[10px] sm:text-xs font-bold uppercase tracking-wider text-rose-800 dark:text-rose-400">
              <span className="sm:hidden">Dianulir</span>
              <span className="hidden sm:inline">Dianulir / Batal</span>
            </span>
            <p className="sm:mt-1.5 text-lg sm:text-2xl font-black tabular-nums text-rose-700 dark:text-rose-400">
              {statistik.total_dianulir}
            </p>
          </div>
        </div>
      </div>

      {/* ==================================================================== *
       *  SEGMENTED TAB SLIDER: HASIL PESERTA vs ANALISIS BUTIR SOAL           *
       * ==================================================================== */}
      <div className="space-y-3">
        <div className="w-full">
          <div className="relative grid grid-cols-2 w-full sm:w-fit p-1.5 rounded-2xl bg-slate-200/80 dark:bg-slate-800/80 border border-slate-300/70 dark:border-slate-700/80 backdrop-blur-md">
            {/* Indikator Geser Animasi */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute top-1.5 bottom-1.5 left-1.5 w-[calc(50%-0.375rem)] rounded-xl bg-white dark:bg-blue-600 shadow-sm transition-transform duration-300 ease-out ${
                tabAktif === "analisis" ? "translate-x-full" : "translate-x-0"
              }`}
            />

            <button
              type="button"
              onClick={() => setTabAktif("hasil")}
              className={`relative z-10 min-h-[42px] px-3 sm:px-5 py-2 text-xs sm:text-sm font-bold rounded-xl transition-colors duration-200 flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer ${
                tabAktif === "hasil"
                  ? "text-blue-600 dark:text-white"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <ClipboardList className="h-4 w-4 shrink-0" />
              <span className="truncate">Hasil Peserta</span>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-black tabular-nums transition-colors duration-200 ${
                  tabAktif === "hasil"
                    ? "bg-blue-50 text-blue-600 dark:bg-blue-700 dark:text-white"
                    : "bg-slate-300/80 dark:bg-slate-700 text-slate-700 dark:text-slate-300"
                }`}
              >
                {totalRecords}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTabAktif("analisis")}
              className={`relative z-10 min-h-[42px] px-3 sm:px-5 py-2 text-xs sm:text-sm font-bold rounded-xl transition-colors duration-200 flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer ${
                tabAktif === "analisis"
                  ? "text-blue-600 dark:text-white"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <BarChart3 className="h-4 w-4 shrink-0" />
              <span className="truncate">Analisis Soal</span>
              {filterUjian !== "semua" && analisisSoal.length > 0 && (
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-black tabular-nums transition-colors duration-200 ${
                    tabAktif === "analisis"
                      ? "bg-blue-50 text-blue-600 dark:bg-blue-700 dark:text-white"
                      : "bg-slate-300/80 dark:bg-slate-700 text-slate-700 dark:text-slate-300"
                  }`}
                >
                  {analisisSoal.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Chip/Pill Cepat Pilihan Ujian (Scroll Horizontal, Sinkron di Kedua Tab) */}
        {daftarUjian.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {tabAktif === "hasil" && (
              <button
                type="button"
                onClick={() => {
                  setFilterUjian("semua");
                  setHalaman(1);
                }}
                className={`shrink-0 inline-flex items-center rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  filterUjian === "semua"
                    ? "border-[#2563eb] bg-[#2563eb] text-white shadow-xs"
                    : "border-slate-200 dark:border-slate-700 bg-white/85 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:border-blue-300 dark:hover:border-blue-700"
                }`}
              >
                Semua Ujian
              </button>
            )}
            {daftarUjian.map((u) => {
              const aktif = filterUjian === u.id;
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => {
                    setFilterUjian(u.id);
                    setHalaman(1);
                  }}
                  className={`shrink-0 inline-flex items-center rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer max-w-[220px] truncate ${
                    aktif
                      ? "border-[#2563eb] bg-[#2563eb] text-white shadow-xs"
                      : "border-slate-200 dark:border-slate-700 bg-white/85 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:border-blue-300 dark:hover:border-blue-700"
                  }`}
                >
                  <span className="truncate">{u.judul}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {tabAktif === "hasil" && (
      <>
      {/* Filter & Bar Pencarian — Ringkas di Mobile, 4 Kolom Penuh di Desktop */}
      <div className="glass-card rounded-2xl p-3.5 sm:p-5 shadow-xs space-y-3">
        {/* Header Desktop */}
        <div className="hidden lg:flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Filter className="h-4 w-4 text-[#2563eb]" />
            <span>Filter & Pencarian Hasil</span>
          </div>
          {adaFilterAktif && (
            <button
              type="button"
              onClick={handleResetFilter}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#ea580c] hover:underline cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Semua Filter
            </button>
          )}
        </div>

        <div className="grid gap-2.5 lg:gap-3 lg:grid-cols-4">
          {/* Baris Pencarian + Tombol Toggle Filter Mobile */}
          <div>
            <label className="hidden lg:block mb-1.5 text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              Kata Kunci
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Cari nama, email, ujian..."
                  value={kataKunci}
                  onChange={(e) => {
                    setKataKunci(e.target.value);
                    setHalaman(1);
                  }}
                  className="w-full min-h-[42px] lg:min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/60 py-2 pl-9 pr-8 text-sm text-slate-900 dark:text-white transition-colors focus:border-[#2563eb] focus:bg-white dark:focus:bg-slate-800 focus:outline-none"
                />
                {kataKunci && (
                  <button
                    type="button"
                    onClick={() => {
                      setKataKunci("");
                      setHalaman(1);
                    }}
                    aria-label="Hapus kata kunci"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-700 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Tombol Toggle Filter Lanjutan (khusus < lg) */}
              <button
                type="button"
                onClick={() => setFilterMobileTerbuka((v) => !v)}
                aria-expanded={filterMobileTerbuka}
                className={`lg:hidden inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors cursor-pointer ${
                  filterMobileTerbuka || jumlahFilterLanjutan > 0
                    ? "border-[#2563eb] bg-blue-50/90 dark:bg-blue-950/50 text-[#2563eb] dark:text-blue-300"
                    : "border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200"
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Filter</span>
                {jumlahFilterLanjutan > 0 && (
                  <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#2563eb] px-1 text-[10px] font-bold text-white">
                    {jumlahFilterLanjutan}
                  </span>
                )}
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    filterMobileTerbuka ? "rotate-180" : ""
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Filter Lanjutan: Collapsible di Mobile (< lg), Sebaris di Desktop (lg:contents) */}
          <div
            className={`${
              filterMobileTerbuka ? "grid" : "hidden"
            } grid-cols-2 gap-2.5 pt-2.5 border-t border-slate-200/70 dark:border-slate-800 lg:contents`}
          >
            {/* Filter Ujian */}
            <div className="min-w-0">
              <label className="mb-1 lg:mb-1.5 block text-[11px] lg:text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                Ujian
              </label>
              <select
                value={filterUjian}
                onChange={(e) => {
                  setFilterUjian(e.target.value);
                  setHalaman(1);
                }}
                className="w-full min-h-[40px] lg:min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/60 px-2.5 lg:px-3.5 py-2 text-xs lg:text-sm font-semibold text-slate-900 dark:text-white transition-colors focus:border-[#2563eb] focus:bg-white dark:focus:bg-slate-800 focus:outline-none"
              >
                <option value="semua">Semua Ujian</option>
                {daftarUjian.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.judul}
                  </option>
                ))}
              </select>
            </div>

            {/* Filter Status Percobaan */}
            <div className="min-w-0">
              <label className="mb-1 lg:mb-1.5 block text-[11px] lg:text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                Status
              </label>
              <select
                value={filterStatus}
                onChange={(e) => {
                  setFilterStatus(e.target.value);
                  setHalaman(1);
                }}
                className="w-full min-h-[40px] lg:min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/60 px-2.5 lg:px-3.5 py-2 text-xs lg:text-sm font-semibold text-slate-900 dark:text-white transition-colors focus:border-[#2563eb] focus:bg-white dark:focus:bg-slate-800 focus:outline-none"
              >
                <option value="semua">Semua Status</option>
                <option value="selesai">Selesai Normal</option>
                <option value="auto_submit_pelanggaran">
                  Auto-Submit Curang
                </option>
                <option value="dianulir">Dianulir Admin</option>
                <option value="auto_submit_waktu">Waktu Habis</option>
                <option value="berlangsung">Sedang Berlangsung</option>
              </select>
            </div>

            {/* Filter Tanggal */}
            <div className="col-span-2 lg:col-span-1 grid grid-cols-2 gap-2">
              <div className="min-w-0">
                <label className="mb-1 lg:mb-1.5 block text-[11px] lg:text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                  Dari
                </label>
                <input
                  type="date"
                  value={tanggalMulai}
                  onChange={(e) => {
                    setTanggalMulai(e.target.value);
                    setHalaman(1);
                  }}
                  className="w-full min-h-[40px] lg:min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/60 px-2.5 py-2 text-xs font-medium text-slate-900 dark:text-white focus:border-[#2563eb] focus:outline-none"
                />
              </div>
              <div className="min-w-0">
                <label className="mb-1 lg:mb-1.5 block text-[11px] lg:text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                  Sampai
                </label>
                <input
                  type="date"
                  value={tanggalSelesai}
                  onChange={(e) => {
                    setTanggalSelesai(e.target.value);
                    setHalaman(1);
                  }}
                  className="w-full min-h-[40px] lg:min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/60 px-2.5 py-2 text-xs font-medium text-slate-900 dark:text-white focus:border-[#2563eb] focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Ringkasan & Tombol Reset khusus Mobile saat ada filter aktif */}
        {adaFilterAktif && (
          <div className="flex lg:hidden items-center justify-between gap-2 pt-1 text-xs">
            <span className="text-slate-500 dark:text-slate-400">
              {jumlahFilterLanjutan > 0
                ? `${jumlahFilterLanjutan} filter lanjutan aktif`
                : "Pencarian aktif"}
            </span>
            <button
              type="button"
              onClick={handleResetFilter}
              className="inline-flex items-center gap-1 font-bold text-[#ea580c] hover:underline cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Reset Filter
            </button>
          </div>
        )}
      </div>

      {/* Tabel Hasil Percobaan (Satu Card Utuh: Stacked List di Mobile, Tabel di Desktop) */}
      <div className="glass-card shadow-kartu-bawah rounded-2xl overflow-hidden">
        {/* Header Bar Khusus Mobile (< md) */}
        <div className="md:hidden flex items-center justify-between px-4 py-2.5 bg-slate-50/90 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Hasil Peserta
          </span>
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
            {totalRecords} data
          </span>
        </div>

        {/* TAMPILAN STACKED LIST COMPACT KHUSUS MOBILE (< md) */}
        <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-700/90">
          {sedangMuat ? (
            <div className="py-12 text-center text-slate-500 dark:text-slate-400">
              <RotateCcw className="mx-auto h-6 w-6 animate-spin text-[#2563eb]" />
              <p className="mt-2 text-xs font-semibold">
                Memuat rekapitulasi hasil ujian...
              </p>
            </div>
          ) : daftarPercobaan.length === 0 ? (
            <div className="py-12 px-4 text-center text-slate-500 dark:text-slate-400">
              <FileSpreadsheet className="mx-auto h-9 w-9 text-slate-300 dark:text-slate-600" />
              <p className="mt-2 text-sm font-bold text-slate-800 dark:text-slate-200">
                Belum ada data percobaan yang cocok
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Coba ubah kata kunci pencarian atau reset filter di atas.
              </p>
            </div>
          ) : (
            daftarPercobaan.map((item) => {
              const peserta = item.peserta;
              const ujian = item.ujian;
              const kkm = ujian?.nilai_kelulusan ?? 70;
              const adalahDianulir = item.status === "dianulir";
              const adalahBerlangsung = item.status === "berlangsung";
              const adalahBatalCurang = item.status === "auto_submit_pelanggaran";
              const calculatedGrade = item.grade || hitungGrade(item.nilai, kkm);
              const infoGrade = dapatkanInfoGrade(calculatedGrade);

              const warnaNilai = adalahDianulir
                ? "text-red-600 dark:text-red-400 line-through decoration-2"
                : adalahBerlangsung
                ? "text-blue-600 dark:text-blue-400"
                : item.lulus
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-rose-600 dark:text-rose-400";

              return (
                <div
                  key={item.id}
                  className={`px-4 py-3 space-y-2 transition-colors ${
                    adalahDianulir
                      ? "bg-red-50/35 dark:bg-red-950/20"
                      : "even:bg-slate-50/50 dark:even:bg-slate-800/30"
                  }`}
                >
                  {/* Baris 1: Nama & Email (Kiri) + Nilai & Benar (Kanan) */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] font-bold text-slate-900 dark:text-white truncate leading-snug">
                        {peserta?.nama_lengkap || "Peserta Anonim"}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {peserta?.email || "—"}
                      </p>
                    </div>

                    <div className="shrink-0 text-right">
                      <div
                        className={`text-base font-black tabular-nums leading-none ${warnaNilai}`}
                      >
                        {item.nilai}
                      </div>
                      <div className="text-[10px] font-medium text-slate-400 dark:text-slate-500 tabular-nums mt-0.5">
                        {item.jumlah_benar}/{item.total_soal} benar
                      </div>
                    </div>
                  </div>

                  {/* Baris 2: Metadata Ringkas Sebaris (Ujian • Predikat • Durasi • Log) */}
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px]">
                    <span className="font-semibold text-slate-700 dark:text-slate-200 truncate max-w-[165px]">
                      {ujian?.judul || "Ujian"}
                    </span>

                    <span className="text-slate-300 dark:text-slate-600">•</span>

                    {adalahDianulir ? (
                      <span className="inline-flex items-center gap-0.5 rounded-md border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/50 px-1.5 py-0.5 text-[10.5px] font-bold text-red-700 dark:text-red-300">
                        <Ban className="h-2.5 w-2.5" /> Dianulir
                      </span>
                    ) : adalahBerlangsung ? (
                      <span className="inline-flex items-center rounded-md border border-blue-200 dark:border-blue-900/60 bg-blue-50 dark:bg-blue-950/50 px-1.5 py-0.5 text-[10.5px] font-bold text-blue-700 dark:text-blue-300">
                        Berlangsung
                      </span>
                    ) : item.lulus && infoGrade.grade ? (
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10.5px] font-bold ${
                          infoGrade.grade === "mumtaz"
                            ? "border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300"
                            : infoGrade.grade === "jayyid_jiddan"
                            ? "border-blue-200 dark:border-blue-900/60 bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300"
                            : "border-sky-200 dark:border-sky-900/60 bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-300"
                        }`}
                      >
                        <span className="font-serif">{infoGrade.arab}</span>
                        <span>{infoGrade.label}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-md border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/50 px-1.5 py-0.5 text-[10.5px] font-bold text-rose-700 dark:text-rose-300">
                        Tidak Lulus
                      </span>
                    )}

                    <span className="text-slate-300 dark:text-slate-600">•</span>

                    <span className="inline-flex items-center gap-0.5 font-mono text-slate-500 dark:text-slate-400">
                      <Clock className="h-3 w-3" />
                      {formatDurasi(item.durasi_detik)}
                    </span>

                    {item.jumlah_pelanggaran > 0 && (
                      <>
                        <span className="text-slate-300 dark:text-slate-600">•</span>
                        <button
                          type="button"
                          onClick={() => handleBukaModalLog(item)}
                          className="inline-flex items-center gap-0.5 rounded-md border border-orange-200 dark:border-orange-900/60 bg-orange-50 dark:bg-orange-950/50 px-1.5 py-0.5 text-[10.5px] font-bold text-orange-800 dark:text-orange-300 cursor-pointer"
                        >
                          <ShieldAlert className="h-2.5 w-2.5 text-[#ea580c]" />
                          <span>{item.jumlah_pelanggaran} Log</span>
                        </button>
                      </>
                    )}
                  </div>

                  {/* Baris 3: Waktu Selesai + Tombol Aksi Ringkas */}
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <span className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
                      {formatTanggalWIB(item.waktu_selesai || item.created_at)}
                      {adalahBatalCurang && (
                        <span className="ml-1 font-bold text-red-500 dark:text-red-400">
                          • Curang
                        </span>
                      )}
                      {item.status === "auto_submit_waktu" && (
                        <span className="ml-1">• Waktu Habis</span>
                      )}
                    </span>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {adalahDianulir ? (
                        <span className="text-[10.5px] font-semibold text-slate-400">
                          Dianulir
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleBukaModalAnulir(item)}
                          className="inline-flex h-7 items-center gap-1 rounded-lg border border-red-200 dark:border-red-900/60 bg-white dark:bg-slate-800 px-2 text-[11px] font-bold text-red-600 dark:text-red-400 cursor-pointer"
                        >
                          <Ban className="h-3 w-3" />
                          <span>Anulir</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setPercobaanTargetReset(item)}
                        className="inline-flex h-7 items-center gap-1 rounded-lg border border-blue-200 dark:border-blue-800/60 bg-blue-50/80 dark:bg-blue-950/40 px-2 text-[11px] font-bold text-blue-700 dark:text-blue-300 cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Reset</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* TAMPILAN TABEL DESKTOP (>= md) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/75 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              <tr>
                <th className="px-5 py-4">Peserta</th>
                <th className="px-5 py-4">Ujian</th>
                <th className="px-5 py-4 text-center">Nilai & Grade</th>
                <th className="px-5 py-4 text-center">Durasi</th>
                <th className="px-5 py-4 text-center">Audit Anti-Curang</th>
                <th className="px-5 py-4">Waktu Selesai</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
              {sedangMuat ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-slate-500 dark:text-slate-400">
                    <RotateCcw className="mx-auto h-7 w-7 animate-spin text-[#2563eb]" />
                    <p className="mt-2 text-sm font-semibold">Memuat rekapitulasi hasil ujian...</p>
                  </td>
                </tr>
              ) : daftarPercobaan.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-slate-500 dark:text-slate-400">
                    <FileSpreadsheet className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
                    <p className="mt-2 text-base font-bold text-slate-800 dark:text-slate-200">
                      Belum ada data percobaan yang cocok
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto mt-1">
                      Coba sesuaikan kata kunci pencarian atau bersihkan filter di atas.
                    </p>
                  </td>
                </tr>
              ) : (
                daftarPercobaan.map((item) => {
                  const peserta = item.peserta;
                  const ujian = item.ujian;
                  const adalahDianulir = item.status === "dianulir";
                  const adalahBatalCurang = item.status === "auto_submit_pelanggaran";

                  // Hitung Grade Arab jika belum ada di database
                  const kkm = ujian?.nilai_kelulusan ?? 70;
                  const calculatedGrade = item.grade || hitungGrade(item.nilai, kkm);
                  const infoGrade = dapatkanInfoGrade(calculatedGrade);

                  return (
                    <tr
                      key={item.id}
                      className={`transition-colors hover:bg-slate-50/60 dark:hover:bg-slate-800/50 ${
                        adalahDianulir ? "bg-red-50/20 dark:bg-red-950/20" : ""
                      }`}
                    >
                      {/* Peserta */}
                      <td className="px-5 py-4">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {peserta?.nama_lengkap || "Peserta Anonim"}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{peserta?.email || "—"}</div>
                        {peserta?.nomor_whatsapp && (
                          <div className="text-[11px] text-slate-400 dark:text-slate-500 font-mono mt-0.5">
                            WA: {peserta.nomor_whatsapp}
                          </div>
                        )}
                      </td>

                      {/* Ujian */}
                      <td className="px-5 py-4">
                        <div
                          className="max-w-[200px] truncate font-semibold text-slate-900 dark:text-white"
                          title={ujian?.judul}
                        >
                          {ujian?.judul || "Ujian"}
                        </div>
                        <div className="text-xs text-slate-500">
                          KKM: <strong>{kkm}</strong>
                        </div>
                      </td>

                      {/* Nilai & Badge Grade Arab */}
                      <td className="px-5 py-4 text-center">
                        <div className="text-lg font-black text-slate-900 dark:text-white tabular-nums">
                          {item.nilai}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {item.jumlah_benar}/{item.total_soal} benar
                        </div>

                        {/* Grade Arab Badge */}
                        <div className="mt-1 flex flex-col items-center gap-1">
                          {adalahDianulir ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-bold text-red-700">
                              <span className="font-serif">ملغى</span>
                              <span>Dianulir</span>
                            </span>
                          ) : item.lulus && infoGrade.grade ? (
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                                infoGrade.grade === "mumtaz"
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                  : infoGrade.grade === "jayyid_jiddan"
                                  ? "border-blue-200 bg-blue-50 text-blue-800"
                                  : "border-sky-200 bg-sky-50 text-sky-800"
                              }`}
                            >
                              <span className="text-xs font-serif leading-none">
                                {infoGrade.arab}
                              </span>
                              <span>{infoGrade.label}</span>
                            </span>
                          ) : (
                            <span className="inline-block rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-bold text-red-700">
                              Tidak Lulus
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Durasi */}
                      <td className="px-5 py-4 text-center text-xs font-semibold text-slate-600 font-mono">
                        {formatDurasi(item.durasi_detik)}
                      </td>

                      {/* Audit Anti-Curang */}
                      <td className="px-5 py-4 text-center">
                        {item.jumlah_pelanggaran > 0 ? (
                          <button
                            onClick={() => handleBukaModalLog(item)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-bold text-orange-800 hover:bg-orange-100 transition-colors"
                            title="Klik untuk membuka riwayat pelanggaran"
                          >
                            <ShieldAlert className="h-3.5 w-3.5 text-[#ea580c]" />
                            <span>{item.jumlah_pelanggaran} Log</span>
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                            <span>Bersih</span>
                          </span>
                        )}
                      </td>

                      {/* Waktu Selesai */}
                      <td className="px-5 py-4 text-xs text-slate-600">
                        {formatTanggalWIB(item.waktu_selesai || item.created_at)}
                      </td>

                      {/* Status */}
                      <td className="px-5 py-4">
                        {adalahDianulir ? (
                          <div>
                            <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-bold text-red-800">
                              <Ban className="h-3 w-3" /> Dianulir
                            </span>
                            {item.alasan_anulir && (
                              <p
                                className="mt-1 text-[11px] italic text-red-600 max-w-[140px] truncate"
                                title={item.alasan_anulir}
                              >
                                &quot;{item.alasan_anulir}&quot;
                              </p>
                            )}
                          </div>
                        ) : adalahBatalCurang ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-bold text-red-700">
                            <AlertTriangle className="h-3 w-3" /> Auto-Submit Curang
                          </span>
                        ) : item.status === "auto_submit_waktu" ? (
                          <span className="inline-block rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                            Waktu Habis
                          </span>
                        ) : item.status === "berlangsung" ? (
                          <span className="inline-block rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-[#1d4ed8]">
                            Berlangsung
                          </span>
                        ) : (
                          <span className="inline-block rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                            Selesai
                          </span>
                        )}
                      </td>

                      {/* Aksi */}
                      <td className="px-5 py-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          {item.jumlah_pelanggaran > 0 && (
                            <button
                              onClick={() => handleBukaModalLog(item)}
                              className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                              title="Inspeksi Log Pelanggaran"
                            >
                              <ShieldAlert className="h-4 w-4 text-[#ea580c]" />
                            </button>
                          )}

                          {adalahDianulir ? (
                            <span
                              className="text-xs font-semibold text-slate-400 cursor-default"
                              title={`Dianulir: ${item.alasan_anulir || "-"}`}
                            >
                              Telah Dianulir
                            </span>
                          ) : (
                            <button
                              onClick={() => handleBukaModalAnulir(item)}
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-red-200 dark:border-red-900/60 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-red-600 dark:text-red-400 transition-all hover:bg-red-50 dark:hover:bg-red-950/40 hover:border-red-300 cursor-pointer"
                              title="Anulir nilai pengerjaan ini"
                            >
                              <Ban className="h-3.5 w-3.5" />
                              <span>Anulir</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setPercobaanTargetReset(item)}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-blue-200 dark:border-blue-800/60 bg-blue-50/70 dark:bg-blue-950/40 px-2.5 py-1.5 text-xs font-bold text-blue-700 dark:text-blue-300 transition-all hover:bg-blue-100 dark:hover:bg-blue-900/60 cursor-pointer"
                            title="Reset percobaan agar peserta dapat mengulang ujian"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>Reset</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar + Pemilih Jumlah Baris (10 / 25 / 50) */}
        {totalRecords > 0 && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-t border-slate-200 dark:border-slate-700 px-4 sm:px-5 py-3.5 bg-slate-50/70 dark:bg-slate-800/60">
            <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2.5">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Hal <b>{halaman}</b> / <b>{totalHalaman}</b> ({totalRecords} data)
              </span>
              <div className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <span>Tampil</span>
                <select
                  aria-label="Jumlah baris per halaman"
                  value={limit}
                  onChange={(e) => {
                    setLimit(Number(e.target.value));
                    setHalaman(1);
                  }}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-bold text-slate-700 dark:text-slate-200 focus:border-[#2563eb] focus:outline-none cursor-pointer"
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </select>
                <span>/ hal</span>
              </div>
            </div>

            {totalHalaman > 1 && (
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setHalaman((p) => Math.max(1, p - 1))}
                  disabled={halaman <= 1 || sedangMuat}
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Sebelumnya
                </button>
                <button
                  type="button"
                  onClick={() => setHalaman((p) => Math.min(totalHalaman, p + 1))}
                  disabled={halaman >= totalHalaman || sedangMuat}
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  Selanjutnya
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
      </>
      )}

      {/* ==================================================================== *
       *  MODAL KONFIRMASI ANULIR NILAI                                        *
       * ==================================================================== */}
      {modalAnulirBuka && percobaanTargetAnulir && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 p-6 sm:p-7 shadow-2xl border border-slate-200/80 dark:border-slate-800">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5 text-red-600 dark:text-red-400">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-red-100 dark:bg-red-950/60">
                  <Ban className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Konfirmasi Anulir Nilai
                </h3>
              </div>
              <button
                onClick={() => setModalAnulirBuka(false)}
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-sm text-slate-600 dark:text-slate-300">
              <div className="rounded-2xl border border-orange-200 dark:border-orange-800/60 bg-orange-50/50 dark:bg-orange-950/40 p-4 text-xs text-orange-900 dark:text-orange-300">
                <p className="font-bold">Konsekuensi Tindakan Anulir:</p>
                <p className="mt-1 leading-relaxed">
                  Status kelulusan peserta akan dicabut, dan sertifikat yang telah
                  terbit otomatis dialihkan ke status <b>Dibatalkan</b> pada halaman
                  verifikasi publik.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-4 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Nama Peserta:</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {percobaanTargetAnulir.peserta?.nama_lengkap || "Peserta"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Ujian:</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {percobaanTargetAnulir.ujian?.judul || "Ujian"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Skor Terakhir:</span>
                  <span className="font-black text-slate-900 dark:text-white">
                    {percobaanTargetAnulir.nilai} ({percobaanTargetAnulir.lulus ? "LULUS" : "TIDAK LULUS"})
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Alasan Anulir Resmi <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={3}
                  value={alasanAnulirInput}
                  onChange={(e) => setAlasanAnulirInput(e.target.value)}
                  placeholder="Tuliskan catatan verifikasi kecurangan atau alasan pembatalan nilai..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white p-3 text-sm text-slate-900 focus:border-[#ea580c] focus:outline-none"
                  autoFocus
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setModalAnulirBuka(false)}
                disabled={sedangMemprosesAnulir}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-5 py-2.5 text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleEksekusiAnulir}
                disabled={sedangMemprosesAnulir || !alasanAnulirInput.trim()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white transition-all hover:bg-red-700 disabled:opacity-50"
              >
                {sedangMemprosesAnulir ? (
                  <>
                    <RotateCcw className="h-4 w-4 animate-spin" />
                    <span>Memproses...</span>
                  </>
                ) : (
                  <>
                    <Ban className="h-4 w-4" />
                    <span>Ya, Anulir Nilai</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== *
       *  MODAL INSPEKSI AUDIT LOG PELANGGARAN                                 *
       * ==================================================================== */}
      {modalLogBuka && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl rounded-3xl bg-white dark:bg-slate-900 p-6 sm:p-7 shadow-2xl max-h-[90vh] flex flex-col border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5 text-[#ea580c]">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-orange-100 dark:bg-orange-950/60">
                  <ShieldAlert className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    Audit Log Pelanggaran Anti-Curang
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Riwayat insiden layar penuh, perpindahan tab, dan blur jendela
                  </p>
                </div>
              </div>
              <button
                onClick={() => setModalLogBuka(false)}
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 overflow-y-auto flex-1 space-y-4 pr-1">
              {sedangMuatLog ? (
                <div className="py-16 text-center text-slate-500 dark:text-slate-400">
                  <RotateCcw className="mx-auto h-7 w-7 animate-spin text-[#2563eb]" />
                  <p className="mt-2 text-sm font-semibold">Mengambil rekaman audit log...</p>
                </div>
              ) : logPercobaanTerpilih ? (
                <>
                  <div className="rounded-2xl border border-orange-200 dark:border-orange-800/60 bg-orange-50/50 dark:bg-orange-950/40 p-4">
                    <p className="font-bold text-sm text-slate-900 dark:text-white">
                      {logPercobaanTerpilih.peserta_nama}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      Ujian: {logPercobaanTerpilih.ujian_judul} — Total {logPercobaanTerpilih.total} Rekaman Pelanggaran
                    </p>
                  </div>

                  {logPercobaanTerpilih.daftar.length === 0 ? (
                    <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                      Tidak ada detail rincian pelanggaran tersimpan.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {logPercobaanTerpilih.daftar.map((item, index) => (
                        <div
                          key={item.id || index}
                          className="flex items-start gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/60 p-3.5 shadow-xs"
                        >
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-orange-100 dark:bg-orange-950/60 text-xs font-bold text-[#ea580c] dark:text-orange-400">
                            {index + 1}
                          </span>
                          <div className="flex-1 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-1">
                              <span className="font-bold text-slate-900 dark:text-white">
                                {terjemahkanJenisPelanggaran(item.jenis)}
                              </span>
                              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                                {formatTanggalWIB(item.terjadi_pada)}
                              </span>
                            </div>
                            {item.keterangan && (
                              <p className="mt-1 text-slate-600 dark:text-slate-300 leading-relaxed">
                                {item.keterangan}
                              </p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              ) : null}
            </div>

            <div className="mt-4 flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setModalLogBuka(false)}
                className="rounded-xl bg-[#2563eb] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#1d4ed8]"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== *
       *  PANEL ANALISIS BUTIR SOAL (TAB ANALISIS SOAL)                        *
       * ==================================================================== */}
      {tabAktif === "analisis" && (
      <div className="glass-card shadow-kartu-bawah rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/60">
              <BarChart3 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Analisis Butir Soal (Soal Tersulit)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Diurutkan dari persentase benar paling rendah untuk mendeteksi materi sulit atau kunci keliru.
              </p>
            </div>
          </div>

          <select
            aria-label="Pilih Ujian untuk Analisis Butir Soal"
            value={filterUjian}
            onChange={(e) => {
              setFilterUjian(e.target.value);
              setHalaman(1);
            }}
            className="min-h-[42px] w-full sm:w-64 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 focus:border-[#2563eb] focus:outline-none"
          >
            <option value="semua">— Pilih Paket Ujian —</option>
            {daftarUjian.map((u) => (
              <option key={u.id} value={u.id}>
                {u.judul}
              </option>
            ))}
          </select>
        </div>

        {filterUjian === "semua" ? (
          <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 p-6 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Pilih paket <strong>Ujian</strong> pada tombol chip di atas atau dropdown di kanan atas panel ini untuk melihat persentase benar tiap butir soal.
          </div>
        ) : analisisSoal.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 p-6 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Belum ada data jawaban selesai untuk ujian ini.
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {analisisSoal.map((item, idx) => {
              const warnaBar =
                item.persen_benar < 40
                  ? "bg-rose-500"
                  : item.persen_benar < 70
                  ? "bg-orange-500"
                  : "bg-emerald-500";
              const warnaBadge =
                item.persen_benar < 40
                  ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/60"
                  : item.persen_benar < 70
                  ? "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800/60"
                  : "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60";

              return (
                <div
                  key={item.soal_id}
                  className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/70 p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                      Peringkat Sulit #{idx + 1}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold tabular-nums ${warnaBadge}`}
                    >
                      {item.persen_benar}% benar ({item.total_benar}/{item.total_dijawab})
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 line-clamp-2">
                    {item.ringkasan}
                  </p>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all ${warnaBar}`}
                      style={{ width: `${item.persen_benar}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      )}

      {/* ==================================================================== *
       *  MODAL KONFIRMASI RESET PERCOBAAN PESERTA                           *
       * ==================================================================== */}
      {percobaanTargetReset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800/60">
                <RotateCcw className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Reset Percobaan Peserta?
                </h3>
                <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                  Riwayat percobaan milik{" "}
                  <strong className="text-slate-900 dark:text-white">
                    {percobaanTargetReset.peserta?.nama_lengkap || "peserta ini"}
                  </strong>{" "}
                  pada ujian{" "}
                  <strong className="text-slate-900 dark:text-white">
                    {percobaanTargetReset.ujian?.judul}
                  </strong>{" "}
                  akan dihapus agar peserta bisa mengerjakan ulang dari awal.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPercobaanTargetReset(null)}
                disabled={sedangReset}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleResetPercobaan}
                disabled={sedangReset}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-sm disabled:opacity-60 cursor-pointer"
              >
                {sedangReset ? (
                  <>
                    <RotateCcw className="h-4 w-4 animate-spin" />
                    <span>Mereset...</span>
                  </>
                ) : (
                  <span>Ya, Reset Percobaan</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
