"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import ToastNotifikasi from "@/components/ToastNotifikasi";
import HeaderHalamanAdmin from "@/components/HeaderHalamanAdmin";
import {
  MessageSquareText,
  HelpCircle,
  MessageCircleQuestion,
  Search,
  Download,
  RefreshCw,
  EyeOff,
  CheckCheck,
  CheckCircle2,
  Clock,
  Trash2,
  Send,
  X,
  Phone,
  Mail,
  Award,
  AlertCircle,
  ShieldCheck,
  ExternalLink,
  RotateCcw,
  Video,
  Headphones,
} from "lucide-react";
import type {
  KategoriPesanPeserta,
  PeranPengguna,
  StatusBacaPesan,
  SumberPesanPeserta,
} from "@/types/database";

interface MateriDetailPesan {
  id: string;
  judul: string;
  jenis_media: "video" | "audio" | "teks";
  youtube_video_id: string | null;
  audio_path: string | null;
  transkrip: string | null;
  durasi_detik: number | null;
}

interface ItemPesanAdmin {
  id: string;
  ujian_id: string | null;
  percobaan_id: string | null;
  materi_id: string | null;
  timestamp_detik: number | null;
  judul_materi_snapshot: string | null;
  materi_detail?: MateriDetailPesan | null;
  sumber: SumberPesanPeserta;
  kategori: KategoriPesanPeserta;
  isi: string;
  anonim: boolean;
  status_baca: StatusBacaPesan;
  balasan: string | null;
  dibalas_oleh_nama: string | null;
  dibalas_pada: string | null;
  judul_ujian: string;
  pengirim_label: string;
  email_peserta: string | null;
  whatsapp_peserta: string | null;
  nilai: number | null;
  created_at: string;
}

function formatMenitDetik(detik: number): string {
  const s = Math.max(0, Math.floor(detik));
  const jam = Math.floor(s / 3600);
  const menit = Math.floor((s % 3600) / 60);
  const sisa = s % 60;
  if (jam > 0) {
    return `${jam}:${String(menit).padStart(2, "0")}:${String(sisa).padStart(2, "0")}`;
  }
  return `${String(menit).padStart(2, "0")}:${String(sisa).padStart(2, "0")}`;
}

function ambilCuplikanTranskrip(
  transkrip: string | null | undefined,
  timestampDetik: number | null
): string[] {
  if (!transkrip) return [];
  const baris = transkrip
    .split(/\r?\n/)
    .map((b) => b.trim())
    .filter((b) => b.length > 0);
  if (baris.length === 0) return [];
  if (timestampDetik === null) return baris.slice(0, 5);

  let idxTerdekat = 0;
  let selisihMin = Infinity;
  baris.forEach((b, idx) => {
    const cocok = b.match(/\[(\d{1,2}):(\d{2})(?::(\d{2}))?\]/);
    if (!cocok) return;
    const d = cocok[3]
      ? Number(cocok[1]) * 3600 + Number(cocok[2]) * 60 + Number(cocok[3])
      : Number(cocok[1]) * 60 + Number(cocok[2]);
    const selisih = Math.abs(d - timestampDetik);
    if (selisih < selisihMin) {
      selisihMin = selisih;
      idxTerdekat = idx;
    }
  });
  const mulai = Math.max(0, idxTerdekat - 1);
  return baris.slice(mulai, mulai + 5);
}

interface StatistikPesan {
  total: number;
  belum_dibaca: number;
  pertanyaan: number;
  kritik_saran: number;
  tanya_ustadz: number;
}

interface OpsiUjian {
  id: string;
  judul: string;
}

interface DasborPesanAdminProps {
  peran: PeranPengguna;
}

function formatWaktu(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function buatTautanWhatsApp(nomor: string, pesanAwal: string): string {
  let digits = nomor.replace(/\D/g, "");
  if (digits.startsWith("0")) {
    digits = "62" + digits.slice(1);
  }
  return `https://wa.me/${digits}?text=${encodeURIComponent(pesanAwal)}`;
}

export default function DasborPesanAdmin({ peran }: DasborPesanAdminProps) {
  const adalahAdmin = peran === "admin";

  const [daftarPesan, setDaftarPesan] = useState<ItemPesanAdmin[]>([]);
  const [daftarUjian, setDaftarUjian] = useState<OpsiUjian[]>([]);
  const [statistik, setStatistik] = useState<StatistikPesan>({
    total: 0,
    belum_dibaca: 0,
    pertanyaan: 0,
    kritik_saran: 0,
    tanya_ustadz: 0,
  });
  const [tanyaUstadzAktif, setTanyaUstadzAktif] = useState(false);
  const [sedangUbahTanyaUstadz, setSedangUbahTanyaUstadz] = useState(false);
  const [belumMigrasi, setBelumMigrasi] = useState(false);

  // Filter
  const [tabAktif, setTabAktif] = useState<
    "semua" | "pertanyaan" | "kritik_saran" | "tanya_ustadz"
  >("semua");
  const [filterUjianId, setFilterUjianId] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [kataCari, setKataCari] = useState("");

  // UI state
  const [sedangMuat, setSedangMuat] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notifSukses, setNotifSukses] = useState<string | null>(null);

  // Modal Detail & Balasan
  const [pesanTerpilih, setPesanTerpilih] = useState<ItemPesanAdmin | null>(
    null
  );
  const [teksBalasan, setTeksBalasan] = useState("");
  const [drafBalasanMap, setDrafBalasanMap] = useState<Record<string, string>>(
    {}
  );
  const [detikPutarPopUp, setDetikPutarPopUp] = useState(0);
  const [kunciPutarPopUp, setKunciPutarPopUp] = useState(0);
  const [errorMediaPopUp, setErrorMediaPopUp] = useState(false);
  const audioPopUpRef = useRef<HTMLAudioElement | null>(null);
  const [sedangSimpanBalasan, setSedangSimpanBalasan] = useState(false);
  const [sedangUbahStatus, setSedangUbahStatus] = useState(false);
  const [sedangHapus, setSedangHapus] = useState(false);

  const kabariSidebar = () => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("arkana:pesan-diubah"));
    }
  };

  const muatData = useCallback(
    async (senyap = false) => {
      if (!senyap) {
        setSedangMuat(true);
        setErrorMsg(null);
      }
      try {
        const qs = new URLSearchParams();
        if (tabAktif === "pertanyaan" || tabAktif === "kritik_saran") {
          qs.set("kategori", tabAktif);
        } else if (tabAktif === "tanya_ustadz") {
          qs.set("sumber", "tanya_ustadz");
        }
        if (filterUjianId) qs.set("ujian_id", filterUjianId);
        if (filterStatus) qs.set("status_baca", filterStatus);
        if (kataCari.trim()) qs.set("cari", kataCari.trim());

        const res = await fetch(`/api/admin/pesan?${qs.toString()}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.error || "Gagal memuat pesan peserta.");
        }

        setBelumMigrasi(Boolean(json.belum_migrasi));
        setTanyaUstadzAktif(Boolean(json.tanya_ustadz_aktif));
        setStatistik(
          json.statistik || {
            total: 0,
            belum_dibaca: 0,
            pertanyaan: 0,
            kritik_saran: 0,
            tanya_ustadz: 0,
          }
        );
        setDaftarUjian(json.daftar_ujian || []);
        setDaftarPesan(json.pesan || []);
      } catch (err: unknown) {
        if (!senyap) {
          setErrorMsg(
            err instanceof Error ? err.message : "Gagal memuat pesan peserta."
          );
        }
      } finally {
        if (!senyap) {
          setSedangMuat(false);
        }
      }
    },
    [tabAktif, filterUjianId, filterStatus, kataCari]
  );

  useEffect(() => {
    muatData(false);
  }, [muatData]);

  // Sinkronisasi otomatis saat ada pesan baru masuk tanpa refresh manual
  useEffect(() => {
    const tanganiRefreshSenyap = () => {
      muatData(true);
    };
    const tanganiSwMessage = (event: MessageEvent) => {
      if (event.data?.type === "ARKANA_PUSH_MASUK") {
        muatData(true);
      }
    };

    window.addEventListener("arkana:pesan-baru-masuk", tanganiRefreshSenyap);
    window.addEventListener("focus", tanganiRefreshSenyap);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("message", tanganiSwMessage);
    }

    return () => {
      window.removeEventListener(
        "arkana:pesan-baru-masuk",
        tanganiRefreshSenyap
      );
      window.removeEventListener("focus", tanganiRefreshSenyap);
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("message", tanganiSwMessage);
      }
    };
  }, [muatData]);

  async function tanganiToggleTanyaUstadz() {
    if (!adalahAdmin || sedangUbahTanyaUstadz) return;
    const nilaiBaru = !tanyaUstadzAktif;
    setSedangUbahTanyaUstadz(true);
    setErrorMsg(null);
    setNotifSukses(null);
    try {
      const res = await fetch("/api/admin/pesan", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          aksi: "pengaturan_tanya_ustadz",
          tanya_ustadz_aktif: nilaiBaru,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal memperbarui pengaturan.");
      }
      setTanyaUstadzAktif(nilaiBaru);
      setNotifSukses(json.pesan || "Pengaturan diperbarui.");
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal memperbarui pengaturan."
      );
    } finally {
      setSedangUbahTanyaUstadz(false);
    }
  }

  function tutupModalPesan() {
    if (audioPopUpRef.current) {
      try {
        audioPopUpRef.current.pause();
      } catch {}
    }
    if (pesanTerpilih) {
      setDrafBalasanMap((prev) => ({
        ...prev,
        [pesanTerpilih.id]: teksBalasan,
      }));
    }
    setPesanTerpilih(null);
  }

  async function bukaDetailPesan(item: ItemPesanAdmin) {
    setPesanTerpilih(item);
    setTeksBalasan(drafBalasanMap[item.id] ?? item.balasan ?? "");
    const preRoll =
      item.timestamp_detik !== null && item.timestamp_detik !== undefined
        ? Math.max(0, item.timestamp_detik - 15)
        : 0;
    setDetikPutarPopUp(preRoll);
    setKunciPutarPopUp((k) => k + 1);
    setErrorMediaPopUp(false);

    // Otomatis tandai sudah dibaca via PATCH jika masih belum_dibaca
    if (item.status_baca === "belum_dibaca") {
      try {
        const res = await fetch("/api/admin/pesan", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: item.id, status_baca: "sudah_dibaca" }),
        });
        if (res.ok) {
          setDaftarPesan((prev) =>
            prev.map((p) =>
              p.id === item.id ? { ...p, status_baca: "sudah_dibaca" } : p
            )
          );
          setPesanTerpilih((prev) =>
            prev && prev.id === item.id
              ? { ...prev, status_baca: "sudah_dibaca" }
              : prev
          );
          setStatistik((prev) => ({
            ...prev,
            belum_dibaca: Math.max(0, prev.belum_dibaca - 1),
          }));
          kabariSidebar();
        }
      } catch {
        // Abaikan error minor saat auto-mark read
      }
    }
  }

  async function tanganiUbahStatus(statusBaru: StatusBacaPesan) {
    if (!pesanTerpilih) return;
    setSedangUbahStatus(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/pesan", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: pesanTerpilih.id, status_baca: statusBaru }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal mengubah status pesan.");
      }

      const statusLama = pesanTerpilih.status_baca;
      setDaftarPesan((prev) =>
        prev.map((p) =>
          p.id === pesanTerpilih.id ? { ...p, status_baca: statusBaru } : p
        )
      );
      setPesanTerpilih({ ...pesanTerpilih, status_baca: statusBaru });

      if (statusLama !== "belum_dibaca" && statusBaru === "belum_dibaca") {
        setStatistik((prev) => ({
          ...prev,
          belum_dibaca: prev.belum_dibaca + 1,
        }));
      } else if (
        statusLama === "belum_dibaca" &&
        statusBaru !== "belum_dibaca"
      ) {
        setStatistik((prev) => ({
          ...prev,
          belum_dibaca: Math.max(0, prev.belum_dibaca - 1),
        }));
      }
      kabariSidebar();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal mengubah status pesan."
      );
    } finally {
      setSedangUbahStatus(false);
    }
  }

  async function tanganiKirimBalasan(e: React.FormEvent) {
    e.preventDefault();
    if (!pesanTerpilih || !teksBalasan.trim()) return;
    setSedangSimpanBalasan(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/pesan", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: pesanTerpilih.id,
          balasan: teksBalasan.trim(),
          status_baca: "selesai",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal mengirim balasan.");
      }

      const sekarangIso = json.data?.dibalas_pada || new Date().toISOString();
      const diperbarui: ItemPesanAdmin = {
        ...pesanTerpilih,
        balasan: teksBalasan.trim(),
        dibalas_oleh_nama:
          json.data?.dibalas_oleh_nama || pesanTerpilih.dibalas_oleh_nama || "Admin",
        dibalas_pada: sekarangIso,
        status_baca: "selesai",
      };

      setPesanTerpilih(diperbarui);
      setDaftarPesan((prev) =>
        prev.map((p) => (p.id === diperbarui.id ? diperbarui : p))
      );
      setDrafBalasanMap((prev) => {
        const salinan = { ...prev };
        delete salinan[diperbarui.id];
        return salinan;
      });
      setNotifSukses("Balasan berhasil disimpan dan dikirim ke peserta.");
      kabariSidebar();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal mengirim balasan."
      );
    } finally {
      setSedangSimpanBalasan(false);
    }
  }

  async function tanganiHapusPesan() {
    if (!adalahAdmin || !pesanTerpilih) return;
    const konfirmasi = window.confirm(
      "Yakin ingin menghapus pesan ini secara permanen?"
    );
    if (!konfirmasi) return;

    setSedangHapus(true);
    try {
      const res = await fetch(`/api/admin/pesan?id=${pesanTerpilih.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal menghapus pesan.");
      }
      setPesanTerpilih(null);
      setNotifSukses("Pesan berhasil dihapus.");
      kabariSidebar();
      muatData();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal menghapus pesan."
      );
    } finally {
      setSedangHapus(false);
    }
  }

  const urlEksporCsv = (() => {
    const qs = new URLSearchParams();
    if (tabAktif === "pertanyaan" || tabAktif === "kritik_saran") {
      qs.set("kategori", tabAktif);
    } else if (tabAktif === "tanya_ustadz") {
      qs.set("sumber", "tanya_ustadz");
    }
    if (filterUjianId) qs.set("ujian_id", filterUjianId);
    if (filterStatus) qs.set("status_baca", filterStatus);
    return `/api/admin/pesan/ekspor?${qs.toString()}`;
  })();

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header */}
      <HeaderHalamanAdmin
        badge="Komunikasi"
        ikon={<MessageSquareText className="h-3 w-3" />}
        judul="Masukan & Pertanyaan"
        deskripsi="Balas pertanyaan peserta, masukan, serta Tanya Ustadz."
        aksi={
          <div className="grid grid-cols-2 sm:flex items-center gap-2">
            <button
              type="button"
              onClick={() => muatData(false)}
              disabled={sedangMuat}
              className="inline-flex min-h-[40px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${sedangMuat ? "animate-spin" : ""}`}
              />
              <span>Muat Ulang</span>
            </button>

            <a
              href={urlEksporCsv}
              className="inline-flex min-h-[40px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-500 transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Ekspor CSV</span>
            </a>
          </div>
        }
      />

      {/* Peringatan jika migrasi 0002 belum dijalankan */}
      {belumMigrasi && (
        <div className="rounded-2xl border border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 p-4 text-xs sm:text-sm text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Tabel pesan peserta belum tersedia di database.</p>
            <p className="mt-0.5 opacity-90">
              Klik tombol <strong>Perbarui Database</strong> pada banner migrasi di bagian atas halaman ini untuk menerapkan migrasi terbaru.
            </p>
          </div>
        </div>
      )}

      {/* Saklar Floating Tanya Ustadz (Khusus Admin) */}
      {adalahAdmin && !belumMigrasi && (
        <div className="glass-card rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white shadow-sm">
              <MessageCircleQuestion className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Tombol Melayang &ldquo;Tanya Ustadz&rdquo; (Khusus Peserta)
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Munculkan ikon melayang di kanan bawah di atas navbar khusus bagi peserta non-admin untuk mengirim pertanyaan langsung kapan saja.
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={tanyaUstadzAktif}
            disabled={sedangUbahTanyaUstadz}
            onClick={tanganiToggleTanyaUstadz}
            className="inline-flex items-center gap-2.5 self-start sm:self-center shrink-0 cursor-pointer disabled:opacity-60"
          >
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
              {tanyaUstadzAktif ? "Aktif" : "Nonaktif"}
            </span>
            <span
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                tanyaUstadzAktif
                  ? "bg-blue-600"
                  : "bg-slate-300 dark:bg-slate-600"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                  tanyaUstadzAktif ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </span>
          </button>
        </div>
      )}

      {/* Floating Toast Notifikasi */}
      <ToastNotifikasi
        pesanSukses={notifSukses}
        pesanError={errorMsg}
        onTutup={() => {
          setNotifSukses(null);
          setErrorMsg(null);
        }}
      />

      {/* Stat Cards 3 Kolom Ringkas */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <div className="glass-card rounded-2xl p-3.5 sm:p-4 border border-slate-200/80 dark:border-white/[0.08]">
          <p className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Belum Dibaca
          </p>
          <p className="mt-1 text-xl sm:text-2xl font-black text-blue-600 dark:text-blue-400 tabular-nums">
            {statistik.belum_dibaca}
          </p>
        </div>
        <div className="glass-card rounded-2xl p-3.5 sm:p-4 border border-slate-200/80 dark:border-white/[0.08]">
          <p className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Pertanyaan
          </p>
          <p className="mt-1 text-xl sm:text-2xl font-black text-slate-900 dark:text-white tabular-nums">
            {statistik.pertanyaan}
          </p>
        </div>
        <div className="glass-card rounded-2xl p-3.5 sm:p-4 border border-slate-200/80 dark:border-white/[0.08]">
          <p className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Masukan
          </p>
          <p className="mt-1 text-xl sm:text-2xl font-black text-amber-600 dark:text-amber-400 tabular-nums">
            {statistik.kritik_saran}
          </p>
        </div>
      </div>

      {/* Tabs + Filter */}
      <div className="glass-card rounded-2xl p-3.5 sm:p-4 border border-slate-200/80 dark:border-white/[0.08] space-y-3">
        {/* Tabs Pemisah Tegas */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {[
            { id: "semua" as const, label: `Semua (${statistik.total})` },
            {
              id: "pertanyaan" as const,
              label: `Pertanyaan (${statistik.pertanyaan})`,
            },
            {
              id: "kritik_saran" as const,
              label: `Masukan (${statistik.kritik_saran})`,
            },
            {
              id: "tanya_ustadz" as const,
              label: `Tanya Ustadz (${statistik.tanya_ustadz})`,
            },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTabAktif(t.id)}
              className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${
                tabAktif === t.id
                  ? "bg-blue-600 text-white shadow-sm"
                  : "bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Baris Filter Ringkas */}
        <div className="grid gap-2.5 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={kataCari}
              onChange={(e) => setKataCari(e.target.value)}
              placeholder="Cari isi pesan atau judul ujian..."
              className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 pl-9 pr-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
            />
          </div>

          <select
            value={filterUjianId}
            onChange={(e) => setFilterUjianId(e.target.value)}
            className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 px-3 py-2 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 focus:border-blue-500 focus:outline-none"
          >
            <option value="">Semua Ujian</option>
            {daftarUjian.map((u) => (
              <option key={u.id} value={u.id}>
                {u.judul}
              </option>
            ))}
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 px-3 py-2 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 focus:border-blue-500 focus:outline-none"
          >
            <option value="">Semua Status</option>
            <option value="belum_dibaca">Belum Dibaca</option>
            <option value="sudah_dibaca">Sudah Dibaca</option>
            <option value="selesai">Selesai / Dibalas</option>
          </select>
        </div>
      </div>

      {/* Daftar Pesan */}
      {sedangMuat ? (
        <div className="glass-card rounded-2xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          Memuat daftar pesan...
        </div>
      ) : daftarPesan.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center space-y-2 border border-slate-200/80 dark:border-white/[0.08]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400">
            <MessageSquareText className="h-6 w-6" />
          </div>
          <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
            Belum ada pesan yang sesuai filter
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Pesan dari peserta pasca-ujian maupun tombol Tanya Ustadz akan masuk di sini.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {daftarPesan.map((item) => {
            const belumDibaca = item.status_baca === "belum_dibaca";
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => bukaDetailPesan(item)}
                className={`w-full text-left glass-card rounded-2xl p-4 transition-all hover:border-blue-400 dark:hover:border-blue-500/70 cursor-pointer border ${
                  belumDibaca
                    ? "border-blue-300/90 dark:border-blue-700/70 bg-blue-50/40 dark:bg-blue-950/20"
                    : "border-slate-200/80 dark:border-white/[0.08]"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {belumDibaca && (
                        <span
                          title="Belum dibaca"
                          className="h-2.5 w-2.5 rounded-full bg-blue-600 shrink-0"
                        />
                      )}

                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          item.kategori === "pertanyaan"
                            ? "bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/60"
                            : "bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60"
                        }`}
                      >
                        {item.kategori === "pertanyaan" ? (
                          <HelpCircle className="h-3 w-3" />
                        ) : (
                          <MessageSquareText className="h-3 w-3" />
                        )}
                        {item.kategori === "pertanyaan"
                          ? "Pertanyaan"
                          : "Masukan"}
                      </span>

                      {item.sumber === "tanya_ustadz" && (
                        <span className="rounded-full bg-violet-50 dark:bg-violet-950/70 px-2.5 py-0.5 text-[10px] font-bold text-violet-700 dark:text-violet-300 border border-violet-200/80 dark:border-violet-800/60">
                          Tanya Ustadz
                        </span>
                      )}

                      {item.anonim && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 dark:bg-indigo-950/70 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                          <EyeOff className="h-2.5 w-2.5" />
                          Anonim
                        </span>
                      )}

                      {item.balasan && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/70 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                          <CheckCheck className="h-3 w-3 shrink-0" />
                          <span>
                            {item.dibalas_oleh_nama
                              ? `Dibalas oleh ${item.dibalas_oleh_nama}`
                              : "Dibalas"}
                          </span>
                        </span>
                      )}
                    </div>

                    <p
                      className={`text-sm line-clamp-2 leading-relaxed ${
                        belumDibaca
                          ? "font-bold text-slate-900 dark:text-white"
                          : "font-medium text-slate-700 dark:text-slate-200"
                      }`}
                    >
                      {item.isi}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {item.pengirim_label}
                      </span>
                      <span>•</span>
                      <span className="truncate max-w-[240px]">
                        {item.judul_ujian}
                        {item.timestamp_detik !== null &&
                        item.timestamp_detik !== undefined
                          ? ` • ${formatMenitDetik(item.timestamp_detik)}`
                          : ""}
                      </span>
                      <span>•</span>
                      <span>{formatWaktu(item.created_at)}</span>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Modal Detail & Balasan */}
      {pesanTerpilih && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div
            onClick={tutupModalPesan}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Detail Pesan Peserta"
            className={`relative z-10 w-full sm:max-w-2xl flex flex-col bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-white/10 shadow-2xl overflow-hidden ${
              pesanTerpilih.materi_id
                ? "h-[100dvh] sm:h-auto sm:max-h-[90dvh] rounded-none sm:rounded-3xl"
                : "max-h-[90dvh] rounded-t-3xl sm:rounded-3xl"
            }`}
          >
            {/* Header Modal */}
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200/80 dark:border-slate-800">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      pesanTerpilih.kategori === "pertanyaan"
                        ? "bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300"
                        : "bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300"
                    }`}
                  >
                    {pesanTerpilih.kategori === "pertanyaan"
                      ? "Pertanyaan"
                      : "Masukan"}
                  </span>
                  {pesanTerpilih.sumber === "tanya_ustadz" && (
                    <span className="rounded-full bg-violet-50 dark:bg-violet-950/70 px-2.5 py-0.5 text-[11px] font-bold text-violet-700 dark:text-violet-300">
                      Tanya Ustadz
                    </span>
                  )}
                  {pesanTerpilih.anonim && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 dark:bg-indigo-950/70 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                      <EyeOff className="h-3 w-3" />
                      Anonim
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
                  {pesanTerpilih.judul_ujian}
                  {pesanTerpilih.timestamp_detik !== null &&
                  pesanTerpilih.timestamp_detik !== undefined
                    ? ` • ${formatMenitDetik(pesanTerpilih.timestamp_detik)}`
                    : ""}{" "}
                  • {formatWaktu(pesanTerpilih.created_at)}
                </p>
              </div>
              <button
                type="button"
                onClick={tutupModalPesan}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Body Modal */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Pemutar Pop-up Konteks Materi Tanya Ustadz */}
              {pesanTerpilih.materi_id && (
                <div className="rounded-2xl border border-violet-200/80 dark:border-violet-900/50 bg-violet-50/40 dark:bg-violet-950/20 p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {pesanTerpilih.materi_detail?.jenis_media === "audio" ? (
                        <Headphones className="h-4 w-4 shrink-0 text-violet-600 dark:text-violet-400" />
                      ) : (
                        <Video className="h-4 w-4 shrink-0 text-violet-600 dark:text-violet-400" />
                      )}
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {pesanTerpilih.materi_detail?.judul ||
                          pesanTerpilih.judul_materi_snapshot ||
                          "Materi Terkait"}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {pesanTerpilih.timestamp_detik !== null &&
                        pesanTerpilih.timestamp_detik !== undefined &&
                        pesanTerpilih.materi_detail &&
                        pesanTerpilih.materi_detail.jenis_media !== "teks" && (
                          <button
                            type="button"
                            onClick={() => {
                              const target = pesanTerpilih.timestamp_detik ?? 0;
                              if (
                                pesanTerpilih.materi_detail?.jenis_media ===
                                  "audio" &&
                                audioPopUpRef.current
                              ) {
                                audioPopUpRef.current.currentTime = target;
                                void audioPopUpRef.current.play();
                              } else {
                                setDetikPutarPopUp(target);
                                setKunciPutarPopUp((k) => k + 1);
                              }
                            }}
                            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-violet-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-violet-500 cursor-pointer"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>
                              Ulangi dari{" "}
                              {formatMenitDetik(pesanTerpilih.timestamp_detik)}
                            </span>
                          </button>
                        )}
                      <Link
                        href={`/materi/${pesanTerpilih.materi_id}${
                          pesanTerpilih.timestamp_detik !== null &&
                          pesanTerpilih.timestamp_detik !== undefined
                            ? `?t=${pesanTerpilih.timestamp_detik}`
                            : ""
                        }`}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
                      >
                        <ExternalLink className="h-3 w-3" />
                        <span>Buka halaman materi</span>
                      </Link>
                    </div>
                  </div>

                  {!pesanTerpilih.materi_detail || errorMediaPopUp ? (
                    <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>
                        Media materi tidak tersedia, telah dihapus, atau bersifat privat.
                      </span>
                    </div>
                  ) : pesanTerpilih.materi_detail.jenis_media === "video" &&
                    pesanTerpilih.materi_detail.youtube_video_id ? (
                    <div className="aspect-video w-full overflow-hidden rounded-xl bg-slate-950">
                      <iframe
                        key={`${pesanTerpilih.id}-${kunciPutarPopUp}`}
                        src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(
                          pesanTerpilih.materi_detail.youtube_video_id
                        )}?start=${detikPutarPopUp}&rel=0&modestbranding=1`}
                        title={pesanTerpilih.materi_detail.judul}
                        className="h-full w-full"
                        allow="autoplay; encrypted-media; picture-in-picture"
                        allowFullScreen
                        onError={() => setErrorMediaPopUp(true)}
                      />
                    </div>
                  ) : pesanTerpilih.materi_detail.jenis_media === "audio" &&
                    pesanTerpilih.materi_detail.audio_path ? (
                    <audio
                      ref={audioPopUpRef}
                      controls
                      src={`/api/materi/${pesanTerpilih.materi_detail.id}/audio`}
                      className="w-full"
                      onLoadedMetadata={(e) => {
                        if (detikPutarPopUp > 0) {
                          e.currentTarget.currentTime = detikPutarPopUp;
                        }
                      }}
                      onError={() => setErrorMediaPopUp(true)}
                    />
                  ) : null}

                  {(() => {
                    const cuplikan = ambilCuplikanTranskrip(
                      pesanTerpilih.materi_detail?.transkrip,
                      pesanTerpilih.timestamp_detik
                    );
                    if (cuplikan.length === 0) return null;
                    return (
                      <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/60 p-2.5 space-y-1">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Cuplikan Transkrip Sekitar Menit Ini
                        </p>
                        <div className="space-y-1 max-h-24 overflow-y-auto text-[11px] text-slate-600 dark:text-slate-300">
                          {cuplikan.map((b, i) => (
                            <p key={i} className="leading-relaxed">
                              {b}
                            </p>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}
              {/* Info Pengirim sesuai Privasi & Peran */}
              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    {pesanTerpilih.pengirim_label}
                  </span>
                  {adalahAdmin &&
                    !pesanTerpilih.anonim &&
                    pesanTerpilih.nilai !== null && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                        <Award className="h-3 w-3" />
                        Nilai: {pesanTerpilih.nilai}
                      </span>
                    )}
                </div>

                {pesanTerpilih.anonim ? (
                  <p className="text-[11px] text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
                    <EyeOff className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Identitas disembunyikan (Anonim). Balasan Anda di bawah tetap akan tampil di akun peserta tersebut.
                    </span>
                  </p>
                ) : !adalahAdmin ? (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Identitas detail peserta disembunyikan untuk peran Editor Soal.
                    </span>
                  </p>
                ) : (
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
                    {pesanTerpilih.email_peserta && (
                      <span className="inline-flex items-center gap-1">
                        <Mail className="h-3.5 w-3.5 text-slate-400" />
                        {pesanTerpilih.email_peserta}
                      </span>
                    )}
                    {pesanTerpilih.whatsapp_peserta && (
                      <a
                        href={buatTautanWhatsApp(
                          pesanTerpilih.whatsapp_peserta,
                          `Assalamu'alaikum ${pesanTerpilih.pengirim_label}, menanggapi pesan Anda terkait "${pesanTerpilih.judul_ujian}": `
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors"
                      >
                        <Phone className="h-3 w-3" />
                        Hubungi via WhatsApp
                      </a>
                    )}
                  </div>
                )}
              </div>

              {/* Isi Pesan */}
              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-950/50 p-4">
                <p className="text-sm text-slate-900 dark:text-slate-100 whitespace-pre-wrap leading-relaxed">
                  {pesanTerpilih.isi}
                </p>
              </div>

              {/* Form Balasan In-App */}
              <form onSubmit={tanganiKirimBalasan} className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Balasan In-App untuk Peserta
                  </label>
                  {pesanTerpilih.dibalas_pada && (
                    <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                      Dibalas {formatWaktu(pesanTerpilih.dibalas_pada)}
                    </span>
                  )}
                </div>
                <textarea
                  rows={4}
                  maxLength={2000}
                  value={teksBalasan}
                  onChange={(e) => {
                    const nilai = e.target.value;
                    setTeksBalasan(nilai);
                    if (pesanTerpilih) {
                      setDrafBalasanMap((prev) => ({
                        ...prev,
                        [pesanTerpilih.id]: nilai,
                      }));
                    }
                  }}
                  placeholder="Tulis jawaban atau tanggapan Anda di sini... Peserta akan langsung melihat balasan ini di aplikasi (termasuk untuk pesan anonim)."
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 px-4 py-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none resize-none"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    {teksBalasan.length}/2000
                  </span>
                  <button
                    type="submit"
                    disabled={sedangSimpanBalasan || !teksBalasan.trim()}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-blue-600/25 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-50 cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>
                      {sedangSimpanBalasan
                        ? "Menyimpan..."
                        : pesanTerpilih.balasan
                        ? "Perbarui Balasan"
                        : "Kirim Balasan"}
                    </span>
                  </button>
                </div>
              </form>
            </div>

            {/* Footer Modal */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/90">
              <div className="flex items-center gap-2">
                {pesanTerpilih.status_baca !== "selesai" ? (
                  <button
                    type="button"
                    disabled={sedangUbahStatus}
                    onClick={() => tanganiUbahStatus("selesai")}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 px-3 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Tandai Selesai</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={sedangUbahStatus}
                    onClick={() => tanganiUbahStatus("belum_dibaca")}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 cursor-pointer"
                  >
                    <Clock className="h-3.5 w-3.5" />
                    <span>Tandai Belum Dibaca</span>
                  </button>
                )}
              </div>

              {adalahAdmin && (
                <button
                  type="button"
                  disabled={sedangHapus}
                  onClick={tanganiHapusPesan}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 px-3 py-1.5 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-100 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{sedangHapus ? "Menghapus..." : "Hapus"}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
