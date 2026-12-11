"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  Calendar,
  ChevronDown,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Megaphone,
  Pin,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  User,
  Pencil,
  X,
} from "lucide-react";
import ToastNotifikasi from "@/components/ToastNotifikasi";
import HeaderHalamanAdmin from "@/components/HeaderHalamanAdmin";
import EditorTeksPengumuman from "@/components/EditorTeksPengumuman";
import {
  INFO_KATEGORI_PENGUMUMAN,
  formatTanggalWib,
  hitungLabelCountdownKegiatan,
  keNilaiDatetimeLocal,
  statusTampilPengumuman,
} from "@/lib/pengumuman-ui";
import type {
  FrekuensiPopupPengumuman,
  KategoriPengumuman,
  Pengumuman,
  TipePengumuman,
} from "@/types/database";

const PILIHAN_HARI_PENGINGAT = [
  { hari: 7, label: "H-7" },
  { hari: 3, label: "H-3" },
  { hari: 2, label: "H-2" },
  { hari: 1, label: "H-1 (Besok)" },
  { hari: 0, label: "Hari-H" },
];

async function kompresPosterKeJpeg(file: File): Promise<File> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("File bukan gambar yang valid."));
    el.src = dataUrl;
  });

  const maksSisi = 1080;
  const skala = Math.min(1, maksSisi / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * skala));
  const h = Math.max(1, Math.round(img.height * skala));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Browser tidak mendukung kompresi gambar.");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);

  for (const q of [0.86, 0.75, 0.62]) {
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", q)
    );
    if (blob && blob.size <= 420 * 1024) {
      return new File([blob], "poster.jpg", { type: "image/jpeg" });
    }
  }

  const fallbackBlob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/jpeg", 0.5)
  );
  if (!fallbackBlob || fallbackBlob.size > 450 * 1024) {
    throw new Error("Ukuran poster terlalu besar setelah kompresi (maks 450 KB).");
  }
  return new File([fallbackBlob], "poster.jpg", { type: "image/jpeg" });
}

export default function KelolaPengumumanAdmin() {
  const [daftar, setDaftar] = useState<Pengumuman[]>([]);
  const [sedangMuat, setSedangMuat] = useState(true);
  const [pesanSukses, setPesanSukses] = useState<string | null>(null);
  const [pesanError, setPesanError] = useState<string | null>(null);

  // State modal form
  const [modalTerbuka, setModalTerbuka] = useState(false);
  const [idEdit, setIdEdit] = useState<string | null>(null);
  const [tipe, setTipe] = useState<TipePengumuman>("biasa");
  const [kategori, setKategori] = useState<KategoriPengumuman>("himbauan");
  const [judul, setJudul] = useState("");
  const [isiHtml, setIsiHtml] = useState("");
  const [gambarUrl, setGambarUrl] = useState<string | null>(null);
  const [gambarPath, setGambarPath] = useState<string | null>(null);
  const [sedangUnggah, setSedangUnggah] = useState(false);
  const [tautanLabel, setTautanLabel] = useState("");
  const [tautanUrl, setTautanUrl] = useState("");
  const [waktuKegiatan, setWaktuKegiatan] = useState("");
  const [lokasiKegiatan, setLokasiKegiatan] = useState("");
  const [pengingatAktif, setPengingatAktif] = useState(false);
  const [pengingatHari, setPengingatHari] = useState<number[]>([3, 1, 0]);
  const [hariKustomInput, setHariKustomInput] = useState("");
  const [disematkan, setDisematkan] = useState(false);
  const [tampilkanPopup, setTampilkanPopup] = useState(false);
  const [frekuensiPopup, setFrekuensiPopup] =
    useState<FrekuensiPopupPengumuman>("sekali");
  const [aktif, setAktif] = useState(true);
  const [mulaiTayang, setMulaiTayang] = useState("");
  const [berakhirPada, setBerakhirPada] = useState("");
  const [kirimPush, setKirimPush] = useState(false);
  const [sedangSimpan, setSedangSimpan] = useState(false);

  // State konfirmasi hapus, opsi tambahan, & mount portal
  const [hapusTarget, setHapusTarget] = useState<Pengumuman | null>(null);
  const [sedangHapus, setSedangHapus] = useState(false);
  const [terpasangClient, setTerpasangClient] = useState(false);
  const [opsiLanjutanTerbuka, setOpsiLanjutanTerbuka] = useState(false);
  const [drafDipulihkan, setDrafDipulihkan] = useState(false);
  const [kunciEditor, setKunciEditor] = useState(0);

  const KUNCI_DRAF_LOKAL = "arkana_draf_pengumuman_v1";

  const adaIsianDraf = Boolean(
    judul.trim() ||
      isiHtml.replace(/<[^>]*>/g, "").trim() ||
      gambarUrl ||
      lokasiKegiatan.trim() ||
      tautanUrl.trim()
  );

  const hapusDrafLokal = useCallback(() => {
    try {
      window.localStorage.removeItem(KUNCI_DRAF_LOKAL);
    } catch {
      // Abaikan
    }
  }, []);

  useEffect(() => {
    setTerpasangClient(true);
  }, []);

  // Auto-save draf lokal khusus mode Buat Baru
  useEffect(() => {
    if (!modalTerbuka || idEdit) return;
    if (!adaIsianDraf) {
      hapusDrafLokal();
      return;
    }
    try {
      window.localStorage.setItem(
        KUNCI_DRAF_LOKAL,
        JSON.stringify({
          tipe,
          kategori,
          judul,
          isiHtml,
          gambarUrl,
          gambarPath,
          tautanLabel,
          tautanUrl,
          waktuKegiatan,
          lokasiKegiatan,
          pengingatAktif,
          pengingatHari,
          disematkan,
          tampilkanPopup,
          frekuensiPopup,
          aktif,
          mulaiTayang,
          berakhirPada,
          kirimPush,
        })
      );
    } catch {
      // Abaikan
    }
  }, [
    modalTerbuka,
    idEdit,
    adaIsianDraf,
    hapusDrafLokal,
    tipe,
    kategori,
    judul,
    isiHtml,
    gambarUrl,
    gambarPath,
    tautanLabel,
    tautanUrl,
    waktuKegiatan,
    lokasiKegiatan,
    pengingatAktif,
    pengingatHari,
    disematkan,
    tampilkanPopup,
    frekuensiPopup,
    aktif,
    mulaiTayang,
    berakhirPada,
    kirimPush,
  ]);

  // Tangkap tombol Back HP saat modal terbuka agar menutup modal dengan aman (bukan keluar halaman)
  useEffect(() => {
    if (!modalTerbuka) return;
    const stateSekarang =
      window.history.state && typeof window.history.state === "object"
        ? (window.history.state as Record<string, unknown>)
        : {};
    if (!stateSekarang.__arkanaModalPengumuman) {
      window.history.pushState(
        { ...stateSekarang, __arkanaModalPengumuman: true },
        "",
        window.location.href
      );
    }

    const tanganiPopState = () => {
      setModalTerbuka(false);
    };

    window.addEventListener("popstate", tanganiPopState);
    return () => {
      window.removeEventListener("popstate", tanganiPopState);
    };
  }, [modalTerbuka]);

  const tutupModalAman = () => {
    if (sedangSimpan) return;
    setModalTerbuka(false);
    const st =
      window.history.state && typeof window.history.state === "object"
        ? (window.history.state as Record<string, unknown>)
        : null;
    if (st?.__arkanaModalPengumuman) {
      window.history.back();
    }
  };

  const muatData = useCallback(async () => {
    setSedangMuat(true);
    try {
      const res = await fetch("/api/admin/pengumuman", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memuat pengumuman.");
      setDaftar(data.pengumuman || []);
    } catch (err: unknown) {
      setPesanError(
        err instanceof Error ? err.message : "Gagal memuat data pengumuman."
      );
    } finally {
      setSedangMuat(false);
    }
  }, []);

  useEffect(() => {
    muatData();
  }, [muatData]);

  const resetFormKosong = (tipeAwal: TipePengumuman = "biasa") => {
    setIdEdit(null);
    setTipe(tipeAwal);
    setKategori(tipeAwal === "kegiatan" ? "kajian" : "himbauan");
    setJudul("");
    setIsiHtml("");
    setGambarUrl(null);
    setGambarPath(null);
    setTautanLabel("");
    setTautanUrl("");
    setWaktuKegiatan("");
    setLokasiKegiatan("");
    setPengingatAktif(tipeAwal === "kegiatan");
    setPengingatHari([3, 1, 0]);
    setDisematkan(false);
    setTampilkanPopup(false);
    setFrekuensiPopup("sekali");
    setAktif(true);
    setMulaiTayang("");
    setBerakhirPada("");
    setKirimPush(false);
    setOpsiLanjutanTerbuka(false);
    setDrafDipulihkan(false);
    setKunciEditor((k) => k + 1);
  };

  const bukaFormBaru = (tipeAwal: TipePengumuman = "biasa") => {
    resetFormKosong(tipeAwal);
    try {
      const raw = window.localStorage.getItem(KUNCI_DRAF_LOKAL);
      if (raw) {
        const draf = JSON.parse(raw) as Record<string, unknown>;
        if (draf && typeof draf === "object") {
          if (draf.tipe === "biasa" || draf.tipe === "kegiatan") setTipe(draf.tipe);
          if (typeof draf.kategori === "string") setKategori(draf.kategori as KategoriPengumuman);
          if (typeof draf.judul === "string") setJudul(draf.judul);
          if (typeof draf.isiHtml === "string") setIsiHtml(draf.isiHtml);
          if (typeof draf.gambarUrl === "string") setGambarUrl(draf.gambarUrl);
          if (typeof draf.gambarPath === "string") setGambarPath(draf.gambarPath);
          if (typeof draf.tautanLabel === "string") setTautanLabel(draf.tautanLabel);
          if (typeof draf.tautanUrl === "string") setTautanUrl(draf.tautanUrl);
          if (typeof draf.waktuKegiatan === "string") setWaktuKegiatan(draf.waktuKegiatan);
          if (typeof draf.lokasiKegiatan === "string") setLokasiKegiatan(draf.lokasiKegiatan);
          if (typeof draf.pengingatAktif === "boolean") setPengingatAktif(draf.pengingatAktif);
          if (Array.isArray(draf.pengingatHari)) setPengingatHari(draf.pengingatHari as number[]);
          if (typeof draf.disematkan === "boolean") setDisematkan(draf.disematkan);
          if (typeof draf.tampilkanPopup === "boolean") setTampilkanPopup(draf.tampilkanPopup);
          if (typeof draf.frekuensiPopup === "string")
            setFrekuensiPopup(draf.frekuensiPopup as FrekuensiPopupPengumuman);
          if (typeof draf.aktif === "boolean") setAktif(draf.aktif);
          if (typeof draf.mulaiTayang === "string") setMulaiTayang(draf.mulaiTayang);
          if (typeof draf.berakhirPada === "string") setBerakhirPada(draf.berakhirPada);
          if (typeof draf.kirimPush === "boolean") setKirimPush(draf.kirimPush);
          if (draf.tautanUrl || draf.mulaiTayang || draf.berakhirPada) {
            setOpsiLanjutanTerbuka(true);
          }
          setDrafDipulihkan(true);
          setKunciEditor((k) => k + 1);
        }
      }
    } catch {
      // Abaikan draf rusak
    }
    setModalTerbuka(true);
  };

  const bukaFormEdit = (item: Pengumuman) => {
    setIdEdit(item.id);
    setTipe(item.tipe);
    setKategori(item.kategori);
    setJudul(item.judul);
    setIsiHtml(item.isi_html);
    setGambarUrl(item.gambar_url);
    setGambarPath(item.gambar_path);
    setTautanLabel(item.tautan_label || "");
    setTautanUrl(item.tautan_url || "");
    setWaktuKegiatan(keNilaiDatetimeLocal(item.waktu_kegiatan));
    setLokasiKegiatan(item.lokasi_kegiatan || "");
    setPengingatAktif(Boolean(item.pengingat_aktif));
    setPengingatHari(
      Array.isArray(item.pengingat_hari_sebelum) &&
        item.pengingat_hari_sebelum.length > 0
        ? item.pengingat_hari_sebelum
        : [3, 1, 0]
    );
    setDisematkan(Boolean(item.disematkan));
    setTampilkanPopup(Boolean(item.tampilkan_popup));
    setFrekuensiPopup(item.frekuensi_popup || "sekali");
    setAktif(Boolean(item.aktif));
    setMulaiTayang(keNilaiDatetimeLocal(item.mulai_tayang));
    setBerakhirPada(keNilaiDatetimeLocal(item.berakhir_pada));
    setKirimPush(false);
    setDrafDipulihkan(false);
    setOpsiLanjutanTerbuka(
      Boolean(item.tautan_url || item.berakhir_pada || item.pengingat_aktif)
    );
    setKunciEditor((k) => k + 1);
    setModalTerbuka(true);
  };

  const tanganiUnggahPoster = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setPesanError("Poster harus berupa gambar (JPG, PNG, atau WebP).");
      e.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPesanError("Ukuran berkas poster maksimal 5 MB.");
      e.target.value = "";
      return;
    }

    setSedangUnggah(true);
    setPesanError(null);
    try {
      const fileTerkompresi = await kompresPosterKeJpeg(file);
      const fd = new FormData();
      fd.append("file", fileTerkompresi);

      const res = await fetch("/api/admin/pengumuman/gambar", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengunggah poster.");

      setGambarUrl(data.url);
      setGambarPath(data.path);
    } catch (err: unknown) {
      setPesanError(
        err instanceof Error ? err.message : "Gagal mengunggah poster."
      );
    } finally {
      setSedangUnggah(false);
      e.target.value = "";
    }
  };

  const toggleHariPengingat = (hari: number) => {
    setPengingatHari((prev) =>
      prev.includes(hari) ? prev.filter((h) => h !== hari) : [...prev, hari]
    );
  };

  const tambahHariKustom = () => {
    const angka = Number.parseInt(hariKustomInput, 10);
    if (!Number.isInteger(angka) || angka < 0 || angka > 30) {
      setPesanError("Hari pengingat kustom harus antara 0 sampai 30.");
      return;
    }
    setPengingatHari((prev) =>
      prev.includes(angka) ? prev : [...prev, angka]
    );
    setHariKustomInput("");
  };

  const tanganiSimpan = async (e: React.FormEvent) => {
    e.preventDefault();
    setPesanError(null);
    setPesanSukses(null);
    setSedangSimpan(true);

    try {
      const payload = {
        ...(idEdit ? { id: idEdit } : {}),
        tipe,
        kategori: tipe === "kegiatan" ? "kajian" : kategori,
        judul,
        isi_html: isiHtml,
        gambar_url: gambarUrl,
        gambar_path: gambarPath,
        tautan_label: tautanLabel.trim() || null,
        tautan_url: tautanUrl.trim() || null,
        waktu_kegiatan:
          tipe === "kegiatan" && waktuKegiatan
            ? new Date(waktuKegiatan).toISOString()
            : null,
        lokasi_kegiatan:
          tipe === "kegiatan" ? lokasiKegiatan.trim() || null : null,
        pengingat_aktif: tipe === "kegiatan" ? pengingatAktif : false,
        pengingat_hari_sebelum: tipe === "kegiatan" ? pengingatHari : [],
        disematkan,
        tampilkan_popup: tampilkanPopup,
        frekuensi_popup: frekuensiPopup,
        aktif,
        mulai_tayang: mulaiTayang
          ? new Date(mulaiTayang).toISOString()
          : new Date().toISOString(),
        berakhir_pada: berakhirPada
          ? new Date(berakhirPada).toISOString()
          : null,
        ...(!idEdit ? { kirim_push: kirimPush } : {}),
      };

      const res = await fetch("/api/admin/pengumuman", {
        method: idEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan pengumuman.");

      if (!idEdit) {
        hapusDrafLokal();
        setDrafDipulihkan(false);
      }
      setPesanSukses(data.pesan);
      tutupModalAman();
      muatData();
    } catch (err: unknown) {
      setPesanError(
        err instanceof Error ? err.message : "Gagal menyimpan pengumuman."
      );
    } finally {
      setSedangSimpan(false);
    }
  };

  const tanganiToggleCepat = async (
    item: Pengumuman,
    field: "aktif" | "disematkan"
  ) => {
    try {
      const res = await fetch("/api/admin/pengumuman", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: item.id,
          mode_toggle: true,
          [field]: !item[field],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memperbarui.");
      setPesanSukses(data.pesan);
      muatData();
    } catch (err: unknown) {
      setPesanError(err instanceof Error ? err.message : "Gagal memperbarui.");
    }
  };

  const tanganiHapus = async () => {
    if (!hapusTarget) return;
    setSedangHapus(true);
    try {
      const res = await fetch(
        `/api/admin/pengumuman?id=${encodeURIComponent(hapusTarget.id)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menghapus pengumuman.");
      setPesanSukses(data.pesan);
      setHapusTarget(null);
      muatData();
    } catch (err: unknown) {
      setPesanError(
        err instanceof Error ? err.message : "Gagal menghapus pengumuman."
      );
    } finally {
      setSedangHapus(false);
    }
  };

  return (
    <div className="space-y-6">
      <ToastNotifikasi
        pesanSukses={pesanSukses}
        pesanError={pesanError}
        onTutup={() => {
          setPesanSukses(null);
          setPesanError(null);
        }}
      />

      {/* Header */}
      <HeaderHalamanAdmin
        badge="Mading"
        ikon={<Megaphone className="h-3 w-3" />}
        judul="Pengumuman & Kegiatan"
        deskripsi="Kelola berita, poster kegiatan, popup, dan pengingat H-n."
        aksi={
          <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => bukaFormBaru("biasa")}
              className="inline-flex min-h-[42px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-2.5 sm:px-4 py-2 text-[11px] sm:text-sm font-bold text-white shadow-sm transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
            >
              <Megaphone className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
              <span>Buat Pengumuman</span>
            </button>
            <button
              type="button"
              onClick={() => bukaFormBaru("kegiatan")}
              className="inline-flex min-h-[42px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 px-2.5 sm:px-4 py-2 text-[11px] sm:text-sm font-bold text-emerald-700 dark:text-emerald-300 transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
            >
              <Calendar className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
              <span>Buat Kegiatan</span>
            </button>
          </div>
        }
      />

      {/* Daftar Pengumuman */}
      {sedangMuat ? (
        <div className="glass-card rounded-2xl p-10 text-center text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2 text-blue-600" />
          Memuat daftar pengumuman...
        </div>
      ) : daftar.length === 0 ? (
        <div className="glass-card rounded-3xl p-10 text-center space-y-3">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
            <Megaphone className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Belum Ada Pengumuman
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Mulai bagikan jadwal kajian, poster kegiatan, atau himbauan penting
            kepada seluruh peserta.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {daftar.map((item) => {
            const infoKat =
              INFO_KATEGORI_PENGUMUMAN[item.kategori] ||
              INFO_KATEGORI_PENGUMUMAN.himbauan;
            const status = statusTampilPengumuman(item);
            const countdown =
              item.tipe === "kegiatan"
                ? hitungLabelCountdownKegiatan(item.waktu_kegiatan)
                : null;

            return (
              <div
                key={item.id}
                className="glass-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row gap-4 justify-between transition-all"
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  {/* Thumbnail 1:1 */}
                  <div className="h-16 w-16 sm:h-20 sm:w-20 shrink-0 overflow-hidden rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                    {item.gambar_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.gambar_url}
                        alt={item.judul}
                        className="h-full w-full object-cover"
                      />
                    ) : item.tipe === "kegiatan" ? (
                      <Calendar className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Megaphone className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-bold ${status.kelas}`}
                      >
                        {status.label}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-bold ${infoKat.kelasBadge}`}
                      >
                        {infoKat.label}
                      </span>
                      {item.disematkan && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/60 px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                          <Pin className="h-3 w-3" />
                          Pin
                        </span>
                      )}
                      {item.tampilkan_popup && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800/60 px-2 py-0.5 text-[11px] font-bold text-purple-700 dark:text-purple-300">
                          <Sparkles className="h-3 w-3" />
                          Popup ({item.frekuensi_popup})
                        </span>
                      )}
                      {item.tipe === "kegiatan" && item.pengingat_aktif && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800/60 px-2 py-0.5 text-[11px] font-bold text-teal-700 dark:text-teal-300">
                          <Bell className="h-3 w-3" />
                          {item.pengingat_hari_sebelum
                            .map((h) => (h === 0 ? "H-0" : `H-${h}`))
                            .join(", ")}
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-snug">
                      {item.judul}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                      {item.isi_ringkas}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                      {item.tipe === "kegiatan" && item.waktu_kegiatan && (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                          <Calendar className="h-3 w-3" />
                          {formatTanggalWib(item.waktu_kegiatan, true)} WIB
                          {countdown ? ` (${countdown})` : ""}
                        </span>
                      )}
                      {item.lokasi_kegiatan && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {item.lokasi_kegiatan}
                        </span>
                      )}
                      {item.nama_pembuat && (
                        <span className="inline-flex items-center gap-1">
                          <User className="h-3 w-3" />
                          {item.nama_pembuat}
                        </span>
                      )}
                      {item.nama_pengedit && (
                        <span className="inline-flex items-center gap-1">
                          <Pencil className="h-3 w-3" />
                          {item.nama_pengedit}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Aksi */}
                <div className="flex flex-wrap sm:flex-col items-center sm:items-end justify-end gap-1.5 shrink-0">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => tanganiToggleCepat(item, "disematkan")}
                      title={item.disematkan ? "Lepas Pin" : "Sematkan di atas"}
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                        item.disematkan
                          ? "border-amber-300 bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-300"
                          : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:text-amber-600"
                      }`}
                    >
                      <Pin className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => tanganiToggleCepat(item, "aktif")}
                      title={item.aktif ? "Nonaktifkan" : "Aktifkan"}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-blue-400 cursor-pointer"
                    >
                      {item.aktif ? (
                        <Eye className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5 text-slate-400" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => bukaFormEdit(item)}
                      className="inline-flex h-8 items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-blue-400 hover:text-blue-600 cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setHapusTarget(item)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 cursor-pointer"
                      title="Hapus"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <a
                    href={`/pengumuman/${item.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    <span>Lihat Halaman</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Tambah / Edit Pengumuman (Portal + Slide-up + Sticky Top Bar Pola B) */}
      {terpasangClient &&
        createPortal(
          <AnimatePresence>
            {modalTerbuka && (
              <motion.div
                key="backdrop-modal-pengumuman"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22, ease: "easeOut" }}
                className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm sm:p-4"
                onClick={() => {
                  // Tahan tap luar bila pengguna sudah mulai mengetik agar tidak tak sengaja tertutup
                  if (!sedangSimpan && !adaIsianDraf) tutupModalAman();
                }}
              >
                <motion.div
                  key="sheet-modal-pengumuman"
                  initial={{ y: "100%", opacity: 0.6 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: "100%", opacity: 0 }}
                  transition={{
                    type: "spring",
                    damping: 32,
                    stiffness: 360,
                    mass: 0.85,
                  }}
                  className="w-full max-w-2xl max-h-[92dvh] flex flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl"
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Sticky Top Action Bar (Pola B: Batal | Judul | Terbitkan) */}
                  <div className="shrink-0 border-b border-slate-100 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-4 sm:px-5 pt-2.5 pb-3">
                    <div
                      aria-hidden="true"
                      className="sm:hidden mx-auto mb-2 h-1.5 w-11 rounded-full bg-slate-300/90 dark:bg-slate-700"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={sedangSimpan}
                        onClick={tutupModalAman}
                        className="min-h-[36px] rounded-xl px-2.5 py-1.5 text-xs sm:text-sm font-semibold text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-white transition-colors cursor-pointer"
                      >
                        Batal
                      </button>

                      <div className="text-center min-w-0">
                        <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                          {idEdit ? "Edit Pengumuman" : "Buat Pengumuman"}
                        </h2>
                        {!idEdit && adaIsianDraf && (
                          <p className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                            Draf tersimpan otomatis
                          </p>
                        )}
                      </div>

                      <button
                        type="submit"
                        form="form-pengumuman-admin"
                        disabled={sedangSimpan || sedangUnggah}
                        className="min-h-[36px] inline-flex items-center gap-1.5 rounded-full bg-blue-600 hover:bg-blue-700 px-4 py-1.5 text-xs sm:text-sm font-bold text-white shadow-sm transition-all active:scale-[0.97] cursor-pointer disabled:opacity-60"
                      >
                        {sedangSimpan && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        )}
                        <span>{idEdit ? "Simpan" : "Terbitkan"}</span>
                      </button>
                    </div>
                  </div>

                  {/* Area Isian yang Bisa Di-Scroll */}
                  <form
                    id="form-pengumuman-admin"
                    onSubmit={tanganiSimpan}
                    className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 pb-8 space-y-3.5"
                  >
                    {/* Banner Draf Dipulihkan */}
                    {!idEdit && drafDipulihkan && (
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/80 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                        <span>Draf sebelumnya dipulihkan.</span>
                        <button
                          type="button"
                          onClick={() => {
                            hapusDrafLokal();
                            resetFormKosong(tipe);
                          }}
                          className="inline-flex items-center gap-1 font-bold text-amber-900 dark:text-amber-200 hover:underline cursor-pointer shrink-0"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Reset</span>
                        </button>
                      </div>
                    )}

                    {/* Tipe (Biasa | Kegiatan) + Kategori */}
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                      <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 sm:w-56 shrink-0">
                        <button
                          type="button"
                          onClick={() => setTipe("biasa")}
                          className={`py-1.5 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                            tipe === "biasa"
                              ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs"
                              : "text-slate-600 dark:text-slate-400"
                          }`}
                        >
                          Biasa
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTipe("kegiatan");
                            setKategori("kajian");
                          }}
                          className={`py-1.5 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                            tipe === "kegiatan"
                              ? "bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs"
                              : "text-slate-600 dark:text-slate-400"
                          }`}
                        >
                          Kegiatan
                        </button>
                      </div>

                      {tipe === "biasa" && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(["himbauan", "berita", "penting"] as const).map((kat) => (
                            <button
                              key={kat}
                              type="button"
                              onClick={() => setKategori(kat)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                                kategori === kat
                                  ? "bg-blue-600 border-blue-600 text-white"
                                  : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                              }`}
                            >
                              {INFO_KATEGORI_PENGUMUMAN[kat].label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Waktu & Lokasi (khusus Kegiatan — 2 kolom ringkas) */}
                    {tipe === "kegiatan" && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-2xl border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/40 dark:bg-emerald-950/20 p-3">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
                            Waktu <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="datetime-local"
                            required
                            value={waktuKegiatan}
                            onChange={(e) => setWaktuKegiatan(e.target.value)}
                            className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs text-slate-900 dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
                            Lokasi
                          </label>
                          <input
                            type="text"
                            value={lokasiKegiatan}
                            onChange={(e) => setLokasiKegiatan(e.target.value)}
                            placeholder="Masjid / Zoom"
                            className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs text-slate-900 dark:text-white"
                          />
                        </div>
                      </div>
                    )}

                    {/* Judul */}
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Judul <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={140}
                        value={judul}
                        onChange={(e) => setJudul(e.target.value)}
                        placeholder="Judul pengumuman atau kegiatan"
                        className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm text-slate-900 dark:text-white"
                      />
                    </div>

                    {/* WYSIWYG Isi */}
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Isi <span className="text-rose-500">*</span>
                      </label>
                      <EditorTeksPengumuman
                        key={kunciEditor}
                        nilaiAwal={isiHtml}
                        onChange={setIsiHtml}
                      />
                    </div>

                    {/* Poster Ringkas 1 Baris */}
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 px-3 py-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center">
                          {gambarUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={gambarUrl}
                              alt="Poster"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <ImageIcon className="h-4 w-4 text-slate-400" />
                          )}
                        </div>
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-200 truncate">
                          Poster (1:1 / 4:5)
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <label className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-3 py-1 text-xs font-bold text-white cursor-pointer">
                          {sedangUnggah ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Upload className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {sedangUnggah
                              ? "Unggah..."
                              : gambarUrl
                              ? "Ganti"
                              : "Unggah"}
                          </span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            disabled={sedangUnggah}
                            onChange={tanganiUnggahPoster}
                            className="hidden"
                          />
                        </label>
                        {gambarUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              setGambarUrl(null);
                              setGambarPath(null);
                            }}
                            aria-label="Hapus poster"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 4 Chip Toggle Ringkas */}
                    <div className="space-y-2 pt-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setDisematkan((v) => !v)}
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold border transition-colors cursor-pointer ${
                            disematkan
                              ? "bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300"
                              : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          <Pin className="h-3.5 w-3.5" />
                          <span>Pin</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setAktif((v) => !v)}
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold border transition-colors cursor-pointer ${
                            aktif
                              ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300"
                              : "border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400"
                          }`}
                        >
                          {aktif ? (
                            <Eye className="h-3.5 w-3.5" />
                          ) : (
                            <EyeOff className="h-3.5 w-3.5" />
                          )}
                          <span>Aktif</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setTampilkanPopup((v) => !v)}
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold border transition-colors cursor-pointer ${
                            tampilkanPopup
                              ? "bg-indigo-50 dark:bg-indigo-950/50 border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300"
                              : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>Pop-up</span>
                        </button>

                        {!idEdit && (
                          <button
                            type="button"
                            onClick={() => setKirimPush((v) => !v)}
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold border transition-colors cursor-pointer ${
                              kirimPush
                                ? "bg-blue-50 dark:bg-blue-950/50 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300"
                                : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                            }`}
                          >
                            <Bell className="h-3.5 w-3.5" />
                            <span>Kirim Push</span>
                          </button>
                        )}
                      </div>

                      {tampilkanPopup && (
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-semibold text-slate-500 dark:text-slate-400">
                            Frekuensi Pop-up:
                          </span>
                          <select
                            value={frekuensiPopup}
                            onChange={(e) =>
                              setFrekuensiPopup(
                                e.target.value as FrekuensiPopupPengumuman
                              )
                            }
                            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200"
                          >
                            <option value="sekali">1× Saja</option>
                            <option value="harian">1× Sehari</option>
                            <option value="selalu">Selalu</option>
                          </select>
                        </div>
                      )}
                    </div>

                    {/* Accordion Opsi Tambahan (Tautan, Masa Tayang, Pengingat H-n) */}
                    <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setOpsiLanjutanTerbuka((v) => !v)}
                        className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                      >
                        <span>
                          Opsi Tambahan
                          {(tautanUrl || berakhirPada || (tipe === "kegiatan" && pengingatAktif)) && (
                            <span className="ml-1.5 text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                              • Aktif
                            </span>
                          )}
                        </span>
                        <ChevronDown
                          className={`h-4 w-4 transition-transform duration-200 ${
                            opsiLanjutanTerbuka ? "rotate-180" : ""
                          }`}
                        />
                      </button>

                      {opsiLanjutanTerbuka && (
                        <div className="px-3.5 pb-3.5 pt-2 space-y-3 border-t border-slate-100 dark:border-slate-800">
                          {/* Tautan */}
                          <div className="grid grid-cols-2 gap-2.5">
                            <div>
                              <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                                Label Tautan
                              </label>
                              <input
                                type="text"
                                value={tautanLabel}
                                onChange={(e) => setTautanLabel(e.target.value)}
                                placeholder="Lokasi / Zoom"
                                className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs text-slate-900 dark:text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                                URL Tautan
                              </label>
                              <input
                                type="text"
                                value={tautanUrl}
                                onChange={(e) => setTautanUrl(e.target.value)}
                                placeholder="https://..."
                                className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs text-slate-900 dark:text-white"
                              />
                            </div>
                          </div>

                          {/* Masa Tayang */}
                          <div className="grid grid-cols-2 gap-2.5">
                            <div>
                              <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                                Mulai Tayang
                              </label>
                              <input
                                type="datetime-local"
                                value={mulaiTayang}
                                onChange={(e) => setMulaiTayang(e.target.value)}
                                className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs text-slate-900 dark:text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                                Berakhir
                              </label>
                              <input
                                type="datetime-local"
                                value={berakhirPada}
                                onChange={(e) => setBerakhirPada(e.target.value)}
                                className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs text-slate-900 dark:text-white"
                              />
                            </div>
                          </div>

                          {/* Pengingat H-n (khusus Kegiatan) */}
                          {tipe === "kegiatan" && (
                            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={pengingatAktif}
                                  onChange={(e) => setPengingatAktif(e.target.checked)}
                                  className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                                />
                                <span>Pengingat H-n (08.00 WIB)</span>
                              </label>

                              {pengingatAktif && (
                                <div className="space-y-2">
                                  <div className="flex flex-wrap gap-1.5">
                                    {PILIHAN_HARI_PENGINGAT.map((opt) => {
                                      const dipilih = pengingatHari.includes(opt.hari);
                                      return (
                                        <button
                                          key={opt.hari}
                                          type="button"
                                          onClick={() => toggleHariPengingat(opt.hari)}
                                          className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                                            dipilih
                                              ? "bg-emerald-600 border-emerald-600 text-white"
                                              : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                                          }`}
                                        >
                                          {opt.label}
                                        </button>
                                      );
                                    })}
                                    {pengingatHari
                                      .filter(
                                        (h) =>
                                          !PILIHAN_HARI_PENGINGAT.some(
                                            (p) => p.hari === h
                                          )
                                      )
                                      .map((h) => (
                                        <button
                                          key={h}
                                          type="button"
                                          onClick={() => toggleHariPengingat(h)}
                                          className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-600 border border-emerald-600 text-white cursor-pointer"
                                        >
                                          H-{h} ×
                                        </button>
                                      ))}
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <input
                                      type="number"
                                      min={0}
                                      max={30}
                                      value={hariKustomInput}
                                      onChange={(e) => setHariKustomInput(e.target.value)}
                                      placeholder="Kustom (0–30)"
                                      className="w-32 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs text-slate-900 dark:text-white"
                                    />
                                    <button
                                      type="button"
                                      onClick={tambahHariKustom}
                                      className="rounded-lg bg-slate-800 dark:bg-slate-700 px-2.5 py-1 text-xs font-bold text-white cursor-pointer"
                                    >
                                      + H-n
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </form>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* Modal Konfirmasi Hapus */}
      {terpasangClient &&
        createPortal(
          <AnimatePresence>
            {hapusTarget && (
              <motion.div
                key="backdrop-hapus-pengumuman"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
                onClick={() => !sedangHapus && setHapusTarget(null)}
              >
                <motion.div
                  key="dialog-hapus-pengumuman"
                  initial={{ scale: 0.94, opacity: 0, y: 12 }}
                  animate={{ scale: 1, opacity: 1, y: 0 }}
                  exit={{ scale: 0.94, opacity: 0, y: 12 }}
                  transition={{ type: "spring", damping: 28, stiffness: 360 }}
                  className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4"
                  onClick={(e) => e.stopPropagation()}
                >
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Hapus Pengumuman?
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Pengumuman <strong>{hapusTarget.judul}</strong> beserta posternya
              akan dihapus permanen.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={sedangHapus}
                onClick={() => setHapusTarget(null)}
                className="min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 px-4 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={sedangHapus}
                onClick={tanganiHapus}
                className="min-h-[38px] rounded-xl bg-rose-600 hover:bg-rose-700 px-4 text-xs font-bold text-white cursor-pointer disabled:opacity-60"
              >
                {sedangHapus ? "Menghapus..." : "Ya, Hapus"}
              </button>
            </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
}
