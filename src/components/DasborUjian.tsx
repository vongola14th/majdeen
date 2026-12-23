"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ToastNotifikasi from "@/components/ToastNotifikasi";
import {
  Plus,
  BookOpen,
  Settings,
  Settings2,
  Trash2,
  Clock,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Award,
  Search,
  X,
  FileText,
  ShieldAlert,
  RefreshCw,
  Repeat,
  Zap,
  Infinity as InfinityIcon,
  Layers,
  HelpCircle,
  Lock,
  Globe,
  ArrowRight,
  ArrowLeft,
  Share2,
  User,
  Pencil,
} from "lucide-react";
import ModalShareUjian from "@/components/ModalShareUjian";
import type {
  ModeJadwal,
  StatusUjian,
  TampilkanPembahasan,
  Ujian,
} from "@/types/database";

interface FormUjianState {
  id?: string;
  judul: string;
  deskripsi: string;
  petunjuk: string;
  jumlah_soal_tampil: number;
  timer_aktif: boolean;
  durasi_menit: number;
  nilai_kelulusan: number;
  acak_soal: boolean;
  acak_pilihan: boolean;
  batas_pelanggaran: number;
  maks_percobaan: string;
  mode_jadwal: ModeJadwal;
  jadwal_mulai: string;
  jadwal_selesai: string;
  tampilkan_pembahasan: TampilkanPembahasan;
  aktif_sertifikat: boolean;
  aktif_pesan_peserta: boolean;
  prompt_pesan_peserta: string;
  kelas_id: string;
  materi_gerbang_id: string;
  materi_wajib: boolean;
  materi_gerbang: boolean;
  jeda_ulang_menit: number;
  status: StatusUjian;
}

const FORM_AWAL: FormUjianState = {
  judul: "",
  deskripsi: "",
  petunjuk: "",
  jumlah_soal_tampil: 20,
  timer_aktif: true,
  durasi_menit: 60,
  nilai_kelulusan: 70,
  acak_soal: true,
  acak_pilihan: true,
  batas_pelanggaran: 3,
  maks_percobaan: "1",
  mode_jadwal: "dadakan",
  jadwal_mulai: "",
  jadwal_selesai: "",
  tampilkan_pembahasan: "setelah_ditutup",
  aktif_sertifikat: false,
  aktif_pesan_peserta: false,
  prompt_pesan_peserta: "",
  kelas_id: "",
  materi_gerbang_id: "",
  materi_wajib: false,
  materi_gerbang: false,
  jeda_ulang_menit: 30,
  status: "draf",
};

const LABEL_STATUS: Record<
  StatusUjian,
  { teks: string; kelas: string; titik: string }
> = {
  draf: {
    teks: "Draf",
    kelas:
      "bg-orange-50 text-orange-700 border border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800/60",
    titik: "bg-orange-500",
  },
  terbit: {
    teks: "Terbit",
    kelas:
      "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60",
    titik: "bg-emerald-500",
  },
  ditutup: {
    teks: "Ditutup",
    kelas:
      "bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/60",
    titik: "bg-rose-500",
  },
  arsip: {
    teks: "Arsip",
    kelas:
      "bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
    titik: "bg-slate-500",
  },
};

const LABEL_JADWAL: Record<ModeJadwal, { label: string; icon: typeof Zap }> = {
  dadakan: { label: "Dadakan", icon: Zap },
  terjadwal: { label: "Terjadwal", icon: Calendar },
  berulang: { label: "Berulang", icon: Repeat },
};

function keInputDateTimeLocal(isoString: string | null): string {
  if (!isoString) return "";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function formatTanggalIndo(isoString: string | null): string {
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

export default function DasborUjian() {
  const router = useRouter();
  const [daftarUjian, setDaftarUjian] = useState<Ujian[]>([]);
  const [sedangMuat, setSedangMuat] = useState(true);
  const [pesanError, setPesanError] = useState<string | null>(null);
  const [pesanSukses, setPesanSukses] = useState<string | null>(null);

  const [kataKunci, setKataKunci] = useState("");
  const [tooltipAktif, setTooltipAktif] = useState<string | null>(null);
  const [ujianDibagikan, setUjianDibagikan] = useState<{
    id: string;
    judul: string;
  } | null>(null);

  useEffect(() => {
    if (!tooltipAktif) return;
    const tutupTooltip = () => setTooltipAktif(null);
    document.addEventListener("click", tutupTooltip);
    return () => document.removeEventListener("click", tutupTooltip);
  }, [tooltipAktif]);
  const [filterStatus, setFilterStatus] = useState<string>("semua");

  const [bukaModal, setBukaModal] = useState(false);
  const [tabModal, setTabModal] = useState<"umum" | "aturan" | "jadwal">("umum");
  const [modeEdit, setModeEdit] = useState(false);
  const [tipePercobaan, setTipePercobaan] = useState<
    "sekali" | "berkali_kali" | "tak_terbatas"
  >("sekali");
  const [form, setForm] = useState<FormUjianState>(FORM_AWAL);
  const [sedangSimpan, setSedangSimpan] = useState(false);
  const [errorForm, setErrorForm] = useState<string | null>(null);

  const [ujianAkanDihapus, setUjianAkanDihapus] = useState<Ujian | null>(null);
  const [sedangHapus, setSedangHapus] = useState(false);
  const [sedangUbahStatusId, setSedangUbahStatusId] = useState<string | null>(null);
  const [daftarKelasOpsi, setDaftarKelasOpsi] = useState<
    Array<{ id: string; judul: string; mode_akses: string }>
  >([]);
  const [daftarMateriKelasOpsi, setDaftarMateriKelasOpsi] = useState<
    Array<{ id: string; judul: string; kelas_id: string }>
  >([]);
  const [tautanDiubah, setTautanDiubah] = useState(false);
  const [tautanMultiBacaSaja, setTautanMultiBacaSaja] = useState<
    Array<{
      materi_id: string;
      judul_materi?: string;
      wajib: boolean;
      gerbang: boolean;
      jeda_ulang_menit: number;
    }>
  >([]);

  useEffect(() => {
    fetch("/api/admin/kelas", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && Array.isArray(d.kelas)) setDaftarKelasOpsi(d.kelas);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!form.kelas_id) {
      setDaftarMateriKelasOpsi([]);
      return;
    }
    fetch(`/api/admin/materi?kelas_id=${encodeURIComponent(form.kelas_id)}`, {
      cache: "no-store",
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && Array.isArray(d.materi)) setDaftarMateriKelasOpsi(d.materi);
      })
      .catch(() => {});
  }, [form.kelas_id]);

  const muatDaftarUjian = useCallback(async () => {
    setSedangMuat(true);
    setPesanError(null);
    try {
      const res = await fetch("/api/admin/ujian", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal memuat daftar ujian.");
      }
      setDaftarUjian(json.ujian || []);
    } catch (err: unknown) {
      setPesanError(
        err instanceof Error ? err.message : "Gagal memuat daftar ujian."
      );
    } finally {
      setSedangMuat(false);
    }
  }, []);

  useEffect(() => {
    muatDaftarUjian();
  }, [muatDaftarUjian]);

  const bukaModalTambah = () => {
    setModeEdit(false);
    setTabModal("umum");
    setForm({ ...FORM_AWAL, maks_percobaan: "1" });
    setTipePercobaan("sekali");
    setTautanDiubah(false);
    setTautanMultiBacaSaja([]);
    setErrorForm(null);
    setBukaModal(true);
  };

  const bukaModalUbah = (ujian: Ujian) => {
    setModeEdit(true);
    setTabModal("umum");
    let tipe: "sekali" | "berkali_kali" | "tak_terbatas" = "tak_terbatas";
    if (ujian.maks_percobaan === 1) {
      tipe = "sekali";
    } else if (ujian.maks_percobaan !== null && ujian.maks_percobaan >= 2) {
      tipe = "berkali_kali";
    } else {
      tipe = "tak_terbatas";
    }
    setTipePercobaan(tipe);

    const daftarTautan = ujian.ujian_materi || [];
    const tautanTunggal = daftarTautan.length === 1 ? daftarTautan[0] : null;
    setTautanMultiBacaSaja(daftarTautan.length > 1 ? daftarTautan : []);
    setTautanDiubah(false);

    setForm({
      id: ujian.id,
      judul: ujian.judul,
      deskripsi: ujian.deskripsi || "",
      petunjuk: ujian.petunjuk || "",
      jumlah_soal_tampil: ujian.jumlah_soal_tampil,
      timer_aktif: ujian.timer_aktif,
      durasi_menit: ujian.durasi_menit,
      nilai_kelulusan: ujian.nilai_kelulusan,
      acak_soal: ujian.acak_soal,
      acak_pilihan: ujian.acak_pilihan,
      batas_pelanggaran: ujian.batas_pelanggaran,
      maks_percobaan:
        ujian.maks_percobaan !== null ? String(ujian.maks_percobaan) : "",
      mode_jadwal: ujian.mode_jadwal,
      jadwal_mulai: keInputDateTimeLocal(ujian.jadwal_mulai),
      jadwal_selesai: keInputDateTimeLocal(ujian.jadwal_selesai),
      tampilkan_pembahasan: ujian.tampilkan_pembahasan,
      aktif_sertifikat: Boolean(ujian.aktif_sertifikat),
      aktif_pesan_peserta: Boolean(ujian.aktif_pesan_peserta),
      prompt_pesan_peserta: ujian.prompt_pesan_peserta || "",
      kelas_id: ujian.kelas_id || "",
      materi_gerbang_id: tautanTunggal?.materi_id || "",
      materi_wajib: Boolean(tautanTunggal?.wajib),
      materi_gerbang: Boolean(tautanTunggal?.gerbang),
      jeda_ulang_menit: tautanTunggal?.jeda_ulang_menit ?? 30,
      status: ujian.status,
    });
    setErrorForm(null);
    setBukaModal(true);
  };

  const tanganiSimpanUjian = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modeEdit && tabModal !== "jadwal") {
      return;
    }
    setSedangSimpan(true);
    setErrorForm(null);

    try {
      if (!form.judul.trim()) {
        throw new Error("Judul ujian wajib diisi.");
      }

      let payloadMaksPercobaan: number | null = null;
      if (tipePercobaan === "sekali") {
        payloadMaksPercobaan = 1;
      } else if (tipePercobaan === "berkali_kali") {
        const parsed = Number(form.maks_percobaan);
        if (!parsed || parsed < 2) {
          throw new Error(
            "Untuk opsi berkali-kali, masukkan batas pengulangan minimal 2 kali."
          );
        }
        payloadMaksPercobaan = parsed;
      } else {
        payloadMaksPercobaan = null;
      }

      const payload = {
        ...(modeEdit && form.id ? { id: form.id } : {}),
        judul: form.judul.trim(),
        deskripsi: form.deskripsi.trim() || null,
        petunjuk: form.petunjuk.trim() || null,
        jumlah_soal_tampil: Number(form.jumlah_soal_tampil),
        timer_aktif: Boolean(form.timer_aktif),
        durasi_menit: Number(form.durasi_menit),
        nilai_kelulusan: Number(form.nilai_kelulusan),
        acak_soal: Boolean(form.acak_soal),
        acak_pilihan: Boolean(form.acak_pilihan),
        batas_pelanggaran: Number(form.batas_pelanggaran),
        maks_percobaan: payloadMaksPercobaan,
        mode_jadwal: form.mode_jadwal,
        jadwal_mulai: form.jadwal_mulai ? new Date(form.jadwal_mulai).toISOString() : null,
        jadwal_selesai: form.jadwal_selesai ? new Date(form.jadwal_selesai).toISOString() : null,
        tampilkan_pembahasan: form.tampilkan_pembahasan,
        aktif_sertifikat: Boolean(form.aktif_sertifikat),
        aktif_pesan_peserta: Boolean(form.aktif_pesan_peserta),
        prompt_pesan_peserta: form.prompt_pesan_peserta.trim() || null,
        kelas_id: form.kelas_id || null,
        ...(tautanDiubah && tautanMultiBacaSaja.length === 0
          ? {
              ujian_materi:
                form.kelas_id && form.materi_gerbang_id
                  ? [
                      {
                        materi_id: form.materi_gerbang_id,
                        wajib: Boolean(form.materi_gerbang || form.materi_wajib),
                        gerbang: Boolean(form.materi_gerbang),
                        jeda_ulang_menit: Number(form.jeda_ulang_menit) || 30,
                      },
                    ]
                  : [],
            }
          : {}),
        status: form.status,
      };

      const url = "/api/admin/ujian";
      const method = modeEdit ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const rawText = await res.text();
      const json = rawText ? JSON.parse(rawText) : {};
      if (!res.ok) {
        throw new Error(json.error || "Gagal menyimpan data ujian.");
      }

      // Jika membuat ujian baru, langsung arahkan ke Bank Soal ujian tersebut
      if (!modeEdit && json.ujian?.id) {
        setBukaModal(false);
        router.push(`/admin/ujian/${json.ujian.id}/soal`);
        return;
      }

      setPesanSukses("Pengaturan ujian berhasil diperbarui.");
      setBukaModal(false);
      muatDaftarUjian();
      setTimeout(() => setPesanSukses(null), 4000);
    } catch (err: unknown) {
      setErrorForm(
        err instanceof Error ? err.message : "Terjadi kesalahan saat menyimpan."
      );
    } finally {
      setSedangSimpan(false);
    }
  };

  const tanganiHapusUjian = async () => {
    if (!ujianAkanDihapus) return;
    setSedangHapus(true);
    setPesanError(null);

    try {
      const res = await fetch(`/api/admin/ujian?id=${ujianAkanDihapus.id}`, {
        method: "DELETE",
      });
      const rawText = await res.text();
      const json = rawText ? JSON.parse(rawText) : {};
      if (!res.ok) {
        throw new Error(json.error || "Gagal menghapus ujian.");
      }

      setPesanSukses(`Ujian "${ujianAkanDihapus.judul}" berhasil dihapus.`);
      setUjianAkanDihapus(null);
      muatDaftarUjian();
      setTimeout(() => setPesanSukses(null), 4000);
    } catch (err: unknown) {
      setPesanError(
        err instanceof Error ? err.message : "Gagal menghapus ujian."
      );
    } finally {
      setSedangHapus(false);
    }
  };

  const tanganiUbahStatusCepat = async (
    ujian: Ujian,
    statusBaru: StatusUjian
  ) => {
    if (statusBaru === "terbit" && (ujian.jumlah_soal ?? 0) < 1) {
      setPesanError(
        `Ujian "${ujian.judul}" belum bisa diterbitkan karena masih 0 soal. Tambahkan minimal 1 soal aktif di Bank Soal terlebih dahulu.`
      );
      return;
    }

    setSedangUbahStatusId(ujian.id);
    setPesanError(null);

    try {
      const res = await fetch("/api/admin/ujian", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: ujian.id,
          status: statusBaru,
        }),
      });

      const rawText = await res.text();
      const json = rawText ? JSON.parse(rawText) : {};
      if (!res.ok) {
        throw new Error(json.error || "Gagal mengubah status ujian.");
      }

      setPesanSukses(
        statusBaru === "ditutup"
          ? `Ujian "${ujian.judul}" berhasil ditutup.`
          : `Ujian "${ujian.judul}" berhasil diterbitkan.`
      );
      muatDaftarUjian();
      setTimeout(() => setPesanSukses(null), 4000);
    } catch (err: unknown) {
      setPesanError(
        err instanceof Error ? err.message : "Gagal mengubah status ujian."
      );
    } finally {
      setSedangUbahStatusId(null);
    }
  };

  const ujianTersaring = daftarUjian.filter((u) => {
    const cocokStatus =
      filterStatus === "semua" ? true : u.status === filterStatus;
    const cocokKataKunci = kataKunci.trim()
      ? u.judul.toLowerCase().includes(kataKunci.toLowerCase()) ||
        (u.deskripsi &&
          u.deskripsi.toLowerCase().includes(kataKunci.toLowerCase()))
      : true;
    return cocokStatus && cocokKataKunci;
  });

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

      {/* Bar Pencarian & Filter Elegan */}
      <div className="glass-card shadow-kartu-bawah rounded-2xl p-3.5 sm:p-5">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
            {/* Input Pencarian (+ Tombol Segarkan ringkas di Mobile) */}
            <div className="flex items-center gap-2 flex-1 max-w-md">
              <div className="relative flex-1 min-w-0">
                <Search className="pointer-events-none absolute left-3 sm:left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={kataKunci}
                  onChange={(e) => setKataKunci(e.target.value)}
                  placeholder="Cari judul atau materi ujian..."
                  className="w-full min-h-[40px] sm:min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/60 py-2 pl-9 sm:pl-10 pr-3 text-xs sm:text-sm text-slate-900 dark:text-white transition-colors focus:border-[#2563eb] focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2563eb]/10"
                />
              </div>

              <button
                type="button"
                onClick={muatDaftarUjian}
                disabled={sedangMuat}
                aria-label="Muat Ulang"
                title="Muat Ulang"
                className="sm:hidden inline-flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 transition-all hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-4 w-4 text-slate-500 dark:text-slate-400 ${
                    sedangMuat ? "animate-spin" : ""
                  }`}
                />
              </button>
            </div>

            {/* Dropdown Status & Tombol Aksi */}
            <div className="grid grid-cols-2 gap-2 sm:contents">
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full sm:w-auto min-h-[40px] sm:min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/60 px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 transition-colors focus:border-[#2563eb] focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2563eb]/10"
              >
                <option value="semua">Semua Status</option>
                <option value="draf">Draf</option>
                <option value="terbit">Terbit</option>
                <option value="ditutup">Ditutup</option>
                <option value="arsip">Arsip</option>
              </select>

              <button
                type="button"
                onClick={bukaModalTambah}
                className="sm:hidden inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#2563eb] px-3 py-2 text-xs font-bold text-white shadow-xs transition-all hover:bg-[#1d4ed8]"
              >
                <Plus className="h-4 w-4" />
                <span>Buat Ujian</span>
              </button>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-2.5">
            <button
              type="button"
              onClick={muatDaftarUjian}
              disabled={sedangMuat}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 transition-all hover:bg-slate-50 dark:hover:bg-slate-700 hover:border-slate-300 disabled:opacity-50"
              title="Muat Ulang"
            >
              <RefreshCw
                className={`h-4 w-4 text-slate-500 dark:text-slate-400 ${
                  sedangMuat ? "animate-spin" : ""
                }`}
              />
              <span>Segarkan</span>
            </button>

            <button
              type="button"
              onClick={bukaModalTambah}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#2563eb] px-5 py-2.5 text-sm font-bold text-white shadow-xs transition-all hover:bg-[#1d4ed8] hover:shadow-md"
            >
              <Plus className="h-4 w-4" />
              <span>Buat Ujian Baru</span>
            </button>
          </div>
        </div>
      </div>

      {/* Daftar Kartu Ujian Modern */}
      {sedangMuat ? (
        <div className="glass-card shadow-kartu-bawah rounded-2xl p-12 text-center text-sm font-semibold text-slate-500 dark:text-slate-400">
          <RefreshCw className="mx-auto h-6 w-6 animate-spin text-[#2563eb]" />
          <p className="mt-2">Memuat daftar ujian...</p>
        </div>
      ) : ujianTersaring.length === 0 ? (
        <div className="glass-card shadow-kartu-bawah rounded-2xl p-12 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500">
            <FileText className="h-6 w-6" />
          </div>
          <p className="text-base font-bold text-slate-900 dark:text-white">
            {daftarUjian.length === 0
              ? "Belum ada ujian yang dibuat"
              : "Tidak ada ujian yang cocok dengan filter"}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {daftarUjian.length === 0
              ? 'Klik tombol "Buat Ujian Baru" untuk mulai merancang ujian, kuis, dan bank soal.'
              : "Coba sesuaikan kata kunci pencarian atau bersihkan filter status."}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:gap-5">
          {ujianTersaring.map((ujian) => {
            const infoStatus = LABEL_STATUS[ujian.status] || LABEL_STATUS.draf;
            const JadwalIcon =
              LABEL_JADWAL[ujian.mode_jadwal]?.icon || Calendar;

            return (
              <div
                key={ujian.id}
                className="glass-card shadow-kartu-bawah hover-lift group rounded-2xl p-4 sm:p-5 transition-all duration-200 hover:border-blue-400/70 dark:hover:border-blue-500/50"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="space-y-2.5 flex-1 min-w-0">
                    {/* Header Judul & Badges */}
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                        {ujian.judul}
                      </h2>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${infoStatus.kelas}`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${infoStatus.titik}`}
                        />
                        {infoStatus.teks}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 dark:bg-blue-950/60 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/60">
                        <JadwalIcon className="h-3 w-3" />
                        {LABEL_JADWAL[ujian.mode_jadwal]?.label ||
                          ujian.mode_jadwal}
                      </span>
                    </div>

                    {/* Deskripsi */}
                    {ujian.deskripsi && (
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 line-clamp-1 leading-relaxed">
                        {ujian.deskripsi}
                      </p>
                    )}

                    {/* Metrik & Parameter Ujian Ringkas (Ikon + Angka/Unlimited + Tooltip Hover/Klik) */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {[
                        {
                          kunci: "soal",
                          nilai: `${ujian.jumlah_soal ?? 0}`,
                          unlimited: false,
                          teks: `${ujian.jumlah_soal ?? 0} Soal (${
                            ujian.jumlah_soal_tampil >= 200
                              ? "Tampil Semua"
                              : `Tampil ${Math.min(
                                  ujian.jumlah_soal_tampil,
                                  ujian.jumlah_soal ?? ujian.jumlah_soal_tampil
                                )}`
                          })`,
                          Ikon: BookOpen,
                          warna:
                            "bg-slate-100/80 dark:bg-white/[0.06] border-slate-200/70 dark:border-white/[0.08] text-slate-700 dark:text-slate-200",
                          warnaIkon: "text-blue-600 dark:text-blue-400",
                          rataKiri: true,
                        },
                        {
                          kunci: "durasi",
                          nilai: ujian.timer_aktif ? `${ujian.durasi_menit}` : "",
                          unlimited: !ujian.timer_aktif,
                          teks: ujian.timer_aktif
                            ? `Waktu ${ujian.durasi_menit} Menit`
                            : "Bebas Waktu (Tanpa Batas)",
                          Ikon: Clock,
                          warna:
                            "bg-slate-100/80 dark:bg-white/[0.06] border-slate-200/70 dark:border-white/[0.08] text-slate-700 dark:text-slate-200",
                          warnaIkon: "text-blue-600 dark:text-blue-400",
                        },
                        {
                          kunci: "kkm",
                          nilai: `${ujian.nilai_kelulusan}`,
                          unlimited: false,
                          teks: `KKM Kelulusan ${ujian.nilai_kelulusan}`,
                          Ikon: Award,
                          warna:
                            "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/80 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300",
                          warnaIkon: "text-emerald-600 dark:text-emerald-400",
                        },
                        {
                          kunci: "batas",
                          nilai: `${ujian.batas_pelanggaran}`,
                          unlimited: false,
                          teks: `Batas ${ujian.batas_pelanggaran}x Pelanggaran`,
                          Ikon: ShieldAlert,
                          warna:
                            "bg-orange-50 dark:bg-orange-950/50 border-orange-200/80 dark:border-orange-800/60 text-orange-700 dark:text-orange-300",
                          warnaIkon: "text-orange-600 dark:text-orange-400",
                        },
                        {
                          kunci: "percobaan",
                          nilai:
                            ujian.maks_percobaan !== null &&
                            ujian.maks_percobaan >= 1
                              ? `${ujian.maks_percobaan}`
                              : "",
                          unlimited:
                            ujian.maks_percobaan === null ||
                            ujian.maks_percobaan < 1,
                          teks:
                            ujian.maks_percobaan === 1
                              ? "Maksimal 1x Percobaan"
                              : ujian.maks_percobaan !== null &&
                                ujian.maks_percobaan >= 2
                              ? `Maksimal ${ujian.maks_percobaan}x Percobaan`
                              : "Percobaan Tak Terbatas",
                          Ikon: Repeat,
                          warna:
                            "bg-slate-100/80 dark:bg-white/[0.06] border-slate-200/70 dark:border-white/[0.08] text-slate-700 dark:text-slate-200",
                          warnaIkon: "text-slate-500 dark:text-slate-400",
                        },
                      ].map(
                        ({
                          kunci,
                          nilai,
                          unlimited,
                          teks,
                          Ikon,
                          warna,
                          warnaIkon,
                          rataKiri,
                        }) => {
                          const idTip = `${ujian.id}-${kunci}`;
                          const terbuka = tooltipAktif === idTip;
                          return (
                            <div key={kunci} className="relative group/tip">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setTooltipAktif(terbuka ? null : idTip);
                                }}
                                aria-label={teks}
                                className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold tabular-nums transition-transform active:scale-95 cursor-pointer ${warna}`}
                              >
                                <Ikon className={`h-3.5 w-3.5 shrink-0 ${warnaIkon}`} />
                                {unlimited ? (
                                  <InfinityIcon className="h-3.5 w-3.5 shrink-0" />
                                ) : (
                                  <span>{nilai}</span>
                                )}
                              </button>
                              <div
                                role="tooltip"
                                className={`pointer-events-none absolute bottom-full mb-2 z-30 whitespace-nowrap rounded-lg bg-slate-900 dark:bg-white px-2.5 py-1 text-[11px] font-bold text-white dark:text-slate-900 shadow-lg transition-all duration-150 ${
                                  rataKiri
                                    ? "left-0"
                                    : "left-1/2 -translate-x-1/2"
                                } ${
                                  terbuka
                                    ? "opacity-100 visible translate-y-0"
                                    : "opacity-0 invisible translate-y-1 group-hover/tip:opacity-100 group-hover/tip:visible group-hover/tip:translate-y-0"
                                }`}
                              >
                                {teks}
                                <span
                                  className={`absolute -bottom-1 h-2 w-2 rotate-45 bg-slate-900 dark:bg-white ${
                                    rataKiri ? "left-3" : "left-1/2 -translate-x-1/2"
                                  }`}
                                />
                              </div>
                            </div>
                          );
                        }
                      )}
                    </div>

                    {/* Informasi Jadwal jika Terjadwal */}
                    {ujian.mode_jadwal === "terjadwal" && (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                          Mulai: {formatTanggalIndo(ujian.jadwal_mulai)}
                        </span>
                        <span>
                          Selesai: {formatTanggalIndo(ujian.jadwal_selesai)}
                        </span>
                      </div>
                    )}

                    {/* Jejak Pembuat & Pengedit Ujian */}
                    {(ujian.nama_pembuat ||
                      (ujian.nama_pengedit &&
                        ujian.diubah_oleh !== ujian.dibuat_oleh)) && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {ujian.nama_pembuat && (
                          <span
                            className="inline-flex items-center gap-1 min-w-0 max-w-full"
                            title={`Dibuat oleh ${ujian.nama_pembuat}`}
                          >
                            <User className="h-3 w-3 shrink-0 text-slate-400 dark:text-slate-500" />
                            <span className="truncate max-w-[155px] sm:max-w-[220px] font-medium">
                              {ujian.nama_pembuat}
                            </span>
                          </span>
                        )}
                        {ujian.nama_pengedit &&
                          ujian.diubah_oleh !== ujian.dibuat_oleh && (
                            <span
                              className="inline-flex items-center gap-1 min-w-0 max-w-full"
                              title={`Terakhir diedit oleh ${ujian.nama_pengedit}`}
                            >
                              <Pencil className="h-3 w-3 shrink-0 text-slate-400 dark:text-slate-500" />
                              <span className="truncate max-w-[155px] sm:max-w-[220px] font-medium">
                                {ujian.nama_pengedit}
                              </span>
                            </span>
                          )}
                      </div>
                    )}
                  </div>

                  {/* Tombol Aksi Lengkap */}
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 lg:flex-shrink-0 pt-2.5 lg:pt-0 border-t lg:border-t-0 border-slate-200/60 dark:border-white/[0.08]">
                    <Link
                      href={`/admin/ujian/${ujian.id}/soal`}
                      className="inline-flex h-10 flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-3.5 text-xs sm:text-sm font-bold text-white shadow-md shadow-blue-600/20 transition-all hover:from-blue-500 hover:to-indigo-500 whitespace-nowrap"
                    >
                      <BookOpen className="h-4 w-4 shrink-0" />
                      <span>Bank Soal</span>
                    </Link>

                    {ujian.status === "terbit" ? (
                      <button
                        type="button"
                        disabled={sedangUbahStatusId === ujian.id}
                        onClick={() => tanganiUbahStatusCepat(ujian, "ditutup")}
                        className="inline-flex h-10 flex-1 sm:flex-none sm:w-[114px] items-center justify-center gap-1.5 rounded-xl border border-amber-200/80 dark:border-amber-800/60 bg-amber-50/80 dark:bg-amber-950/40 px-3 text-xs sm:text-sm font-semibold text-amber-700 dark:text-amber-300 transition-all hover:bg-amber-100/80 dark:hover:bg-amber-900/50 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                        title="Tutup Ujian Sekarang"
                      >
                        {sedangUbahStatusId === ujian.id ? (
                          <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin" />
                        ) : (
                          <Lock className="h-3.5 w-3.5 shrink-0" />
                        )}
                        <span>
                          {sedangUbahStatusId === ujian.id ? "Proses..." : "Tutup"}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={sedangUbahStatusId === ujian.id}
                        onClick={() => tanganiUbahStatusCepat(ujian, "terbit")}
                        className="inline-flex h-10 flex-1 sm:flex-none sm:w-[114px] items-center justify-center gap-1.5 rounded-xl border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/80 dark:bg-emerald-950/40 px-3 text-xs sm:text-sm font-semibold text-emerald-700 dark:text-emerald-300 transition-all hover:bg-emerald-100/80 dark:hover:bg-emerald-900/50 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                        title="Terbitkan Ujian Sekarang"
                      >
                        {sedangUbahStatusId === ujian.id ? (
                          <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin" />
                        ) : (
                          <Globe className="h-3.5 w-3.5 shrink-0" />
                        )}
                        <span>
                          {sedangUbahStatusId === ujian.id ? "Proses..." : "Terbitkan"}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={
                        ujian.status !== "terbit" || (ujian.jumlah_soal ?? 0) < 1
                      }
                      onClick={() =>
                        setUjianDibagikan({ id: ujian.id, judul: ujian.judul })
                      }
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 transition-all hover:bg-blue-50/80 dark:hover:bg-white/10 hover:text-blue-600 dark:hover:text-blue-400 hover:border-blue-200 dark:hover:border-blue-800/60 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      title={
                        ujian.status !== "terbit" || (ujian.jumlah_soal ?? 0) < 1
                          ? "Terbitkan ujian (minimal 1 soal) untuk membagikan"
                          : "Bagikan Ujian"
                      }
                      aria-label="Bagikan Ujian"
                    >
                      <Share2 className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => bukaModalUbah(ujian)}
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 transition-all hover:bg-blue-50/80 dark:hover:bg-white/10 hover:text-blue-600 dark:hover:text-blue-400 hover:border-blue-200 dark:hover:border-blue-800/60 cursor-pointer"
                      title="Atur Ujian"
                      aria-label="Atur Ujian"
                    >
                      <Settings className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setUjianAkanDihapus(ujian)}
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 transition-all hover:bg-rose-100/80 dark:hover:bg-rose-900/50 cursor-pointer"
                      title="Hapus Ujian"
                      aria-label="Hapus Ujian"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ==================================================================== *
       *  MODAL BUAT / UBAH PENGATURAN UJIAN (MODERN TABBED & LIGHT/DARK)      *
       * ==================================================================== */}
      {bukaModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 sm:p-4 backdrop-blur-xs"
          onClick={() => !sedangSimpan && setBukaModal(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[90dvh] flex flex-col rounded-3xl bg-white dark:bg-slate-900 shadow-2xl border border-slate-200 dark:border-white/[0.1] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header + Tab Navigasi */}
            <div className="shrink-0 border-b border-slate-200/80 dark:border-white/[0.08] px-5 sm:px-6 pt-4 pb-3 bg-slate-50/80 dark:bg-slate-900/90 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                    {modeEdit ? "Ubah Pengaturan Ujian" : "Buat Ujian Baru"}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    Atur detail, penilaian, dan jadwal dengan cepat per bagian.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setBukaModal(false)}
                  className="rounded-xl p-2 text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer shrink-0"
                  aria-label="Tutup modal"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* 3 Tab Akses Cepat */}
              <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setErrorForm(null);
                    setTabModal("umum");
                  }}
                  className={`min-h-[36px] rounded-lg px-2.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                    tabModal === "umum"
                      ? "bg-white dark:bg-blue-600 text-blue-600 dark:text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  1. Info Dasar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!modeEdit && !form.judul.trim()) {
                      setErrorForm("Isi Judul Ujian terlebih dahulu pada langkah 1.");
                      return;
                    }
                    setErrorForm(null);
                    setTabModal("aturan");
                  }}
                  className={`min-h-[36px] rounded-lg px-2.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                    tabModal === "aturan"
                      ? "bg-white dark:bg-blue-600 text-blue-600 dark:text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  2. Aturan & Nilai
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!modeEdit) {
                      if (!form.judul.trim()) {
                        setErrorForm("Isi Judul Ujian terlebih dahulu pada langkah 1.");
                        return;
                      }
                      if (tabModal === "umum") {
                        setErrorForm("Lanjutkan ke langkah 2 (Aturan & Nilai) terlebih dahulu.");
                        return;
                      }
                    }
                    setErrorForm(null);
                    setTabModal("jadwal");
                  }}
                  className={`min-h-[36px] rounded-lg px-2.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                    tabModal === "jadwal"
                      ? "bg-white dark:bg-blue-600 text-blue-600 dark:text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  3. Jadwal & Bahas
                </button>
              </div>
            </div>

            <form
              onSubmit={tanganiSimpanUjian}
              className="flex flex-col flex-1 min-h-0"
            >
              {/* Isi Tab yang Bisa Di-scroll */}
              <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
                {errorForm && (
                  <div className="flex items-center gap-2 rounded-2xl border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/60 p-3.5 text-sm font-medium text-rose-700 dark:text-rose-300">
                    <AlertCircle className="h-5 w-5 shrink-0" />
                    <span>{errorForm}</span>
                  </div>
                )}

                {/* TAB 1: INFO DASAR */}
                {tabModal === "umum" && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                        Judul Ujian <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={form.judul}
                        onChange={(e) =>
                          setForm({ ...form, judul: e.target.value })
                        }
                        placeholder="Contoh: Evaluasi Akhir Semester Fikih Dasar"
                        className="w-full min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                        Status Publikasi
                      </label>
                      <select
                        value={form.status}
                        onChange={(e) =>
                          setForm({ ...form, status: e.target.value as StatusUjian })
                        }
                        className="w-full min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      >
                        <option value="draf">Draf (Disimpan Sementara)</option>
                        <option value="terbit">Terbit (Dapat Diakses Peserta)</option>
                        <option value="ditutup">Ditutup</option>
                        <option value="arsip">Arsip</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                        Deskripsi Singkat
                      </label>
                      <textarea
                        rows={2}
                        value={form.deskripsi}
                        onChange={(e) =>
                          setForm({ ...form, deskripsi: e.target.value })
                        }
                        placeholder="Materi pokok atau tujuan evaluasi..."
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 p-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                        Petunjuk Pengerjaan
                      </label>
                      <textarea
                        rows={2}
                        value={form.petunjuk}
                        onChange={(e) =>
                          setForm({ ...form, petunjuk: e.target.value })
                        }
                        placeholder="Tata tertib bagi peserta sebelum menekan tombol mulai..."
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 p-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      />
                    </div>

                    {/* Koneksi Kelas & Materi (Opsional) */}
                    {daftarKelasOpsi.length > 0 && (
                      <div className="rounded-2xl border border-indigo-200/80 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/20 p-4 space-y-3">
                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 mb-1">
                            Hubungkan ke Kelas (Opsional)
                          </label>
                          <select
                            value={form.kelas_id}
                            disabled={tautanMultiBacaSaja.length > 0}
                            onChange={(e) => {
                              setTautanDiubah(true);
                              setForm({
                                ...form,
                                kelas_id: e.target.value,
                                materi_gerbang_id: "",
                                materi_wajib: false,
                                materi_gerbang: false,
                              });
                            }}
                            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white disabled:opacity-60"
                          >
                            <option value="">Ujian Mandiri (Semua Peserta)</option>
                            {daftarKelasOpsi.map((k) => (
                              <option key={k.id} value={k.id}>
                                {k.judul} ({k.mode_akses === "tertutup" ? "privat" : "publik"})
                              </option>
                            ))}
                          </select>
                        </div>

                        {tautanMultiBacaSaja.length > 0 ? (
                          <div className="space-y-1.5 pt-2 border-t border-indigo-200/60 dark:border-indigo-900/40">
                            <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                              Terhubung ke {tautanMultiBacaSaja.length} Materi (Baca Saja)
                            </p>
                            <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
                              {tautanMultiBacaSaja.map((t) => (
                                <li key={t.materi_id} className="flex items-center gap-2">
                                  <span>• {t.judul_materi || t.materi_id}</span>
                                  {t.gerbang && (
                                    <span className="rounded bg-amber-100 dark:bg-amber-950/60 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                                      Gerbang
                                    </span>
                                  )}
                                  {t.wajib && !t.gerbang && (
                                    <span className="rounded bg-blue-100 dark:bg-blue-950/60 px-1.5 py-0.5 text-[10px] font-bold text-blue-700 dark:text-blue-300">
                                      Wajib
                                    </span>
                                  )}
                                </li>
                              ))}
                            </ul>
                          </div>
                        ) : form.kelas_id && daftarMateriKelasOpsi.length > 0 && (
                          <div className="space-y-2.5 pt-1 border-t border-indigo-200/60 dark:border-indigo-900/40">
                            <div>
                              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                Tautkan ke Materi (Opsional)
                              </label>
                              <select
                                value={form.materi_gerbang_id}
                                onChange={(e) => {
                                  setTautanDiubah(true);
                                  setForm({
                                    ...form,
                                    materi_gerbang_id: e.target.value,
                                  });
                                }}
                                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
                              >
                                <option value="">Tanpa tautan materi spesifik</option>
                                {daftarMateriKelasOpsi.map((m) => (
                                  <option key={m.id} value={m.id}>
                                    {m.judul}
                                  </option>
                                ))}
                              </select>
                            </div>

                            {form.materi_gerbang_id && (
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-center">
                                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={form.materi_wajib || form.materi_gerbang}
                                    onChange={(e) => {
                                      setTautanDiubah(true);
                                      setForm({
                                        ...form,
                                        materi_wajib: e.target.checked,
                                      });
                                    }}
                                    className="h-4 w-4 rounded accent-blue-600"
                                  />
                                  <span>Wajib simak dulu</span>
                                </label>

                                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={form.materi_gerbang}
                                    onChange={(e) => {
                                      const aktif = e.target.checked;
                                      setTautanDiubah(true);
                                      setForm({
                                        ...form,
                                        materi_gerbang: aktif,
                                        materi_wajib: aktif ? true : form.materi_wajib,
                                        tampilkan_pembahasan: aktif
                                          ? "tidak_pernah"
                                          : form.tampilkan_pembahasan,
                                        maks_percobaan: aktif ? "" : form.maks_percobaan,
                                      });
                                      if (aktif) setTipePercobaan("tak_terbatas");
                                    }}
                                    className="h-4 w-4 rounded accent-amber-600"
                                  />
                                  <span>Gerbang KKM</span>
                                </label>

                                {form.materi_gerbang && (
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[11px] font-semibold text-slate-500">
                                      Jeda (mnt):
                                    </span>
                                    <input
                                      type="number"
                                      min={0}
                                      max={1440}
                                      value={form.jeda_ulang_menit}
                                      onChange={(e) => {
                                        setTautanDiubah(true);
                                        setForm({
                                          ...form,
                                          jeda_ulang_menit: Number(e.target.value),
                                        });
                                      }}
                                      className="w-16 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-bold"
                                    />
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 2: ATURAN & NILAI */}
                {tabModal === "aturan" && (
                  <div className="space-y-5">
                    <div className="grid gap-3.5 sm:grid-cols-3">
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                          Soal Tampil (1-200)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={200}
                          required
                          value={form.jumlah_soal_tampil}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              jumlah_soal_tampil: Number(e.target.value),
                            })
                          }
                          className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 px-3.5 py-2 text-sm font-semibold text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                          KKM Kelulusan (0-100)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          required
                          value={form.nilai_kelulusan}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              nilai_kelulusan: Number(e.target.value),
                            })
                          }
                          className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 px-3.5 py-2 text-sm font-semibold text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                          Batas Anti-Curang
                        </label>
                        <input
                          type="number"
                          min={1}
                          required
                          value={form.batas_pelanggaran}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              batas_pelanggaran: Number(e.target.value),
                            })
                          }
                          className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 px-3.5 py-2 text-sm font-semibold text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    {/* Aturan Jumlah Percobaan */}
                    <div className="space-y-2">
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                        Aturan Jumlah Percobaan
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setTipePercobaan("sekali");
                            setForm({ ...form, maks_percobaan: "1" });
                          }}
                          className={`flex flex-col items-start rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                            tipePercobaan === "sekali"
                              ? "border-blue-500 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 ring-2 ring-blue-500/20"
                              : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                          }`}
                        >
                          <span className="text-sm font-bold">Sekali Saja (1x)</span>
                          <span className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            Ujian resmi standar
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setTipePercobaan("berkali_kali");
                            setForm({
                              ...form,
                              maks_percobaan:
                                form.maks_percobaan &&
                                Number(form.maks_percobaan) >= 2
                                  ? form.maks_percobaan
                                  : "2",
                            });
                          }}
                          className={`flex flex-col items-start rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                            tipePercobaan === "berkali_kali"
                              ? "border-blue-500 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 ring-2 ring-blue-500/20"
                              : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                          }`}
                        >
                          <span className="text-sm font-bold">Berkali-kali</span>
                          <span className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            Hingga batas tertentu
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setTipePercobaan("tak_terbatas");
                            setForm({ ...form, maks_percobaan: "" });
                          }}
                          className={`flex flex-col items-start rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                            tipePercobaan === "tak_terbatas"
                              ? "border-blue-500 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 ring-2 ring-blue-500/20"
                              : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                          }`}
                        >
                          <span className="text-sm font-bold">Tak Terbatas</span>
                          <span className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            Latihan mandiri bebas
                          </span>
                        </button>
                      </div>

                      {tipePercobaan === "berkali_kali" && (
                        <div className="mt-2 rounded-2xl border border-blue-200 dark:border-blue-800/60 bg-blue-50/50 dark:bg-blue-950/40 p-3.5">
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Batas Maksimal Pengulangan (minimal 2 kali)
                          </label>
                          <input
                            type="number"
                            min={2}
                            required
                            value={form.maks_percobaan}
                            onChange={(e) =>
                              setForm({ ...form, maks_percobaan: e.target.value })
                            }
                            placeholder="Contoh: 3"
                            className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                          />
                        </div>
                      )}
                    </div>

                    {/* Timer Pengerjaan */}
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-800/50 p-4 space-y-3">
                      <label className="flex items-center justify-between cursor-pointer gap-3">
                        <div>
                          <span className="text-sm font-bold text-slate-900 dark:text-white">
                            Aktifkan Timer Ujian
                          </span>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Hitung mundur waktu otomatis saat peserta mulai mengerjakan
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          checked={form.timer_aktif}
                          onChange={(e) =>
                            setForm({ ...form, timer_aktif: e.target.checked })
                          }
                          className="h-5 w-5 rounded accent-blue-600 shrink-0"
                        />
                      </label>

                      {form.timer_aktif && (
                        <div className="pt-3 border-t border-slate-200/70 dark:border-slate-700/70">
                          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                            Durasi Ujian (Menit, minimal 1)
                          </label>
                          <input
                            type="number"
                            min={1}
                            required
                            value={form.durasi_menit}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                durasi_menit: Number(e.target.value),
                              })
                            }
                            className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm font-semibold text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                          />
                        </div>
                      )}
                    </div>

                    {/* Opsi Pengacakan */}
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="flex items-center justify-between rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/50 p-3.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors gap-3">
                        <div>
                          <span className="text-sm font-bold text-slate-900 dark:text-white block">
                            Acak Urutan Soal
                          </span>
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            Nomor berbeda tiap peserta
                          </span>
                        </div>
                        <input
                          type="checkbox"
                          checked={form.acak_soal}
                          onChange={(e) =>
                            setForm({ ...form, acak_soal: e.target.checked })
                          }
                          className="h-5 w-5 rounded accent-blue-600 shrink-0"
                        />
                      </label>

                      <label className="flex items-center justify-between rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/50 p-3.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors gap-3">
                        <div>
                          <span className="text-sm font-bold text-slate-900 dark:text-white block">
                            Acak Pilihan Jawaban
                          </span>
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            Opsi A, B, C, D diacak
                          </span>
                        </div>
                        <input
                          type="checkbox"
                          checked={form.acak_pilihan}
                          onChange={(e) =>
                            setForm({ ...form, acak_pilihan: e.target.checked })
                          }
                          className="h-5 w-5 rounded accent-blue-600 shrink-0"
                        />
                      </label>
                    </div>
                  </div>
                )}

                {/* TAB 3: JADWAL & PEMBAHASAN */}
                {tabModal === "jadwal" && (
                  <div className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                          Mode Jadwal
                        </label>
                        <select
                          value={form.mode_jadwal}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              mode_jadwal: e.target.value as ModeJadwal,
                            })
                          }
                          className="w-full min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                        >
                          <option value="dadakan">Dadakan (Kapan Saja)</option>
                          <option value="terjadwal">Terjadwal (Rentang Waktu)</option>
                          <option value="berulang">Berulang</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                          Tampilkan Pembahasan
                        </label>
                        <select
                          value={form.tampilkan_pembahasan}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              tampilkan_pembahasan: e.target
                                .value as TampilkanPembahasan,
                            })
                          }
                          className="w-full min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                        >
                          <option value="setelah_ditutup">Setelah Ujian Ditutup</option>
                          <option value="langsung">Langsung Setelah Selesai</option>
                          <option value="tidak_pernah">Tidak Pernah</option>
                        </select>
                      </div>
                    </div>

                    {form.mode_jadwal === "terjadwal" && (
                      <div className="grid gap-4 sm:grid-cols-2 rounded-2xl border border-blue-200 dark:border-blue-800/60 bg-blue-50/40 dark:bg-blue-950/40 p-4">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                            Waktu Mulai Ujian
                          </label>
                          <input
                            type="datetime-local"
                            required
                            value={form.jadwal_mulai}
                            onChange={(e) =>
                              setForm({ ...form, jadwal_mulai: e.target.value })
                            }
                            className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                            Waktu Selesai Ujian
                          </label>
                          <input
                            type="datetime-local"
                            required
                            value={form.jadwal_selesai}
                            onChange={(e) =>
                              setForm({ ...form, jadwal_selesai: e.target.value })
                            }
                            className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                          />
                        </div>
                      </div>
                    )}

                    {/* Saklar Sertifikat Kelulusan (ON/OFF per Ujian, bawaan OFF) */}
                    <div className="rounded-2xl border border-slate-200/90 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-0.5">
                          <p className="text-sm font-bold text-slate-900 dark:text-white">
                            Terbitkan Sertifikat Kelulusan
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Aktifkan agar peserta yang lulus dapat mengunduh sertifikat PDF/PNG &amp; QR verifikasi. Jika nonaktif, peserta hanya melihat nilai.
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={form.aktif_sertifikat}
                          onClick={() =>
                            setForm({
                              ...form,
                              aktif_sertifikat: !form.aktif_sertifikat,
                            })
                          }
                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                            form.aktif_sertifikat
                              ? "bg-emerald-600"
                              : "bg-slate-300 dark:bg-slate-600"
                          }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                              form.aktif_sertifikat
                                ? "translate-x-6"
                                : "translate-x-1"
                            }`}
                          />
                        </button>
                      </div>
                    </div>

                    {/* Saklar Pesan Peserta Pasca-Ujian (Pertanyaan, Kritik & Saran) */}
                    <div className="rounded-2xl border border-slate-200/90 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-0.5">
                          <p className="text-sm font-bold text-slate-900 dark:text-white">
                            Aktifkan Pesan Peserta Pasca-Ujian
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Tampilkan form opsional (Pertanyaan / Masukan, mendukung mode Anonim) setelah peserta mengumpulkan jawaban dan sebelum melihat nilai.
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={form.aktif_pesan_peserta}
                          onClick={() =>
                            setForm({
                              ...form,
                              aktif_pesan_peserta: !form.aktif_pesan_peserta,
                            })
                          }
                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                            form.aktif_pesan_peserta
                              ? "bg-blue-600"
                              : "bg-slate-300 dark:bg-slate-600"
                          }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                              form.aktif_pesan_peserta
                                ? "translate-x-6"
                                : "translate-x-1"
                            }`}
                          />
                        </button>
                      </div>

                      {form.aktif_pesan_peserta && (
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                            Kalimat Pengantar Khusus (Opsional)
                          </label>
                          <input
                            type="text"
                            maxLength={300}
                            value={form.prompt_pesan_peserta}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                prompt_pesan_peserta: e.target.value,
                              })
                            }
                            placeholder="Contoh: Ada materi yang belum dipahami? Tulis pertanyaan atau masukan Anda sebelum melihat nilai."
                            className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Sticky Footer Modal */}
              <div className="shrink-0 flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-t border-slate-200/80 dark:border-white/[0.08] bg-slate-50/80 dark:bg-slate-900/90">
                {!modeEdit ? (
                  <>
                    {tabModal === "umum" ? (
                      <button
                        type="button"
                        onClick={() => setBukaModal(false)}
                        className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-5 py-2 text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                      >
                        Batal
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setErrorForm(null);
                          setTabModal(tabModal === "jadwal" ? "aturan" : "umum");
                        }}
                        disabled={sedangSimpan}
                        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                      >
                        <ArrowLeft className="h-4 w-4" />
                        <span>Kembali</span>
                      </button>
                    )}

                    {tabModal === "umum" ? (
                      <button
                        key="btn-lanjut-aturan"
                        type="button"
                        onClick={() => {
                          if (!form.judul.trim()) {
                            setErrorForm("Judul ujian wajib diisi.");
                            return;
                          }
                          setErrorForm(null);
                          setTabModal("aturan");
                        }}
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2 text-sm font-bold text-white shadow-md shadow-blue-600/25 transition-all hover:from-blue-500 hover:to-indigo-500 cursor-pointer"
                      >
                        <span>Lanjut: Aturan & Nilai</span>
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    ) : tabModal === "aturan" ? (
                      <button
                        key="btn-lanjut-jadwal"
                        type="button"
                        onClick={() => {
                          if (
                            form.jumlah_soal_tampil < 1 ||
                            form.jumlah_soal_tampil > 200
                          ) {
                            setErrorForm("Jumlah soal tampil harus antara 1 hingga 200.");
                            return;
                          }
                          if (form.nilai_kelulusan < 0 || form.nilai_kelulusan > 100) {
                            setErrorForm("KKM kelulusan harus antara 0 hingga 100.");
                            return;
                          }
                          if (form.timer_aktif && form.durasi_menit < 1) {
                            setErrorForm("Durasi ujian minimal 1 menit.");
                            return;
                          }
                          setErrorForm(null);
                          setTabModal("jadwal");
                        }}
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2 text-sm font-bold text-white shadow-md shadow-blue-600/25 transition-all hover:from-blue-500 hover:to-indigo-500 cursor-pointer"
                      >
                        <span>Lanjut: Jadwal & Bahas</span>
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    ) : (
                      <button
                        key="btn-submit-ujian"
                        type="submit"
                        disabled={sedangSimpan}
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-2 text-sm font-bold text-white shadow-md shadow-emerald-600/25 transition-all hover:from-emerald-500 hover:to-teal-500 disabled:opacity-50 cursor-pointer"
                      >
                        {sedangSimpan ? (
                          <>
                            <RefreshCw className="h-4 w-4 animate-spin" />
                            <span>Membuat & Membuka...</span>
                          </>
                        ) : (
                          <>
                            <span>Buat Ujian & Buka Bank Soal</span>
                            <ArrowRight className="h-4 w-4" />
                          </>
                        )}
                      </button>
                    )}
                  </>
                ) : (
                  <div className="flex w-full items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setBukaModal(false)}
                      disabled={sedangSimpan}
                      className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-5 py-2 text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={sedangSimpan}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-2 text-sm font-bold text-white shadow-md shadow-blue-600/25 transition-all hover:from-blue-500 hover:to-indigo-500 disabled:opacity-50 cursor-pointer"
                    >
                      {sedangSimpan ? (
                        <>
                          <RefreshCw className="h-4 w-4 animate-spin" />
                          <span>Menyimpan...</span>
                        </>
                      ) : (
                        <span>Simpan Perubahan</span>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== *
       *  MODAL KONFIRMASI HAPUS UJIAN                                         *
       * ==================================================================== */}
      {ujianAkanDihapus && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 p-6 shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400 mb-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-red-100 dark:bg-red-950/60">
                <Trash2 className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Hapus Ujian Permanen?
              </h3>
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Apakah Anda yakin ingin menghapus ujian{" "}
              <strong className="text-slate-900 dark:text-white">
                &quot;{ujianAkanDihapus.judul}&quot;
              </strong>
              ? Seluruh bank soal dan riwayat percobaan terkait akan dihapus
              secara permanen.
            </p>

            <div className="mt-6 flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setUjianAkanDihapus(null)}
                disabled={sedangHapus}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={tanganiHapusUjian}
                disabled={sedangHapus}
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2 text-sm font-bold text-white transition-colors hover:bg-red-700 disabled:opacity-50"
              >
                {sedangHapus ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    <span>Menghapus...</span>
                  </>
                ) : (
                  <span>Ya, Hapus Ujian</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      <ModalShareUjian
        ujian={ujianDibagikan}
        onTutup={() => setUjianDibagikan(null)}
      />
    </div>
  );
}
