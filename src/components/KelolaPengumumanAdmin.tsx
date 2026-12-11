"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Bell,
  Calendar,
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
  Sparkles,
  Trash2,
  Upload,
  User,
  Pencil,
  X,
} from "lucide-react";
import ToastNotifikasi from "@/components/ToastNotifikasi";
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

  // State konfirmasi hapus
  const [hapusTarget, setHapusTarget] = useState<Pengumuman | null>(null);
  const [sedangHapus, setSedangHapus] = useState(false);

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

  const bukaFormBaru = (tipeAwal: TipePengumuman = "biasa") => {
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

      setPesanSukses(data.pesan);
      setModalTerbuka(false);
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
      <div className="glass-card rounded-3xl p-5 sm:p-7 shadow-xs flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 dark:bg-blue-950/60 px-3 py-1 text-xs font-bold text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800/60">
            <Megaphone className="h-3.5 w-3.5" />
            Mading &amp; Informasi Peserta
          </span>
          <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            Pengumuman &amp; Jadwal Kegiatan
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Kelola berita, himbauan, poster kajian, popup 1×, serta pengingat
            otomatis H-n di portal peserta.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => bukaFormBaru("biasa")}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Buat Pengumuman</span>
          </button>
          <button
            type="button"
            onClick={() => bukaFormBaru("kegiatan")}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 px-4 py-2 text-xs sm:text-sm font-bold text-emerald-700 dark:text-emerald-300 transition-colors cursor-pointer"
          >
            <Calendar className="h-4 w-4" />
            <span>Jadwal Kegiatan</span>
          </button>
        </div>
      </div>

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

      {/* Modal Tambah / Edit Pengumuman */}
      {modalTerbuka && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm sm:p-4"
          onClick={() => !sedangSimpan && setModalTerbuka(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {idEdit ? "Edit Pengumuman" : "Buat Pengumuman Baru"}
              </h2>
              <button
                type="button"
                onClick={() => setModalTerbuka(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={tanganiSimpan} className="space-y-4">
              {/* Pilihan Tipe: Biasa vs Kegiatan */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setTipe("biasa")}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    tipe === "biasa"
                      ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs"
                      : "text-slate-600 dark:text-slate-400"
                  }`}
                >
                  📢 Pengumuman Biasa
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTipe("kegiatan");
                    setKategori("kajian");
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    tipe === "kegiatan"
                      ? "bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs"
                      : "text-slate-600 dark:text-slate-400"
                  }`}
                >
                  📅 Pengumuman Kegiatan
                </button>
              </div>

              {/* Kategori (jika Pengumuman Biasa) */}
              {tipe === "biasa" && (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                    Kategori
                  </label>
                  <div className="flex flex-wrap gap-2">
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
                </div>
              )}

              {/* Blok Khusus Kegiatan */}
              {tipe === "kegiatan" && (
                <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/50 dark:bg-emerald-950/25 p-4 space-y-3.5">
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                        Waktu Pelaksanaan <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="datetime-local"
                        required
                        value={waktuKegiatan}
                        onChange={(e) => setWaktuKegiatan(e.target.value)}
                        className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs sm:text-sm text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                        Lokasi / Platform (Opsional)
                      </label>
                      <input
                        type="text"
                        value={lokasiKegiatan}
                        onChange={(e) => setLokasiKegiatan(e.target.value)}
                        placeholder="Mis. Zoom Meeting / Masjid Utama"
                        className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs sm:text-sm text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  {/* Pengingat Otomatis H-n */}
                  <div className="pt-2 border-t border-emerald-200/60 dark:border-emerald-800/40 space-y-2.5">
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={pengingatAktif}
                        onChange={(e) => setPengingatAktif(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                      />
                      <span>
                        Aktifkan Pengingat Push Otomatis Sebelum Kegiatan (H-n,
                        maks 1×/hari jam 08.00 WIB)
                      </span>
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
                                !PILIHAN_HARI_PENGINGAT.some((p) => p.hari === h)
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
                            placeholder="Hari kustom (mis. 14)"
                            className="w-40 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs text-slate-900 dark:text-white"
                          />
                          <button
                            type="button"
                            onClick={tambahHariKustom}
                            className="rounded-lg bg-slate-800 dark:bg-slate-700 px-2.5 py-1 text-xs font-bold text-white cursor-pointer"
                          >
                            + Tambah H-n
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Judul */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                  Judul Pengumuman <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={judul}
                  onChange={(e) => setJudul(e.target.value)}
                  placeholder="Mis. Kajian Rutin Kitabul Iman Pekan Ini"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 text-sm text-slate-900 dark:text-white"
                />
              </div>

              {/* WYSIWYG Isi Pengumuman */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                  Isi Pengumuman / Berita <span className="text-rose-500">*</span>
                </label>
                <EditorTeksPengumuman
                  nilaiAwal={isiHtml}
                  onChange={setIsiHtml}
                />
              </div>

              {/* Upload Poster */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 flex items-center gap-3.5">
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center">
                  {gambarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={gambarUrl}
                      alt="Pratinjau Poster"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <ImageIcon className="h-6 w-6 text-slate-400" />
                  )}
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    Poster / Flyer (Opsional — cocok rasio 1:1 atau 4:5)
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-3 py-1 text-xs font-bold text-white cursor-pointer">
                      {sedangUnggah ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {sedangUnggah ? "Mengunggah..." : "Unggah Poster"}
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
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 px-2.5 py-1 text-xs font-bold text-rose-600 dark:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Hapus</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Tombol CTA Opsional */}
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                    Label Tombol Tautan (Opsional)
                  </label>
                  <input
                    type="text"
                    value={tautanLabel}
                    onChange={(e) => setTautanLabel(e.target.value)}
                    placeholder="Mis. Gabung Zoom / Tonton YouTube"
                    className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                    URL Tautan (Opsional)
                  </label>
                  <input
                    type="text"
                    value={tautanUrl}
                    onChange={(e) => setTautanUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Masa Tayang */}
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                    Mulai Tayang (Opsional)
                  </label>
                  <input
                    type="datetime-local"
                    value={mulaiTayang}
                    onChange={(e) => setMulaiTayang(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                    Berakhir Pada (Opsional)
                  </label>
                  <input
                    type="datetime-local"
                    value={berakhirPada}
                    onChange={(e) => setBerakhirPada(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Opsi Tampilan & Push */}
              <div className="space-y-2.5 pt-1 border-t border-slate-200/70 dark:border-slate-800">
                <div className="flex flex-wrap gap-4">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={disematkan}
                      onChange={(e) => setDisematkan(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600"
                    />
                    <span>Sematkan di Urutan Teratas (Pin)</span>
                  </label>

                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={aktif}
                      onChange={(e) => setAktif(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600"
                    />
                    <span>Aktif Ditampilkan</span>
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={tampilkanPopup}
                      onChange={(e) => setTampilkanPopup(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600"
                    />
                    <span>Tampilkan sebagai Popup di /ujian</span>
                  </label>

                  {tampilkanPopup && (
                    <select
                      value={frekuensiPopup}
                      onChange={(e) =>
                        setFrekuensiPopup(
                          e.target.value as FrekuensiPopupPengumuman
                        )
                      }
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      <option value="sekali">1× Saja (Sekali Tutup)</option>
                      <option value="harian">1× Sehari</option>
                      <option value="selalu">Setiap Kunjungan</option>
                    </select>
                  )}
                </div>

                {!idEdit && (
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-blue-700 dark:text-blue-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={kirimPush}
                      onChange={(e) => setKirimPush(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600"
                    />
                    <span>
                      Sekalian kirim Push Notifikasi ke seluruh peserta sekarang
                    </span>
                  </label>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  disabled={sedangSimpan}
                  onClick={() => setModalTerbuka(false)}
                  className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={sedangSimpan || sedangUnggah}
                  className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-5 py-2 text-xs font-bold text-white shadow-sm cursor-pointer disabled:opacity-60"
                >
                  {sedangSimpan && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{idEdit ? "Simpan Perubahan" : "Terbitkan"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus */}
      {hapusTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
          onClick={() => !sedangHapus && setHapusTarget(null)}
        >
          <div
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
          </div>
        </div>
      )}
    </div>
  );
}
