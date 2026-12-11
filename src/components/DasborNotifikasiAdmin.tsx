"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import ToastNotifikasi from "@/components/ToastNotifikasi";
import {
  Bell,
  Send,
  Smartphone,
  Users,
  ShieldCheck,
  Sparkles,
  Image as ImageIcon,
  Upload,
  Trash2,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  RefreshCw,
  Save,
  Link as LinkIcon,
  Zap,
  TestTube2,
  MessageSquareText,
  BookOpen,
  Info,
  Clock,
  CalendarClock,
  Play,
} from "lucide-react";

type TargetPush =
  | "semua"
  | "peserta"
  | "belum_mengerjakan"
  | "belum_lulus"
  | "tes_sendiri";

type JenisTautan =
  | "katalog"
  | "ujian_tertentu"
  | "leaderboard"
  | "sertifikat"
  | "kustom";

interface RingkasanUjian {
  id: string;
  judul: string;
  status: string;
}

interface DataPushAdmin {
  terkonfigurasi: boolean;
  tabel_siap: boolean;
  jumlah_perangkat: number;
  statistik_perangkat: {
    total: number;
    peserta: number;
    staf: number;
  };
  daftar_ujian: RingkasanUjian[];
  pengaturan_otomatis: {
    notif_terbit_aktif: boolean;
    notif_terbit_judul: string;
    notif_terbit_isi: string;
    notif_pengingat_aktif: boolean;
    notif_pengingat_jam: number;
    notif_pengingat_interval_hari: number;
    notif_pengingat_maks_hari: number;
    notif_pengingat_judul: string;
    notif_pengingat_isi: string;
    notif_pembahasan_aktif: boolean;
    notif_pembahasan_judul: string;
    notif_pembahasan_isi: string;
  };
}

interface InfoGambarBanner {
  url: string;
  lebar?: number;
  tinggi?: number;
  ukuranAsli?: number;
  ukuranHasil?: number;
  peringatanRasio?: string | null;
  sumber: "unggah" | "poster_ujian";
}

const MAKS_UKURAN_MENTAH_BYTE = 5 * 1024 * 1024; // 5 MB
const TARGET_MAKS_KOMPRES_BYTE = 300 * 1024; // 300 KB
const BATAS_KERAS_KOMPRES_BYTE = 480 * 1024; // 480 KB (server batas 500 KB)
const MAKS_LEBAR_BANNER = 1200;
const MAKS_TINGGI_BANNER = 630;
const FORMAT_DIIZINKAN = ["image/jpeg", "image/png", "image/webp"];

function formatUkuranByte(byte: number): string {
  if (byte < 1024) return `${byte} B`;
  if (byte < 1024 * 1024) return `${Math.round(byte / 1024)} KB`;
  return `${(byte / (1024 * 1024)).toFixed(2)} MB`;
}

async function kompresGambarKeJpeg(file: File): Promise<{
  fileJpeg: File;
  lebar: number;
  tinggi: number;
  peringatanRasio: string | null;
}> {
  if (!FORMAT_DIIZINKAN.includes(file.type)) {
    throw new Error(
      "Format file tidak didukung. Gunakan gambar JPG, PNG, atau WebP."
    );
  }
  if (file.size > MAKS_UKURAN_MENTAH_BYTE) {
    throw new Error(
      `Ukuran gambar terlalu besar (${formatUkuranByte(
        file.size
      )}). Maksimal 5 MB sebelum kompresi.`
    );
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Berkas gambar tidak valid atau rusak."));
    el.src = dataUrl;
  });

  const rasio = img.width / Math.max(1, img.height);
  let peringatanRasio: string | null = null;
  if (rasio < 1.25) {
    peringatanRasio =
      "Gambar berbentuk kotak/potret. Disarankan rasio landscape 2:1 (1200×600 px) agar tidak terpotong di notifikasi HP.";
  } else if (rasio > 3.0) {
    peringatanRasio =
      "Gambar terlalu memanjang. Disarankan rasio landscape 2:1 (1200×600 px) agar tampil proporsional.";
  }

  // Hitung dimensi akhir tetap proporsional dalam batas 1200x630
  let lebarTarget = img.width;
  let tinggiTarget = img.height;
  const skala = Math.min(
    1,
    MAKS_LEBAR_BANNER / lebarTarget,
    MAKS_TINGGI_BANNER / tinggiTarget
  );
  lebarTarget = Math.max(1, Math.round(lebarTarget * skala));
  tinggiTarget = Math.max(1, Math.round(tinggiTarget * skala));

  const canvas = document.createElement("canvas");
  canvas.width = lebarTarget;
  canvas.height = tinggiTarget;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Browser tidak mendukung pemrosesan gambar.");
  }

  // Isi latar putih agar PNG transparan rapi saat dikonversi ke JPG
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, lebarTarget, tinggiTarget);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, lebarTarget, tinggiTarget);

  const daftarKualitas = [0.84, 0.76, 0.68, 0.6];
  let blobTerpilih: Blob | null = null;

  for (const kualitas of daftarKualitas) {
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", kualitas)
    );
    if (!blob) continue;
    blobTerpilih = blob;
    if (blob.size <= TARGET_MAKS_KOMPRES_BYTE) {
      break;
    }
  }

  if (!blobTerpilih) {
    throw new Error("Gagal mengompresi gambar ke format JPG.");
  }

  if (blobTerpilih.size > BATAS_KERAS_KOMPRES_BYTE) {
    throw new Error(
      `Hasil kompresi masih ${formatUkuranByte(
        blobTerpilih.size
      )} (maksimal 480 KB). Gunakan gambar dengan detail lebih ringan.`
    );
  }

  const fileJpeg = new File([blobTerpilih], "banner-notifikasi.jpg", {
    type: "image/jpeg",
  });

  return {
    fileJpeg,
    lebar: lebarTarget,
    tinggi: tinggiTarget,
    peringatanRasio,
  };
}

export default function DasborNotifikasiAdmin({
  namaSitus,
  logoUrl,
}: {
  namaSitus: string;
  logoUrl?: string | null;
}) {
  const [tabAktif, setTabAktif] = useState<"kirim" | "otomatis">("kirim");
  const [dataPush, setDataPush] = useState<DataPushAdmin | null>(null);
  const [sedangMuat, setSedangMuat] = useState(true);

  // State Form Kirim Notifikasi
  const [target, setTarget] = useState<TargetPush>("semua");
  const [ujianTargetId, setUjianTargetId] = useState("");
  const [judul, setJudul] = useState("");
  const [isi, setIsi] = useState("");
  const [jenisTautan, setJenisTautan] = useState<JenisTautan>("katalog");
  const [ujianTautanId, setUjianTautanId] = useState("");
  const [urlKustom, setUrlKustom] = useState("/ujian");

  // State Gambar Banner
  const [infoGambar, setInfoGambar] = useState<InfoGambarBanner | null>(null);
  const [sedangUnggahGambar, setSedangUnggahGambar] = useState(false);
  const [sedangDrag, setSedangDrag] = useState(false);
  const inputFileRef = useRef<HTMLInputElement | null>(null);

  // State Pengaturan Otomatis
  const [notifTerbitAktif, setNotifTerbitAktif] = useState(true);
  const [notifTerbitJudul, setNotifTerbitJudul] = useState(
    "📝 Ujian Baru: {judul}"
  );
  const [notifTerbitIsi, setNotifTerbitIsi] = useState(
    "{jumlah} soal • {durasi}. Sudah dibuka sekarang, yuk kerjakan sebelum terlambat!"
  );

  // State Pengingat Harian (Peserta Belum Mengerjakan)
  const [notifPengingatAktif, setNotifPengingatAktif] = useState(true);
  const [notifPengingatJam, setNotifPengingatJam] = useState(8);
  const [notifPengingatIntervalHari, setNotifPengingatIntervalHari] =
    useState(1);
  const [notifPengingatMaksHari, setNotifPengingatMaksHari] = useState(0);
  const [notifPengingatJudul, setNotifPengingatJudul] = useState(
    "⏰ Pengingat: {judul}"
  );
  const [notifPengingatIsi, setNotifPengingatIsi] = useState(
    "Anda belum mengerjakan ujian ini ({jumlah} soal). Yuk kerjakan sebelum ditutup!"
  );
  const [sedangJalankanCron, setSedangJalankanCron] = useState(false);

  // State Notifikasi Pembahasan Terbuka
  const [notifPembahasanAktif, setNotifPembahasanAktif] = useState(true);
  const [notifPembahasanJudul, setNotifPembahasanJudul] = useState(
    "📖 Pembahasan Dibuka: {judul}"
  );
  const [notifPembahasanIsi, setNotifPembahasanIsi] = useState(
    "Ujian telah ditutup. Cek nilai & pelajari pembahasan lengkapnya sekarang!"
  );

  // State Pengingat Ujian Terjadwal (N Menit Sebelum Mulai & Cron 5 Menit)
  const [notifSebelumMulaiAktif, setNotifSebelumMulaiAktif] = useState(true);
  const [notifSebelumMulaiMenit, setNotifSebelumMulaiMenit] = useState(5);
  const [cronToken, setCronToken] = useState("");
  const [cronTerakhirPing, setCronTerakhirPing] = useState<string | null>(null);
  const [cronTersalin, setCronTersalin] = useState(false);

  // State Status Pengiriman & Feedback
  const [sedangKirim, setSedangKirim] = useState(false);
  const [sedangTes, setSedangTes] = useState(false);
  const [sedangSimpanOtomatis, setSedangSimpanOtomatis] = useState(false);
  const [pesanSukses, setPesanSukses] = useState<string | null>(null);
  const [pesanError, setPesanError] = useState<string | null>(null);

  const muatData = useCallback(async () => {
    setSedangMuat(true);
    try {
      const res = await fetch("/api/admin/push", { cache: "no-store" });
      const json = await res.json();
      if (res.ok && json.sukses) {
        setDataPush(json);
        if (json.pengaturan_otomatis) {
          const po = json.pengaturan_otomatis;
          setNotifTerbitAktif(Boolean(po.notif_terbit_aktif));
          setNotifTerbitJudul(po.notif_terbit_judul || "");
          setNotifTerbitIsi(po.notif_terbit_isi || "");
          setNotifPengingatAktif(po.notif_pengingat_aktif !== false);
          setNotifPengingatJam(Number(po.notif_pengingat_jam ?? 8));
          setNotifPengingatIntervalHari(
            Number(po.notif_pengingat_interval_hari ?? 1)
          );
          setNotifPengingatMaksHari(Number(po.notif_pengingat_maks_hari ?? 0));
          setNotifPengingatJudul(
            po.notif_pengingat_judul || "⏰ Pengingat: {judul}"
          );
          setNotifPengingatIsi(
            po.notif_pengingat_isi ||
              "Anda belum mengerjakan ujian ini ({jumlah} soal). Yuk kerjakan sebelum ditutup!"
          );
          setNotifPembahasanAktif(po.notif_pembahasan_aktif !== false);
          setNotifPembahasanJudul(
            po.notif_pembahasan_judul || "📖 Pembahasan Dibuka: {judul}"
          );
          setNotifPembahasanIsi(
            po.notif_pembahasan_isi ||
              "Ujian telah ditutup. Cek nilai & pelajari pembahasan lengkapnya sekarang!"
          );
          setNotifSebelumMulaiAktif(po.notif_sebelum_mulai_aktif !== false);
          setNotifSebelumMulaiMenit(Number(po.notif_sebelum_mulai_menit ?? 5));
          setCronToken(po.cron_token || "");
          setCronTerakhirPing(po.cron_terakhir_ping || null);
        }
        if (json.daftar_ujian?.length > 0) {
          const ujianPertama =
            json.daftar_ujian.find((u: RingkasanUjian) => u.status === "aktif") ||
            json.daftar_ujian[0];
          setUjianTargetId((prev) => prev || ujianPertama.id);
          setUjianTautanId((prev) => prev || ujianPertama.id);
        }
      }
    } catch {
      // Abaikan
    } finally {
      setSedangMuat(false);
    }
  }, []);

  useEffect(() => {
    muatData();
  }, [muatData]);

  // Hitung URL tujuan final berdasarkan Smart Link Picker
  const urlTujuanFinal = (() => {
    if (jenisTautan === "katalog") return "/ujian";
    if (jenisTautan === "leaderboard") return "/leaderboard";
    if (jenisTautan === "sertifikat") return "/sertifikat";
    if (jenisTautan === "ujian_tertentu") {
      return ujianTautanId ? `/ujian/${ujianTautanId}` : "/ujian";
    }
    return urlKustom.trim() || "/ujian";
  })();

  const ujianAktifUntukPoster =
    target === "belum_mengerjakan" || target === "belum_lulus"
      ? ujianTargetId
      : jenisTautan === "ujian_tertentu"
      ? ujianTautanId
      : "";

  const prosesFileGambar = async (file: File | undefined) => {
    if (!file) return;
    setPesanError(null);
    setPesanSukses(null);
    setSedangUnggahGambar(true);

    try {
      const { fileJpeg, lebar, tinggi, peringatanRasio } =
        await kompresGambarKeJpeg(file);

      const formData = new FormData();
      formData.append("file", fileJpeg);

      const res = await fetch("/api/admin/push/gambar", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal mengunggah gambar banner.");
      }

      setInfoGambar({
        url: json.url,
        lebar,
        tinggi,
        ukuranAsli: file.size,
        ukuranHasil: fileJpeg.size,
        peringatanRasio,
        sumber: "unggah",
      });
    } catch (err: unknown) {
      setPesanError(
        err instanceof Error ? err.message : "Gagal memproses gambar."
      );
    } finally {
      setSedangUnggahGambar(false);
      if (inputFileRef.current) inputFileRef.current.value = "";
    }
  };

  const kirimNotifikasi = async (mode: "kirim" | "tes") => {
    setPesanError(null);
    setPesanSukses(null);

    if (!judul.trim() || !isi.trim()) {
      setPesanError("Judul dan isi pesan notifikasi wajib diisi terlebih dahulu.");
      return;
    }

    const targetFinal: TargetPush = mode === "tes" ? "tes_sendiri" : target;

    if (
      mode === "kirim" &&
      (targetFinal === "belum_mengerjakan" || targetFinal === "belum_lulus") &&
      !ujianTargetId
    ) {
      setPesanError("Pilih ujian terlebih dahulu untuk target segmen ini.");
      return;
    }

    if (mode === "kirim" && (targetFinal === "semua" || targetFinal === "peserta")) {
      const labelTarget =
        targetFinal === "semua"
          ? "SEMUA perangkat terdaftar"
          : "seluruh perangkat PESERTA";
      const ok = window.confirm(
        `Kirim push notifikasi "${judul.trim()}" ke ${labelTarget} sekarang?`
      );
      if (!ok) return;
    }

    if (mode === "tes") setSedangTes(true);
    else setSedangKirim(true);

    try {
      const res = await fetch("/api/admin/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          judul: judul.trim(),
          isi: isi.trim(),
          url: urlTujuanFinal,
          image: infoGambar?.url || undefined,
          target: targetFinal,
          ujian_id:
            targetFinal === "belum_mengerjakan" || targetFinal === "belum_lulus"
              ? ujianTargetId
              : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal mengirim push notifikasi.");
      }
      setPesanSukses(json.pesan || "Push notifikasi berhasil dikirim.");
      if (mode === "kirim") {
        setJudul("");
        setIsi("");
        setInfoGambar(null);
      }
    } catch (err: unknown) {
      setPesanError(
        err instanceof Error ? err.message : "Gagal mengirim push notifikasi."
      );
    } finally {
      setSedangKirim(false);
      setSedangTes(false);
    }
  };

  const simpanPengaturanOtomatis = async (e: React.FormEvent) => {
    e.preventDefault();
    setPesanError(null);
    setPesanSukses(null);
    setSedangSimpanOtomatis(true);

    try {
      const res = await fetch("/api/admin/push", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          notif_terbit_aktif: notifTerbitAktif,
          notif_terbit_judul: notifTerbitJudul,
          notif_terbit_isi: notifTerbitIsi,
          notif_pengingat_aktif: notifPengingatAktif,
          notif_pengingat_jam: Number(notifPengingatJam),
          notif_pengingat_interval_hari: Number(notifPengingatIntervalHari),
          notif_pengingat_maks_hari: Number(notifPengingatMaksHari),
          notif_pengingat_judul: notifPengingatJudul,
          notif_pengingat_isi: notifPengingatIsi,
          notif_pembahasan_aktif: notifPembahasanAktif,
          notif_pembahasan_judul: notifPembahasanJudul,
          notif_pembahasan_isi: notifPembahasanIsi,
          notif_sebelum_mulai_aktif: notifSebelumMulaiAktif,
          notif_sebelum_mulai_menit: Number(notifSebelumMulaiMenit),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal menyimpan pengaturan.");
      }
      setPesanSukses(json.pesan || "Pengaturan notifikasi otomatis disimpan.");
    } catch (err: unknown) {
      setPesanError(
        err instanceof Error ? err.message : "Gagal menyimpan pengaturan."
      );
    } finally {
      setSedangSimpanOtomatis(false);
    }
  };

  const jalankanCronSekarang = async () => {
    setPesanError(null);
    setPesanSukses(null);
    setSedangJalankanCron(true);

    try {
      const res = await fetch("/api/cron/notifikasi?paksa=1", {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal menjalankan notifikasi otomatis.");
      }
      setPesanSukses(
        `Selesai! Pengingat terkirim: ${
          json.total_pengingat_terkirim || 0
        } perangkat • Notif pembahasan terkirim: ${
          json.total_pembahasan_terkirim || 0
        } perangkat.`
      );
    } catch (err: unknown) {
      setPesanError(
        err instanceof Error
          ? err.message
          : "Gagal menjalankan notifikasi otomatis."
      );
    } finally {
      setSedangJalankanCron(false);
    }
  };

  const templateCepat = [
    {
      nama: "Pengingat Ujian",
      judul: "⏳ Pengingat: Ujian Segera Ditutup",
      isi: "Jangan sampai terlewat! Segera selesaikan ujian aktif sebelum jadwal berakhir.",
      jenisTautan: "katalog" as JenisTautan,
    },
    {
      nama: "Semangat Murojaah",
      judul: "📖 Waktunya Murojaah Hari Ini",
      isi: "Luangkan 10 menit untuk mengulang materi dan melatih pemahamanmu di portal ujian.",
      jenisTautan: "katalog" as JenisTautan,
    },
    {
      nama: "Cek Sertifikat",
      judul: "🎓 Sertifikat Kelulusan Sudah Siap",
      isi: "Alhamdulillah! Cek halaman sertifikat untuk mengunduh piagam kelulusan terbarumu.",
      jenisTautan: "sertifikat" as JenisTautan,
    },
    {
      nama: "Pengumuman Umum",
      judul: `📢 Info Penting dari ${namaSitus}`,
      isi: "Ada pengumuman baru di portal belajar. Ketuk notifikasi ini untuk membaca detailnya.",
      jenisTautan: "katalog" as JenisTautan,
    },
  ];

  const opsiTarget: {
    id: Exclude<TargetPush, "tes_sendiri">;
    judul: string;
    deskripsi: string;
  }[] = [
    {
      id: "semua",
      judul: "Semua Perangkat",
      deskripsi: "Peserta & Staf",
    },
    {
      id: "peserta",
      judul: "Khusus Peserta",
      deskripsi: "Semua peserta aktif",
    },
    {
      id: "belum_mengerjakan",
      judul: "Belum Mengerjakan",
      deskripsi: "Filter per ujian",
    },
    {
      id: "belum_lulus",
      judul: "Belum Lulus",
      deskripsi: "Pengingat remedial",
    },
  ];

  const siapKirim = Boolean(dataPush?.terkonfigurasi && dataPush?.tabel_siap);

  return (
    <div className="space-y-6 pb-8">
      {/* Header Halaman */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-600/25">
              <Bell className="h-5 w-5" />
            </span>
            <span>Push Notifikasi</span>
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Kirim pengumuman bergambar ke HP &amp; browser peserta dengan target tepat sasaran.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold border ${
              sedangMuat
                ? "bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700"
                : siapKirim
                ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60"
                : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                sedangMuat
                  ? "bg-slate-400"
                  : siapKirim
                  ? "bg-emerald-500 animate-pulse"
                  : "bg-amber-500"
              }`}
            />
            {sedangMuat
              ? "Memeriksa layanan..."
              : siapKirim
              ? "Web Push Aktif"
              : "VAPID / Tabel Belum Siap"}
          </span>

          <button
            type="button"
            onClick={muatData}
            disabled={sedangMuat}
            title="Segarkan data perangkat"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <RefreshCw
              className={`h-4 w-4 ${sedangMuat ? "animate-spin" : ""}`}
            />
          </button>
        </div>
      </div>

      {/* Ringkasan Statistik Perangkat */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <div className="glass-card rounded-2xl p-3.5 sm:p-4 border border-slate-200/70 dark:border-slate-800 flex flex-col justify-between gap-2">
          <div className="flex items-start justify-between gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 leading-snug">
              Total Perangkat
            </span>
            <Smartphone className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400 mt-0.5" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
            {dataPush ? dataPush.statistik_perangkat.total : "—"}
          </p>
        </div>

        <div className="glass-card rounded-2xl p-3.5 sm:p-4 border border-slate-200/70 dark:border-slate-800 flex flex-col justify-between gap-2">
          <div className="flex items-start justify-between gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 leading-snug">
              Peserta
            </span>
            <Users className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
            {dataPush ? dataPush.statistik_perangkat.peserta : "—"}
          </p>
        </div>

        <div className="glass-card rounded-2xl p-3.5 sm:p-4 border border-slate-200/70 dark:border-slate-800 flex flex-col justify-between gap-2">
          <div className="flex items-start justify-between gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 leading-snug">
              Admin &amp; Editor
            </span>
            <ShieldCheck className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400 mt-0.5" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
            {dataPush ? dataPush.statistik_perangkat.staf : "—"}
          </p>
        </div>
      </div>

      {/* Floating Toast Notifikasi */}
      <ToastNotifikasi
        pesanSukses={pesanSukses}
        pesanError={pesanError}
        onTutup={() => {
          setPesanSukses(null);
          setPesanError(null);
        }}
      />

      {/* Navigasi 2 Tab */}
      <div className="glass-card rounded-2xl p-1.5 flex gap-1.5 shadow-xs">
        <button
          type="button"
          onClick={() => {
            setTabAktif("kirim");
            setPesanError(null);
            setPesanSukses(null);
          }}
          className={`flex-1 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl font-bold text-sm transition-all cursor-pointer ${
            tabAktif === "kirim"
              ? "bg-[#2563eb] text-white shadow-xs"
              : "text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          }`}
        >
          <Send className="h-4 w-4" />
          <span>Kirim Notifikasi</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setTabAktif("otomatis");
            setPesanError(null);
            setPesanSukses(null);
          }}
          className={`flex-1 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl font-bold text-sm transition-all cursor-pointer ${
            tabAktif === "otomatis"
              ? "bg-[#2563eb] text-white shadow-xs"
              : "text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          }`}
        >
          <Zap className="h-4 w-4" />
          <span>Notifikasi Otomatis</span>
        </button>
      </div>

      {/* TAB 1: KIRIM NOTIFIKASI + LIVE PREVIEW */}
      {tabAktif === "kirim" && (
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          {/* Kolom Kiri: Form Composer */}
          <div className="lg:col-span-7 xl:col-span-8 glass-card rounded-3xl p-5 sm:p-7 space-y-6 shadow-xs">
            {/* Template Cepat 1-Klik */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Sparkles className="h-3.5 w-3.5 text-blue-600" />
                <span>Isi Cepat (1 Klik)</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {templateCepat.map((tpl) => (
                  <button
                    key={tpl.nama}
                    type="button"
                    onClick={() => {
                      setJudul(tpl.judul);
                      setIsi(tpl.isi);
                      setJenisTautan(tpl.jenisTautan);
                    }}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-800/80 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 dark:hover:bg-blue-950/40 dark:hover:text-blue-300 transition-colors cursor-pointer"
                  >
                    {tpl.nama}
                  </button>
                ))}
              </div>
            </div>

            {/* 1. Target Penerima */}
            <div className="space-y-2.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                1. Pilih Penerima
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {opsiTarget.map((o) => {
                  const terpilih = target === o.id;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => setTarget(o.id)}
                      className={`rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                        terpilih
                          ? "border-blue-600 bg-blue-50/80 dark:bg-blue-950/50 ring-2 ring-blue-500/20"
                          : "border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/50 hover:border-slate-300 dark:hover:border-slate-600"
                      }`}
                    >
                      <p
                        className={`text-xs font-bold ${
                          terpilih
                            ? "text-blue-700 dark:text-blue-300"
                            : "text-slate-800 dark:text-slate-100"
                        }`}
                      >
                        {o.judul}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {o.deskripsi}
                      </p>
                    </button>
                  );
                })}
              </div>

              {(target === "belum_mengerjakan" || target === "belum_lulus") && (
                <div className="pt-1">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                    Pilih Ujian Acuan
                  </label>
                  <select
                    value={ujianTargetId}
                    onChange={(e) => {
                      setUjianTargetId(e.target.value);
                      if (jenisTautan === "katalog") {
                        setJenisTautan("ujian_tertentu");
                        setUjianTautanId(e.target.value);
                      }
                    }}
                    className="w-full min-h-[44px] rounded-xl border border-blue-200 dark:border-blue-800/70 bg-blue-50/40 dark:bg-slate-800 px-3.5 py-2 text-sm font-semibold text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                  >
                    {dataPush?.daftar_ujian.length ? (
                      dataPush.daftar_ujian.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.judul} ({u.status})
                        </option>
                      ))
                    ) : (
                      <option value="">Belum ada ujian</option>
                    )}
                  </select>
                </div>
              )}
            </div>

            {/* 2. Judul & Isi Pesan */}
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    2. Judul Notifikasi <span className="text-rose-500">*</span>
                  </label>
                  <span
                    className={`text-[11px] font-semibold tabular-nums ${
                      judul.length > 55
                        ? "text-amber-600 dark:text-amber-400"
                        : "text-slate-400"
                    }`}
                  >
                    {judul.length}/55 saran
                  </span>
                </div>
                <input
                  type="text"
                  value={judul}
                  onChange={(e) => setJudul(e.target.value)}
                  placeholder="Contoh: ⏳ Ujian Fikih Segera Ditutup Malam Ini"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Isi Pesan <span className="text-rose-500">*</span>
                  </label>
                  <span
                    className={`text-[11px] font-semibold tabular-nums ${
                      isi.length > 150
                        ? "text-amber-600 dark:text-amber-400"
                        : "text-slate-400"
                    }`}
                  >
                    {isi.length}/150 saran
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={isi}
                  onChange={(e) => setIsi(e.target.value)}
                  placeholder="Tulis pesan singkat, jelas, dan mengajak peserta untuk segera membuka aplikasi..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            {/* 3. Tujuan Saat Diklik (Smart Link Picker) */}
            <div className="space-y-2.5">
              <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                <LinkIcon className="h-3.5 w-3.5 text-blue-600" />
                <span>3. Halaman Tujuan Saat Diklik</span>
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <select
                  value={jenisTautan}
                  onChange={(e) => setJenisTautan(e.target.value as JenisTautan)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm font-semibold text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                >
                  <option value="katalog">Katalog Ujian (/ujian)</option>
                  <option value="ujian_tertentu">Halaman Ujian Tertentu</option>
                  <option value="leaderboard">Papan Peringkat (/leaderboard)</option>
                  <option value="sertifikat">Sertifikat Saya (/sertifikat)</option>
                  <option value="kustom">URL Kustom...</option>
                </select>

                {jenisTautan === "ujian_tertentu" && (
                  <select
                    value={ujianTautanId}
                    onChange={(e) => setUjianTautanId(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                  >
                    {dataPush?.daftar_ujian.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.judul}
                      </option>
                    ))}
                  </select>
                )}

                {jenisTautan === "kustom" && (
                  <input
                    type="text"
                    value={urlKustom}
                    onChange={(e) => setUrlKustom(e.target.value)}
                    placeholder="/ujian"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                  />
                )}
              </div>
            </div>

            {/* 4. Gambar Banner Opsional + Guardrails & Auto-Compress ke JPG */}
            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  <ImageIcon className="h-3.5 w-3.5 text-blue-600" />
                  <span>4. Gambar Banner Notifikasi (Opsional)</span>
                </label>

                {ujianAktifUntukPoster && (
                  <button
                    type="button"
                    onClick={() => {
                      setInfoGambar({
                        url: `/ujian/${ujianAktifUntukPoster}/opengraph-image`,
                        lebar: 1200,
                        tinggi: 630,
                        peringatanRasio: null,
                        sumber: "poster_ujian",
                      });
                      setPesanError(null);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 dark:border-blue-800/60 bg-blue-50 dark:bg-blue-950/40 px-2.5 py-1 text-[11px] font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors cursor-pointer"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>Pakai Poster Ujian</span>
                  </button>
                )}
              </div>

              {/* Info Guardrail Jelas */}
              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 text-[11px] text-slate-600 dark:text-slate-300 space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-100">
                  <Info className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                  <span>Panduan Gambar Aman (Otomatis Dikompres)</span>
                </div>
                <p>
                  • <strong>Saran rasio:</strong> Landscape <strong>2:1</strong> (ideal{" "}
                  <code>1200 × 600 px</code>) agar tidak terpotong di panel notifikasi HP.
                </p>
                <p>
                  • <strong>Format &amp; ukuran:</strong> Terima JPG, PNG, atau WebP maksimal{" "}
                  <strong>5 MB</strong> — otomatis diubah &amp; dikompres menjadi{" "}
                  <strong>1 format seragam (JPG ≤ 300 KB)</strong>.
                </p>
              </div>

              {!infoGambar ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setSedangDrag(true);
                  }}
                  onDragLeave={() => setSedangDrag(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setSedangDrag(false);
                    const file = e.dataTransfer.files?.[0];
                    prosesFileGambar(file);
                  }}
                  onClick={() => !sedangUnggahGambar && inputFileRef.current?.click()}
                  className={`flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-6 text-center transition-all cursor-pointer ${
                    sedangDrag
                      ? "border-blue-500 bg-blue-50/70 dark:bg-blue-950/40"
                      : "border-slate-300 dark:border-slate-700 hover:border-blue-400 dark:hover:border-blue-600 bg-white/60 dark:bg-slate-900/30"
                  }`}
                >
                  <input
                    ref={inputFileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => prosesFileGambar(e.target.files?.[0])}
                    className="hidden"
                  />
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
                    {sedangUnggahGambar ? (
                      <RefreshCw className="h-5 w-5 animate-spin" />
                    ) : (
                      <Upload className="h-5 w-5" />
                    )}
                  </div>
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100">
                      {sedangUnggahGambar
                        ? "Mengompres ke JPG & mengunggah..."
                        : "Klik atau seret gambar banner ke sini"}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      JPG / PNG / WebP • Maks 5 MB • Auto-kompres ke JPG ringan
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/60 p-3 space-y-2.5">
                  <div className="relative aspect-[2/1] w-full overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={infoGambar.url}
                      alt="Pratinjau banner notifikasi"
                      className="h-full w-full object-cover"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      <span className="rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 px-2 py-0.5 font-bold">
                        {infoGambar.sumber === "poster_ujian"
                          ? "Poster Ujian (1200×630)"
                          : `JPG • ${infoGambar.lebar}×${infoGambar.tinggi} px`}
                      </span>
                      {infoGambar.ukuranHasil && infoGambar.ukuranAsli && (
                        <span>
                          {formatUkuranByte(infoGambar.ukuranHasil)} (dari{" "}
                          {formatUkuranByte(infoGambar.ukuranAsli)})
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setInfoGambar(null)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 px-2.5 py-1 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/60 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Hapus</span>
                    </button>
                  </div>

                  {infoGambar.peringatanRasio && (
                    <div className="flex items-start gap-2 rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40 p-2.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
                      <span>{infoGambar.peringatanRasio}</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Tombol Aksi: Tes Sendiri & Kirim */}
            <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => kirimNotifikasi("tes")}
                disabled={sedangTes || sedangKirim || sedangUnggahGambar}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <TestTube2 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <span>{sedangTes ? "Mengirim Tes..." : "Tes ke HP Saya"}</span>
              </button>

              <button
                type="button"
                onClick={() => kirimNotifikasi("kirim")}
                disabled={sedangKirim || sedangTes || sedangUnggahGambar}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 px-6 py-2 text-xs sm:text-sm font-bold text-white shadow-md shadow-blue-600/25 disabled:opacity-50 transition-all cursor-pointer"
              >
                <Send className="h-4 w-4" />
                <span>
                  {sedangKirim ? "Mengirim Notifikasi..." : "Kirim Notifikasi"}
                </span>
              </button>
            </div>
          </div>

          {/* Kolom Kanan: Pratinjau Live di HP */}
          <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-24 space-y-4">
            <div className="glass-card rounded-3xl p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Smartphone className="h-4 w-4 text-blue-600" />
                  <span>Pratinjau di Layar HP</span>
                </h2>
                <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[10px] font-bold text-slate-500 dark:text-slate-400">
                  Live
                </span>
              </div>

              {/* Simulasi Layar Lockscreen / Shade Notifikasi */}
              <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 p-4 shadow-inner">
                <div className="flex items-center justify-between text-[10px] font-semibold text-slate-300/80 mb-3 px-1">
                  <span>09:41</span>
                  <span>5G • 100%</span>
                </div>

                {/* Kartu Notifikasi */}
                <div className="rounded-2xl bg-white/95 dark:bg-slate-900/95 p-3.5 shadow-lg border border-white/20 space-y-2.5">
                  <div className="flex items-center gap-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={logoUrl?.trim() || "/pwa-icon/192"}
                      alt="Ikon Aplikasi"
                      className="h-5 w-5 rounded-md object-cover bg-blue-600 shrink-0"
                    />
                    <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 truncate">
                      {namaSitus}
                    </span>
                    <span className="text-[10px] text-slate-400 ml-auto shrink-0">
                      Baru saja
                    </span>
                  </div>

                  <div className="space-y-1">
                    <p className="text-xs font-extrabold text-slate-900 dark:text-white leading-snug break-words">
                      {judul.trim() || "Judul notifikasi tampil di sini"}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed break-words line-clamp-3">
                      {isi.trim() ||
                        "Isi pesan singkat notifikasi akan muncul di bagian ini saat diterima peserta."}
                    </p>
                  </div>

                  {infoGambar && (
                    <div className="aspect-[2/1] w-full overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={infoGambar.url}
                        alt="Pratinjau banner"
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}

                  <div className="pt-1 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[10px] text-slate-400">
                    <span className="truncate">Buka: {urlTujuanFinal}</span>
                    <span className="font-bold text-blue-600 dark:text-blue-400 shrink-0 ml-2">
                      Ketuk ↗
                    </span>
                  </div>
                </div>
              </div>

              <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                <strong>Catatan kompatibilitas:</strong> Banner gambar tampil penuh di
                Android Chrome, Windows, &amp; Edge. Di iOS Safari (PWA), sistem Apple
                otomatis menampilkan teks &amp; ikon aplikasi secara rapi.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: NOTIFIKASI OTOMATIS */}
      {tabAktif === "otomatis" && (
        <form onSubmit={simpanPengaturanOtomatis} className="space-y-6">
          {/* 1. Pengingat Harian Peserta Belum Mengerjakan */}
          <div className="glass-card rounded-3xl p-6 sm:p-7 space-y-5 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border border-amber-200/80 dark:border-amber-800/60">
                  <CalendarClock className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                    1. Pengingat Otomatis Peserta Belum Mengerjakan
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                    Mengingatkan peserta yang belum mengerjakan ujian aktif secara berkala sampai soal ditutup.
                  </p>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifPengingatAktif}
                  onChange={(e) => setNotifPengingatAktif(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Aktifkan Pengingat</span>
              </label>
            </div>

            {/* Pengaturan Jadwal, Interval, dan Lama Muncul */}
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  <Clock className="h-3.5 w-3.5 text-blue-600" />
                  <span>Jam Kirim (WIB)</span>
                </label>
                <select
                  value={notifPengingatJam}
                  onChange={(e) => setNotifPengingatJam(Number(e.target.value))}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm font-semibold text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                >
                  {Array.from({ length: 24 }, (_, jam) => (
                    <option key={jam} value={jam}>
                      {String(jam).padStart(2, "0")}:00 WIB{" "}
                      {jam === 8 ? "(Bawaan Pagi)" : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Interval Pengulangan
                </label>
                <select
                  value={notifPengingatIntervalHari}
                  onChange={(e) =>
                    setNotifPengingatIntervalHari(Number(e.target.value))
                  }
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm font-semibold text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                >
                  <option value={1}>Setiap 1 hari sekali (Harian)</option>
                  <option value={2}>Setiap 2 hari sekali</option>
                  <option value={3}>Setiap 3 hari sekali</option>
                  <option value={7}>Setiap 7 hari sekali (Mingguan)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Batas Lama Kemunculan
                </label>
                <select
                  value={notifPengingatMaksHari}
                  onChange={(e) =>
                    setNotifPengingatMaksHari(Number(e.target.value))
                  }
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm font-semibold text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                >
                  <option value={0}>Terus muncul sampai soal ditutup</option>
                  <option value={3}>Maksimal 3 hari</option>
                  <option value={5}>Maksimal 5 hari</option>
                  <option value={7}>Maksimal 7 hari (1 pekan)</option>
                  <option value={14}>Maksimal 14 hari (2 pekan)</option>
                  <option value={30}>Maksimal 30 hari (1 bulan)</option>
                </select>
              </div>
            </div>

            {/* Gaya Cepat Pengingat */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                Gaya Cepat:
              </span>
              {[
                {
                  nama: "Ramah & Mengingatkan",
                  judul: "⏰ Pengingat: {judul}",
                  isi: "Anda belum mengerjakan ujian ini ({jumlah} soal). Yuk kerjakan sebelum ditutup!",
                },
                {
                  nama: "Hitung Mundur",
                  judul: "⏳ {judul} Menunggu Dikerjakan",
                  isi: "Waktu tersisa {sisa_waktu}. Segera selesaikan {jumlah} soal ({durasi}) ya!",
                },
                {
                  nama: "Tegas Deadline",
                  judul: "🚨 Jangan Terlewat: {judul}",
                  isi: "Anda tercatat belum mengerjakan ujian ini. Batas akhir: {sisa_waktu}.",
                },
              ].map((preset) => (
                <button
                  key={preset.nama}
                  type="button"
                  onClick={() => {
                    setNotifPengingatJudul(preset.judul);
                    setNotifPengingatIsi(preset.isi);
                  }}
                  className="rounded-lg border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/40 px-2.5 py-1 text-xs font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/60 transition-colors cursor-pointer"
                >
                  {preset.nama}
                </button>
              ))}
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Judul Pengingat
                </label>
                <input
                  type="text"
                  value={notifPengingatJudul}
                  onChange={(e) => setNotifPengingatJudul(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Isi Pesan Pengingat
                </label>
                <textarea
                  rows={2}
                  value={notifPengingatIsi}
                  onChange={(e) => setNotifPengingatIsi(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                />
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Variabel otomatis: <code>{"{judul}"}</code>,{" "}
                  <code>{"{jumlah}"}</code>, <code>{"{durasi}"}</code>,{" "}
                  <code>{"{kkm}"}</code>, <code>{"{sisa_waktu}"}</code>.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Cron otomatis berjalan tiap <strong>08:00 WIB</strong> (<code>0 1 * * *</code> UTC). Jika memilih jam lain, pastikan cron eksternal memanggil <code>/api/cron/notifikasi</code>.
              </p>

              <button
                type="button"
                onClick={jalankanCronSekarang}
                disabled={sedangJalankanCron}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 px-3.5 py-1.5 text-xs font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/60 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Play className="h-3.5 w-3.5" />
                <span>
                  {sedangJalankanCron
                    ? "Menjalankan..."
                    : "Jalankan Cek & Kirim Sekarang"}
                </span>
              </button>
            </div>
          </div>

          {/* 2. Otomatis Saat Pembahasan Terbuka (Setelah Kuis Ditutup) */}
          <div className="glass-card rounded-3xl p-6 sm:p-7 space-y-5 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200/80 dark:border-emerald-800/60">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                    2. Otomatis Saat Pembahasan Bisa Diakses
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                    Khusus ujian dengan mode pembahasan &ldquo;Setelah Ujian Ditutup&rdquo;. Saat kuis ditutup, peserta langsung mendapat notifikasi menuju halaman pembahasan.
                  </p>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifPembahasanAktif}
                  onChange={(e) => setNotifPembahasanAktif(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Aktifkan</span>
              </label>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Judul Notifikasi Pembahasan
                </label>
                <input
                  type="text"
                  value={notifPembahasanJudul}
                  onChange={(e) => setNotifPembahasanJudul(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Isi Pesan Pembahasan
                </label>
                <textarea
                  rows={2}
                  value={notifPembahasanIsi}
                  onChange={(e) => setNotifPembahasanIsi(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                />
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Variabel otomatis: <code>{"{judul}"}</code>,{" "}
                  <code>{"{kkm}"}</code>. Tautan notifikasi mengarah langsung ke{" "}
                  <code>/ujian/[id]/hasil</code>.
                </p>
              </div>
            </div>
          </div>

          {/* 2B. Pengingat Ujian Terjadwal (Sebelum Mulai) & Cron 5 Menit */}
          <div className="glass-card rounded-3xl p-6 sm:p-7 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border border-amber-200/80 dark:border-amber-800/60">
                  <Bell className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                    Pengingat Ujian Terjadwal (Sebelum Mulai)
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                    Mengirim notifikasi otomatis beberapa menit sebelum ujian terjadwal dimulai.
                  </p>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifSebelumMulaiAktif}
                  onChange={(e) => setNotifSebelumMulaiAktif(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Aktifkan</span>
              </label>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 items-center">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Waktu Kirim Sebelum Mulai
                </label>
                <select
                  value={notifSebelumMulaiMenit}
                  onChange={(e) =>
                    setNotifSebelumMulaiMenit(Number(e.target.value))
                  }
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 text-sm text-slate-900 dark:text-white"
                >
                  <option value={5}>5 menit sebelum mulai</option>
                  <option value={10}>10 menit sebelum mulai</option>
                  <option value={15}>15 menit sebelum mulai</option>
                  <option value={30}>30 menit sebelum mulai</option>
                </select>
              </div>

              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-800/50 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                    Status Cron 5 Menit
                  </span>
                  {cronTerakhirPing ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      Aktif ({new Date(cronTerakhirPing).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })} WIB)
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-full bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/60 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                      Mode Harian 08.00 WIB
                    </span>
                  )}
                </div>

                {cronToken && typeof window !== "undefined" && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const url = `${window.location.origin}/api/cron/notifikasi?token=${cronToken}`;
                        navigator.clipboard?.writeText(url);
                        setCronTersalin(true);
                        window.setTimeout(() => setCronTersalin(false), 2500);
                      }}
                      className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-3 py-1 text-[11px] font-bold text-white cursor-pointer"
                    >
                      <span>
                        {cronTersalin
                          ? "✓ URL Cron Disalin!"
                          : "Salin URL Cron (cron-job.org)"}
                      </span>
                    </button>
                  </div>
                )}
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  Tempel URL di atas ke layanan gratis <strong>cron-job.org</strong> dengan interval <strong>5 menit</strong> agar pengingat 5 menit sebelum ujian berjalan tepat waktu.
                </p>
              </div>
            </div>
          </div>

          {/* 3. Otomatis Saat Ujian Diterbitkan */}
          <div className="glass-card rounded-3xl p-6 sm:p-7 space-y-5 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200/80 dark:border-blue-800/60">
                  <BookOpen className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                    3. Otomatis Saat Ujian Diterbitkan
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                    Setiap ujian diubah ke status aktif/terbit, sistem langsung mengirim push notifikasi ke semua perangkat.
                  </p>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifTerbitAktif}
                  onChange={(e) => setNotifTerbitAktif(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Aktifkan</span>
              </label>
            </div>

            {/* Gaya Cepat */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                Gaya Cepat:
              </span>
              {[
                {
                  nama: "Rapi & Jelas",
                  judul: "📝 Ujian Baru: {judul}",
                  isi: "{jumlah} soal • {durasi}. Sudah dibuka sekarang, yuk kerjakan sebelum terlambat!",
                },
                {
                  nama: "Santai & Mengajak",
                  judul: "🔥 {judul} Sudah Dibuka!",
                  isi: "Siap uji pemahamanmu? Cuma {jumlah} soal ({durasi}), langsung mulai sekarang.",
                },
                {
                  nama: "Tantangan KKM",
                  judul: "🎯 Tantangan Baru: {judul}",
                  isi: "Bisa tembus KKM {kkm}? Klik untuk mulai kerjakan {jumlah} soal sekarang.",
                },
              ].map((preset) => (
                <button
                  key={preset.nama}
                  type="button"
                  onClick={() => {
                    setNotifTerbitJudul(preset.judul);
                    setNotifTerbitIsi(preset.isi);
                  }}
                  className="rounded-lg border border-blue-200 dark:border-blue-800/60 bg-blue-50/70 dark:bg-blue-950/40 px-2.5 py-1 text-xs font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors cursor-pointer"
                >
                  {preset.nama}
                </button>
              ))}
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Judul Template
                </label>
                <input
                  type="text"
                  value={notifTerbitJudul}
                  onChange={(e) => setNotifTerbitJudul(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Isi Pesan Template
                </label>
                <textarea
                  rows={2}
                  value={notifTerbitIsi}
                  onChange={(e) => setNotifTerbitIsi(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                />
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Variabel otomatis: <code>{"{judul}"}</code>,{" "}
                  <code>{"{jumlah}"}</code>, <code>{"{durasi}"}</code>,{" "}
                  <code>{"{kkm}"}</code>.
                </p>
              </div>
            </div>
          </div>

          {/* Tombol Simpan Semua Pengaturan Otomatis */}
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={sedangSimpanOtomatis}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] px-7 py-2.5 text-sm font-bold text-white shadow-md shadow-blue-600/20 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Save className="h-4 w-4" />
              <span>
                {sedangSimpanOtomatis
                  ? "Menyimpan Pengaturan..."
                  : "Simpan Semua Pengaturan Otomatis"}
              </span>
            </button>
          </div>

          {/* 4. Ringkasan Notifikasi Otomatis Bawaan Lainnya */}
          <div className="glass-card rounded-3xl p-6 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <MessageSquareText className="h-4 w-4 text-emerald-600" />
              <span>Notifikasi Otomatis Bawaan Sistem</span>
            </h3>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-emerald-200/70 dark:border-emerald-800/50 bg-emerald-50/40 dark:bg-emerald-950/30 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    Pertanyaan Masuk (Tanya Ustadz)
                  </p>
                  <span className="rounded-full bg-emerald-100 dark:bg-emerald-900/60 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                    Aktif
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Admin &amp; Editor Soal otomatis menerima push notifikasi saat peserta mengirim pertanyaan atau masukan baru.
                </p>
              </div>

              <div className="rounded-2xl border border-emerald-200/70 dark:border-emerald-800/50 bg-emerald-50/40 dark:bg-emerald-950/30 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    Balasan Ustadz / Admin
                  </p>
                  <span className="rounded-full bg-emerald-100 dark:bg-emerald-900/60 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                    Aktif
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Peserta otomatis menerima push notifikasi ketika pertanyaannya dibalas oleh Admin atau Editor Soal.
                </p>
              </div>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
