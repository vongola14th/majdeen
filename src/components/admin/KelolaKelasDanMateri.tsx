"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Award,
  BookOpen,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  FileText,
  Globe,
  Headphones,
  KeyRound,
  Layers,
  Link2,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Send,
  Settings2,
  Sparkles,
  Trash2,
  Undo2,
  Unlink,
  Upload,
  Users,
  Video,
  X,
} from "lucide-react";
import EditorTeksKaya from "@/components/EditorTeksKaya";
import ToastNotifikasi from "@/components/ToastNotifikasi";
import {
  ambilDurasiAudio,
  ambilDurasiYoutube,
  ekstrakYoutubeIdClient,
  formatDurasiLengkap,
} from "@/lib/durasi-media";
import { rapikanTranskrip } from "@/lib/transkrip";
import type {
  ArahTeks,
  BabMateri,
  JenisMediaMateri,
  Kelas,
  Materi,
  ModeAksesKelas,
  ModeAlurKelas,
  PeranPengguna,
  StatusKelas,
  StatusMateri,
} from "@/types/database";

interface KelasAdminItem extends Kelas {
  jumlah_materi: number;
  jumlah_anggota: number;
}

interface UjianTerhubungAdmin {
  ujian_id: string;
  judul_ujian: string;
  status_ujian: string;
  jumlah_soal_aktif?: number;
  nilai_kelulusan?: number;
  jumlah_soal_tampil?: number;
  timer_aktif?: boolean;
  durasi_menit?: number;
  maks_percobaan?: number | null;
  acak_soal?: boolean;
  acak_pilihan?: boolean;
  tampilkan_pembahasan?: "tidak_pernah" | "setelah_ditutup" | "langsung";
  wajib: boolean;
  gerbang: boolean;
  jeda_ulang_menit: number;
}

interface MateriAdminItem extends Materi {
  ujian_terhubung?: UjianTerhubungAdmin[];
  statistik_simak?: { mulai: number; selesai: number };
}

interface AnggotaItem {
  kelas_id: string;
  peserta_id: string;
  sumber: "kode" | "admin";
  bergabung_pada: string;
  nama_lengkap: string;
  email: string;
}

function formatDurasi(detik: number | null): string {
  if (!detik || detik <= 0) return "-";
  const m = Math.floor(detik / 60);
  const s = detik % 60;
  return `${m}m ${String(s).padStart(2, "0")}d`;
}

export default function KelolaKelasDanMateri({
  peran,
}: {
  peran: PeranPengguna;
}) {
  const router = useRouter();
  const adalahAdmin = peran === "admin";
  const adalahDemo = peran === "demo_admin";
  const bolehTulisMateri = peran === "admin" || peran === "editor_soal";

  const [daftarKelas, setDaftarKelas] = useState<KelasAdminItem[]>([]);
  const [kelasTerpilihId, setKelasTerpilihId] = useState<string>("");
  const [daftarMateri, setDaftarMateri] = useState<MateriAdminItem[]>([]);
  const [aksiSoalMemuatId, setAksiSoalMemuatId] = useState<string | null>(null);
  const [modalPilihUjianMateri, setModalPilihUjianMateri] =
    useState<MateriAdminItem | null>(null);
  const [daftarUjianKelas, setDaftarUjianKelas] = useState<
    Array<{ id: string; judul: string; status: string; jumlah_soal?: number }>
  >([]);
  const [memuatUjianKelas, setMemuatUjianKelas] = useState(false);

  // Modal Atur Kuis (Bagian D)
  const [modalAturSoal, setModalAturSoal] = useState<{
    materiId: string;
    ujian: UjianTerhubungAdmin;
  } | null>(null);
  const [aturKkm, setAturKkm] = useState(70);
  const [aturModeSemuaSoal, setAturModeSemuaSoal] = useState(true);
  const [aturJumlahSoal, setAturJumlahSoal] = useState(10);
  const [aturTimerAktif, setAturTimerAktif] = useState(false);
  const [aturDurasiMenit, setAturDurasiMenit] = useState(30);
  const [aturTanpaBatasCoba, setAturTanpaBatasCoba] = useState(true);
  const [aturMaksPercobaan, setAturMaksPercobaan] = useState(3);
  const [aturJedaMenit, setAturJedaMenit] = useState(30);
  const [aturAcakSoal, setAturAcakSoal] = useState(true);
  const [aturAcakPilihan, setAturAcakPilihan] = useState(true);
  const [aturPembahasan, setAturPembahasan] = useState<
    "tidak_pernah" | "setelah_ditutup" | "langsung"
  >("tidak_pernah");
  const [simpanAturMemuat, setSimpanAturMemuat] = useState(false);
  const [memuat, setMemuat] = useState(true);
  const [pesanSukses, setPesanSukses] = useState<string | null>(null);
  const [pesanError, setPesanError] = useState<string | null>(null);

  // Modal Kelas (Admin only)
  const [modalKelasTerbuka, setModalKelasTerbuka] = useState(false);
  const [kelasEditId, setKelasEditId] = useState<string | null>(null);
  const [judulKelas, setJudulKelas] = useState("");
  const [deskripsiKelas, setDeskripsiKelas] = useState("");
  const [modeAksesKelas, setModeAksesKelas] = useState<ModeAksesKelas>("publik");
  const [modeAlurKelas, setModeAlurKelas] = useState<ModeAlurKelas>("bebas");
  const [statusKelas, setStatusKelas] = useState<StatusKelas>("terbit");
  const [urutanKelas, setUrutanKelas] = useState(0);
  const [cekHadirMenit, setCekHadirMenit] = useState<string>("");
  const [simpanKelasMemuat, setSimpanKelasMemuat] = useState(false);

  // Modal Anggota Kelas (Admin only)
  const [modalAnggotaKelas, setModalAnggotaKelas] =
    useState<KelasAdminItem | null>(null);
  const [daftarAnggota, setDaftarAnggota] = useState<AnggotaItem[]>([]);
  const [memuatAnggota, setMemuatAnggota] = useState(false);
  const [emailTambahAnggota, setEmailTambahAnggota] = useState("");
  const [tambahAnggotaMemuat, setTambahAnggotaMemuat] = useState(false);

  // Modal Materi (Admin & Editor Soal)
  const [modalMateriTerbuka, setModalMateriTerbuka] = useState(false);
  const [materiEditId, setMateriEditId] = useState<string | null>(null);
  const [mJudul, setMJudul] = useState("");
  const [mUrutan, setMUrutan] = useState(0);
  const [mJenisMedia, setMJenisMedia] = useState<JenisMediaMateri>("video");
  const [mYoutube, setMYoutube] = useState("");
  const [mAudioPath, setMAudioPath] = useState<string | null>(null);
  const [mDurasiDetik, setMDurasiDetik] = useState<string>("");
  const [mMembacaDurasi, setMMembacaDurasi] = useState(false);
  const [mDurasiError, setMDurasiError] = useState<string | null>(null);
  const durasiReqCounterRef = useRef(0);
  const [mAmbang, setMAmbang] = useState(90);
  const [mRingkasanHtml, setMRingkasanHtml] = useState("");
  const [mRingkasanDir, setMRingkasanDir] = useState<ArahTeks>("auto");
  const [mTranskrip, setMTranskrip] = useState("");
  const [mTranskripSebelumRapikan, setMTranskripSebelumRapikan] = useState<
    string | null
  >(null);
  const [mBabTeks, setMBabTeks] = useState("");
  const [mPdfPath, setMPdfPath] = useState<string | null>(null);
  const [mPdfNama, setMPdfNama] = useState<string | null>(null);
  const [mJadwalRilis, setMJadwalRilis] = useState("");
  const [mTanyaUstadzAktif, setMTanyaUstadzAktif] = useState(true);
  const [mStatus, setMStatus] = useState<StatusMateri>("terbit");
  const [simpanMateriMemuat, setSimpanMateriMemuat] = useState(false);
  const [unggahAsetMemuat, setUnggahAsetMemuat] = useState<"pdf" | "audio" | null>(
    null
  );

  const tampilNotif = useCallback((sukses: string | null, err: string | null) => {
    setPesanSukses(sukses);
    setPesanError(err);
  }, []);

  const tutupNotif = useCallback(() => tampilNotif(null, null), [tampilNotif]);

  const muatKelas = useCallback(async () => {
    setMemuat(true);
    try {
      const res = await fetch("/api/admin/kelas", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.kelas)) {
        setDaftarKelas(data.kelas);
        setKelasTerpilihId((prev) => {
          if (prev && data.kelas.some((k: KelasAdminItem) => k.id === prev)) {
            return prev;
          }
          return data.kelas[0]?.id || "";
        });
      }
    } finally {
      setMemuat(false);
    }
  }, []);

  const muatMateri = useCallback(async (kelasId: string) => {
    if (!kelasId) {
      setDaftarMateri([]);
      return;
    }
    const res = await fetch(
      `/api/admin/materi?kelas_id=${encodeURIComponent(kelasId)}`,
      { cache: "no-store" }
    );
    const data = await res.json();
    if (res.ok && Array.isArray(data.materi)) {
      setDaftarMateri(data.materi);
    }
  }, []);

  useEffect(() => {
    void muatKelas();
  }, [muatKelas]);

  useEffect(() => {
    void muatMateri(kelasTerpilihId);
  }, [kelasTerpilihId, muatMateri]);

  const kelasAktif = daftarKelas.find((k) => k.id === kelasTerpilihId) || null;

  // --- CRUD KELAS ---
  function bukaModalKelasBaru() {
    setKelasEditId(null);
    setJudulKelas("");
    setDeskripsiKelas("");
    setModeAksesKelas("publik");
    setModeAlurKelas("bebas");
    setStatusKelas("terbit");
    setUrutanKelas(daftarKelas.length);
    setCekHadirMenit("");
    setModalKelasTerbuka(true);
  }

  function bukaModalEditKelas(k: KelasAdminItem) {
    setKelasEditId(k.id);
    setJudulKelas(k.judul);
    setDeskripsiKelas(k.deskripsi || "");
    setModeAksesKelas(k.mode_akses);
    setModeAlurKelas(k.mode_alur);
    setStatusKelas(k.status);
    setUrutanKelas(k.urutan);
    setCekHadirMenit(k.cek_hadir_menit ? String(k.cek_hadir_menit) : "");
    setModalKelasTerbuka(true);
  }

  async function simpanKelas(e: React.FormEvent) {
    e.preventDefault();
    setSimpanKelasMemuat(true);
    tampilNotif(null, null);
    try {
      const res = await fetch("/api/admin/kelas", {
        method: kelasEditId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(kelasEditId ? { id: kelasEditId } : {}),
          judul: judulKelas,
          deskripsi: deskripsiKelas,
          mode_akses: modeAksesKelas,
          mode_alur: modeAlurKelas,
          status: statusKelas,
          urutan: urutanKelas,
          cek_hadir_menit: cekHadirMenit ? Number(cekHadirMenit) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        tampilNotif(null, data.error || "Gagal menyimpan kelas.");
        return;
      }
      setModalKelasTerbuka(false);
      tampilNotif(data.pesan || "Kelas berhasil disimpan.", null);
      await muatKelas();
      if (data.kelas?.id) setKelasTerpilihId(data.kelas.id);
    } finally {
      setSimpanKelasMemuat(false);
    }
  }

  async function putarKodeKelas(kelasId: string) {
    if (!confirm("Buat kode gabung baru? Kode lama tidak akan berlaku lagi.")) return;
    const res = await fetch("/api/admin/kelas", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: kelasId, putar_kode: true }),
    });
    const data = await res.json();
    if (!res.ok) {
      tampilNotif(null, data.error || "Gagal memperbarui kode.");
      return;
    }
    tampilNotif("Kode gabung kelas berhasil diperbarui.", null);
    await muatKelas();
  }

  async function hapusKelas(k: KelasAdminItem) {
    if (!confirm(`Hapus kelas "${k.judul}" secara permanen?`)) return;
    const res = await fetch(`/api/admin/kelas?id=${encodeURIComponent(k.id)}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      tampilNotif(null, data.error || "Gagal menghapus kelas.");
      return;
    }
    tampilNotif("Kelas berhasil dihapus.", null);
    await muatKelas();
  }

  // --- KELOLA ANGGOTA KELAS (Admin Only) ---
  async function bukaModalAnggota(k: KelasAdminItem) {
    setModalAnggotaKelas(k);
    setEmailTambahAnggota("");
    setMemuatAnggota(true);
    try {
      const res = await fetch(`/api/admin/kelas/${k.id}/anggota`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.anggota)) {
        setDaftarAnggota(data.anggota);
      }
    } finally {
      setMemuatAnggota(false);
    }
  }

  async function tambahAnggotaManual(e: React.FormEvent) {
    e.preventDefault();
    if (!modalAnggotaKelas || !emailTambahAnggota.trim()) return;
    setTambahAnggotaMemuat(true);
    try {
      const res = await fetch(
        `/api/admin/kelas/${modalAnggotaKelas.id}/anggota`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: emailTambahAnggota.trim() }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        tampilNotif(null, data.error || "Gagal menambah anggota.");
        return;
      }
      setEmailTambahAnggota("");
      tampilNotif("Peserta berhasil ditambahkan ke kelas.", null);
      await bukaModalAnggota(modalAnggotaKelas);
      await muatKelas();
    } finally {
      setTambahAnggotaMemuat(false);
    }
  }

  async function keluarkanAnggota(pesertaId: string) {
    if (!modalAnggotaKelas) return;
    if (!confirm("Keluarkan peserta ini dari Kelas Privat?")) return;
    const res = await fetch(
      `/api/admin/kelas/${modalAnggotaKelas.id}/anggota?peserta_id=${encodeURIComponent(
        pesertaId
      )}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      tampilNotif("Peserta dikeluarkan dari kelas.", null);
      await bukaModalAnggota(modalAnggotaKelas);
      await muatKelas();
    }
  }

  // E1: Deteksi durasi YouTube otomatis tiap kali link berubah (debounce 500ms)
  useEffect(() => {
    if (!modalMateriTerbuka || mJenisMedia !== "video") return;
    const teks = mYoutube.trim();
    if (!teks) {
      setMDurasiDetik("");
      setMDurasiError(null);
      setMMembacaDurasi(false);
      return;
    }

    const reqId = ++durasiReqCounterRef.current;
    setMDurasiDetik("");
    setMDurasiError(null);

    const videoId = ekstrakYoutubeIdClient(teks);
    if (!videoId) {
      setMMembacaDurasi(false);
      setMDurasiError("Format URL atau ID YouTube belum valid.");
      return;
    }

    setMMembacaDurasi(true);
    const timer = window.setTimeout(() => {
      ambilDurasiYoutube(videoId)
        .then((dur) => {
          if (durasiReqCounterRef.current !== reqId) return;
          setMDurasiDetik(String(dur));
          setMDurasiError(null);
        })
        .catch((err: unknown) => {
          if (durasiReqCounterRef.current !== reqId) return;
          setMDurasiError(
            err instanceof Error
              ? err.message
              : "Gagal membaca durasi video YouTube."
          );
        })
        .finally(() => {
          if (durasiReqCounterRef.current === reqId) {
            setMMembacaDurasi(false);
          }
        });
    }, 500);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mYoutube, mJenisMedia, modalMateriTerbuka]);

  // --- CRUD MATERI ---
  function bukaModalMateriBaru() {
    if (!kelasTerpilihId) return;
    durasiReqCounterRef.current += 1;
    setMateriEditId(null);
    setMJudul("");
    setMUrutan(daftarMateri.length);
    setMJenisMedia("video");
    setMYoutube("");
    setMAudioPath(null);
    setMDurasiDetik("");
    setMDurasiError(null);
    setMMembacaDurasi(false);
    setMAmbang(90);
    setMRingkasanHtml("");
    setMRingkasanDir("auto");
    setMTranskrip("");
    setMTranskripSebelumRapikan(null);
    setMBabTeks("");
    setMPdfPath(null);
    setMPdfNama(null);
    setMJadwalRilis("");
    setMTanyaUstadzAktif(true);
    setMStatus("terbit");
    setModalMateriTerbuka(true);
  }

  function bukaModalEditMateri(m: MateriAdminItem) {
    durasiReqCounterRef.current += 1;
    setMateriEditId(m.id);
    setMJudul(m.judul);
    setMUrutan(m.urutan);
    setMJenisMedia(m.jenis_media);
    setMYoutube(m.youtube_video_id || "");
    setMAudioPath(m.audio_path);
    setMDurasiDetik(m.durasi_detik ? String(m.durasi_detik) : "");
    setMDurasiError(null);
    setMMembacaDurasi(false);
    setMAmbang(m.ambang_selesai_persen);
    setMRingkasanHtml(m.ringkasan_html || "");
    setMRingkasanDir(m.ringkasan_dir || "auto");
    setMTranskrip(m.transkrip || "");
    setMTranskripSebelumRapikan(null);
    setMBabTeks(
      (m.bab_json || [])
        .map((b) => {
          const mm = String(Math.floor(b.detik / 60)).padStart(2, "0");
          const ss = String(b.detik % 60).padStart(2, "0");
          return `${mm}:${ss} ${b.judul}`;
        })
        .join("\n")
    );
    setMPdfPath(m.lampiran_pdf_path);
    setMPdfNama(m.lampiran_nama);
    setMJadwalRilis(
      m.jadwal_rilis ? new Date(m.jadwal_rilis).toISOString().slice(0, 16) : ""
    );
    setMTanyaUstadzAktif(Boolean(m.tanya_ustadz_aktif));
    setMStatus(m.status);
    setModalMateriTerbuka(true);
  }

  function parseBabTeks(teks: string): BabMateri[] {
    return teks
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const match = line.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s+(.+)$/);
        if (!match) return null;
        const a = parseInt(match[1], 10);
        const b = parseInt(match[2], 10);
        const c = match[3] ? parseInt(match[3], 10) : null;
        const detik = c !== null ? a * 3600 + b * 60 + c : a * 60 + b;
        return { detik, judul: match[4].trim() };
      })
      .filter((x): x is BabMateri => x !== null);
  }

  async function unggahAset(file: File, jenis: "pdf" | "audio") {
    setUnggahAsetMemuat(jenis);
    tampilNotif(null, null);
    try {
      let durasiAudioTerbaca: number | null = null;
      if (jenis === "audio") {
        try {
          durasiAudioTerbaca = await ambilDurasiAudio(file);
        } catch (err) {
          tampilNotif(
            null,
            err instanceof Error
              ? err.message
              : "Gagal membaca durasi berkas audio."
          );
          return;
        }

        if (mJenisMedia === "video") {
          const durasiVideo = Number(mDurasiDetik);
          if (durasiVideo > 0 && Math.abs(durasiAudioTerbaca - durasiVideo) > 2) {
            tampilNotif(
              null,
              `Audio mode hemat ditolak: selisih durasi audio (${formatDurasiLengkap(
                durasiAudioTerbaca
              )}) dengan video (${formatDurasiLengkap(
                durasiVideo
              )}) lebih dari 2 detik.`
            );
            return;
          }
        }
      }

      const fd = new FormData();
      fd.append("jenis", jenis);
      fd.append("file", file);
      const res = await fetch("/api/admin/materi/aset", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        tampilNotif(null, data.error || "Gagal mengunggah berkas.");
        return;
      }
      if (jenis === "pdf") {
        setMPdfPath(data.path);
        setMPdfNama(data.nama);
      } else {
        setMAudioPath(data.path);
        if (mJenisMedia === "audio" && durasiAudioTerbaca) {
          setMDurasiDetik(String(durasiAudioTerbaca));
          setMDurasiError(null);
        }
      }
      tampilNotif(`Berkas ${jenis.toUpperCase()} berhasil diunggah.`, null);
    } finally {
      setUnggahAsetMemuat(null);
    }
  }

  async function simpanMateri(e: React.FormEvent) {
    e.preventDefault();
    if (!kelasTerpilihId) return;

    const durasiAngka = Number(mDurasiDetik);
    if (mJenisMedia !== "teks" && (!Number.isFinite(durasiAngka) || durasiAngka < 1)) {
      tampilNotif(
        null,
        mMembacaDurasi
          ? "Tunggu pembacaan durasi media selesai terlebih dahulu."
          : "Durasi media belum terbaca. Pastikan link YouTube/audio valid atau isi manual pada status Draf."
      );
      return;
    }

    setSimpanMateriMemuat(true);
    tampilNotif(null, null);
    try {
      const res = await fetch("/api/admin/materi", {
        method: materiEditId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(materiEditId ? { id: materiEditId } : {}),
          kelas_id: kelasTerpilihId,
          judul: mJudul,
          urutan: mUrutan,
          jenis_media: mJenisMedia,
          youtube_video_id: mJenisMedia === "video" ? mYoutube : null,
          audio_path: mAudioPath,
          durasi_detik: mJenisMedia === "teks" ? null : Math.floor(durasiAngka),
          ambang_selesai_persen: mAmbang,
          bab_json: parseBabTeks(mBabTeks),
          ringkasan_html: mRingkasanHtml,
          ringkasan_dir: mRingkasanDir,
          transkrip: mTranskrip,
          lampiran_pdf_path: mPdfPath,
          lampiran_nama: mPdfNama,
          jadwal_rilis: mJadwalRilis ? new Date(mJadwalRilis).toISOString() : null,
          tanya_ustadz_aktif: mTanyaUstadzAktif,
          status: mStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        tampilNotif(null, data.error || "Gagal menyimpan materi.");
        return;
      }
      setModalMateriTerbuka(false);
      tampilNotif(data.pesan || "Materi berhasil disimpan.", null);
      await muatMateri(kelasTerpilihId);
      await muatKelas();
    } finally {
      setSimpanMateriMemuat(false);
    }
  }

  async function hapusMateri(m: MateriAdminItem) {
    if (!confirm(`Hapus materi "${m.judul}"?`)) return;
    const res = await fetch(`/api/admin/materi?id=${encodeURIComponent(m.id)}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      tampilNotif(null, data.error || "Gagal menghapus materi.");
      return;
    }
    tampilNotif("Materi berhasil dihapus.", null);
    await muatMateri(kelasTerpilihId);
    await muatKelas();
  }

  function salinTautanGabung(kode: string) {
    const url = `${window.location.origin}/materi?kode=${kode}`;
    void navigator.clipboard.writeText(url);
    tampilNotif(`Tautan gabung disalin: ${url}`, null);
  }

  // --- BAGIAN C: AKSI SOAL LANGSUNG DARI MATERI ---
  async function buatSoalDariMateri(m: MateriAdminItem) {
    setAksiSoalMemuatId(m.id);
    tampilNotif(null, null);
    try {
      const res = await fetch(`/api/admin/materi/${m.id}/soal`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) {
        tampilNotif(null, data.error || "Gagal membuat paket soal.");
        return;
      }
      if (data.ujian_id) {
        router.push(`/admin/ujian/${data.ujian_id}/soal`);
      }
    } finally {
      setAksiSoalMemuatId(null);
    }
  }

  async function bukaModalPakaiUjianAda(m: MateriAdminItem) {
    setModalPilihUjianMateri(m);
    setMemuatUjianKelas(true);
    try {
      const res = await fetch("/api/admin/ujian", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.ujian)) {
        const kandidat = data.ujian.filter(
          (u: {
            id: string;
            kelas_id?: string | null;
            ujian_materi?: Array<{ materi_id: string; gerbang: boolean }>;
          }) => {
            if (u.kelas_id !== m.kelas_id) return false;
            const gerbangLain = (u.ujian_materi || []).some(
              (r) => r.gerbang && r.materi_id !== m.id
            );
            return !gerbangLain;
          }
        );
        setDaftarUjianKelas(kandidat);
      } else {
        setDaftarUjianKelas([]);
      }
    } finally {
      setMemuatUjianKelas(false);
    }
  }

  async function tautkanUjianAda(materiId: string, ujianId: string) {
    setAksiSoalMemuatId(materiId);
    tampilNotif(null, null);
    try {
      const res = await fetch(`/api/admin/materi/${materiId}/soal`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ujian_id: ujianId }),
      });
      const data = await res.json();
      if (!res.ok) {
        tampilNotif(null, data.error || "Gagal menautkan ujian.");
        return;
      }
      setModalPilihUjianMateri(null);
      tampilNotif(data.pesan || "Ujian berhasil ditautkan.", null);
      await muatMateri(kelasTerpilihId);
    } finally {
      setAksiSoalMemuatId(null);
    }
  }

  async function ubahStatusSoalMateri(
    materiId: string,
    ujianId: string,
    status: "terbit" | "draf"
  ) {
    setAksiSoalMemuatId(materiId);
    tampilNotif(null, null);
    try {
      const res = await fetch(`/api/admin/materi/${materiId}/soal`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ujian_id: ujianId, status }),
      });
      const data = await res.json();
      if (!res.ok) {
        tampilNotif(null, data.error || "Gagal mengubah status soal.");
        return;
      }
      tampilNotif(data.pesan || "Status soal diperbarui.", null);
      await muatMateri(kelasTerpilihId);
    } finally {
      setAksiSoalMemuatId(null);
    }
  }

  async function lepasSoalMateri(materiId: string, ujianId: string) {
    if (!confirm("Lepaskan tautan soal ini dari materi? (Paket ujian tetap tersimpan di Ujian & Bank Soal)")) {
      return;
    }
    setAksiSoalMemuatId(materiId);
    tampilNotif(null, null);
    try {
      const res = await fetch(
        `/api/admin/materi/${materiId}/soal?ujian_id=${encodeURIComponent(ujianId)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        tampilNotif(null, data.error || "Gagal melepas tautan soal.");
        return;
      }
      tampilNotif(data.pesan || "Tautan soal dilepaskan.", null);
      await muatMateri(kelasTerpilihId);
    } finally {
      setAksiSoalMemuatId(null);
    }
  }

  function bukaModalAtur(materiId: string, u: UjianTerhubungAdmin) {
    setModalAturSoal({ materiId, ujian: u });
    setAturKkm(u.nilai_kelulusan ?? 70);
    const jml = u.jumlah_soal_tampil ?? 200;
    setAturModeSemuaSoal(jml >= 200);
    setAturJumlahSoal(jml >= 200 ? 10 : jml);
    setAturTimerAktif(Boolean(u.timer_aktif));
    setAturDurasiMenit(u.durasi_menit ?? 30);
    const tanpaBatas = u.maks_percobaan === null || u.maks_percobaan === undefined;
    setAturTanpaBatasCoba(tanpaBatas);
    setAturMaksPercobaan(tanpaBatas ? 3 : Number(u.maks_percobaan));
    setAturJedaMenit(u.jeda_ulang_menit ?? 30);
    setAturAcakSoal(u.acak_soal !== false);
    setAturAcakPilihan(u.acak_pilihan !== false);
    setAturPembahasan(u.tampilkan_pembahasan || "tidak_pernah");
  }

  async function simpanAturSoal(e: React.FormEvent) {
    e.preventDefault();
    if (!modalAturSoal) return;
    setSimpanAturMemuat(true);
    tampilNotif(null, null);
    try {
      const res = await fetch(
        `/api/admin/materi/${modalAturSoal.materiId}/soal`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ujian_id: modalAturSoal.ujian.ujian_id,
            pengaturan: {
              nilai_kelulusan: aturKkm,
              jumlah_soal_tampil: aturModeSemuaSoal ? 200 : aturJumlahSoal,
              timer_aktif: aturTimerAktif,
              ...(aturTimerAktif ? { durasi_menit: aturDurasiMenit } : {}),
              maks_percobaan: aturTanpaBatasCoba ? null : aturMaksPercobaan,
              jeda_ulang_menit: aturJedaMenit,
              acak_soal: aturAcakSoal,
              acak_pilihan: aturAcakPilihan,
              tampilkan_pembahasan: aturPembahasan,
            },
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        tampilNotif(null, data.error || "Gagal menyimpan pengaturan soal.");
        return;
      }
      setModalAturSoal(null);
      tampilNotif(data.pesan || "Pengaturan soal materi diperbarui.", null);
      await muatMateri(kelasTerpilihId);
    } finally {
      setSimpanAturMemuat(false);
    }
  }

  return (
    <div className="space-y-6">
      <ToastNotifikasi
        pesanSukses={pesanSukses}
        pesanError={pesanError}
        onTutup={tutupNotif}
      />

      {adalahDemo && (
        <div className="rounded-2xl border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-xs font-semibold text-amber-800 dark:text-amber-300">
          Mode Demo Admin (Hanya Baca): Kode gabung kelas dan data anggota disembunyikan untuk keamanan.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* KOLOM KIRI: DAFTAR KELAS */}
        <div className="lg:col-span-4 glass-card rounded-3xl p-5 border border-slate-200/80 dark:border-white/[0.08] space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
              Daftar Kelas ({daftarKelas.length})
            </h2>
            {adalahAdmin && (
              <button
                type="button"
                onClick={bukaModalKelasBaru}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-blue-500 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Kelas</span>
              </button>
            )}
          </div>

          {memuat ? (
            <div className="py-8 flex justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
            </div>
          ) : daftarKelas.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
              Belum ada kelas. Buat kelas pertama untuk mulai menambahkan materi.
            </p>
          ) : (
            <div className="space-y-2">
              {daftarKelas.map((k) => {
                const aktif = k.id === kelasTerpilihId;
                return (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => setKelasTerpilihId(k.id)}
                    className={`w-full text-left rounded-2xl border p-3.5 transition-all cursor-pointer ${
                      aktif
                        ? "border-blue-500 bg-blue-50/70 dark:bg-blue-950/40 shadow-sm"
                        : "border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-slate-900/50 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {k.judul}
                      </span>
                      <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600 dark:text-slate-300">
                        {k.status}
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        {k.mode_akses === "tertutup" ? (
                          <Lock className="h-3 w-3 text-amber-500" />
                        ) : (
                          <Globe className="h-3 w-3 text-emerald-500" />
                        )}
                        {k.mode_akses === "tertutup" ? "privat" : "publik"}
                      </span>
                      <span>•</span>
                      <span>{k.jumlah_materi} materi</span>
                      {k.mode_akses === "tertutup" && (
                        <>
                          <span>•</span>
                          <span>{k.jumlah_anggota} anggota</span>
                        </>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* KOLOM KANAN: DETAIL KELAS & DAFTAR MATERI */}
        <div className="lg:col-span-8 space-y-5">
          {!kelasAktif ? (
            <div className="glass-card rounded-3xl p-10 text-center text-sm text-slate-500">
              Pilih kelas di sebelah kiri untuk mengelola materinya.
            </div>
          ) : (
            <>
              {/* Info Header Kelas Terpilih */}
              <div className="glass-card rounded-3xl p-5 sm:p-6 border border-slate-200/80 dark:border-white/[0.08] space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 dark:bg-blue-950/60 px-2.5 py-0.5 text-[11px] font-bold text-blue-700 dark:text-blue-300">
                        <Layers className="h-3 w-3" />
                        Alur {kelasAktif.mode_alur}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-bold text-slate-600 dark:text-slate-300 capitalize">
                        {kelasAktif.mode_akses === "tertutup" ? "Privat" : "Publik"}
                      </span>
                    </div>
                    <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
                      {kelasAktif.judul}
                    </h2>
                    {kelasAktif.deskripsi && (
                      <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                        {kelasAktif.deskripsi}
                      </p>
                    )}
                  </div>

                  {adalahAdmin && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {kelasAktif.mode_akses === "tertutup" && (
                        <button
                          type="button"
                          onClick={() => bukaModalAnggota(kelasAktif)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
                        >
                          <Users className="h-3.5 w-3.5 text-blue-600" />
                          <span>Anggota ({kelasAktif.jumlah_anggota})</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => bukaModalEditKelas(kelasAktif)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => hapusKelas(kelasAktif)}
                        className="inline-flex items-center gap-1 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/40 px-2.5 py-1.5 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-100 cursor-pointer"
                        title="Hapus Kelas"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Kotak Kode Gabung (HANYA Admin penuh & Kelas Tertutup) */}
                {adalahAdmin &&
                  kelasAktif.mode_akses === "tertutup" &&
                  kelasAktif.kode_gabung && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-200/80 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/30 p-3.5">
                      <div className="flex items-center gap-2.5">
                        <KeyRound className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                            Kode Gabung Kelas Privat
                          </p>
                          <p className="font-mono text-base font-black tracking-[0.2em] text-slate-900 dark:text-white">
                            {kelasAktif.kode_gabung}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => salinTautanGabung(kelasAktif.kode_gabung!)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-500 cursor-pointer"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          <span>Salin Tautan Gabung</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => putarKodeKelas(kelasAktif.id)}
                          className="inline-flex items-center gap-1 rounded-xl border border-amber-300 dark:border-amber-800 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-amber-700 dark:text-amber-300 hover:bg-amber-50 cursor-pointer"
                          title="Putar Kode Baru"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
              </div>

              {/* Daftar Materi Kelas */}
              <div className="glass-card rounded-3xl p-5 sm:p-6 border border-slate-200/80 dark:border-white/[0.08] space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Materi Pembelajaran ({daftarMateri.length})
                  </h3>
                  {bolehTulisMateri && (
                    <button
                      type="button"
                      onClick={bukaModalMateriBaru}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-500 cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Tambah Materi</span>
                    </button>
                  )}
                </div>

                {daftarMateri.length === 0 ? (
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
                    Belum ada materi di kelas ini. Klik <strong>Tambah Materi</strong> untuk membuat rekaman baru.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {daftarMateri.map((m, idx) => {
                      const IkonMedia =
                        m.jenis_media === "video"
                          ? Video
                          : m.jenis_media === "audio"
                          ? Headphones
                          : FileText;
                      const soalTerhubung = m.ujian_terhubung || [];
                      const sedangAksiSoal = aksiSoalMemuatId === m.id;
                      return (
                        <div
                          key={m.id}
                          className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/75 dark:bg-slate-900/60 p-4 space-y-3"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-start gap-3 min-w-0">
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/60 text-xs font-black text-blue-700 dark:text-blue-300">
                                {idx + 1}
                              </span>
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                    {m.judul}
                                  </h4>
                                  <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600 dark:text-slate-300">
                                    {m.status}
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                                  <span className="inline-flex items-center gap-1 capitalize">
                                    <IkonMedia className="h-3 w-3 text-blue-500" />
                                    {m.jenis_media}
                                  </span>
                                  <span>•</span>
                                  <span>Durasi: {formatDurasi(m.durasi_detik)}</span>
                                  {m.statistik_simak && (
                                    <>
                                      <span>•</span>
                                      <span>
                                        Tuntas: {m.statistik_simak.selesai}/
                                        {m.statistik_simak.mulai}
                                      </span>
                                    </>
                                  )}
                                  {m.lampiran_pdf_path && (
                                    <span className="rounded bg-blue-50 dark:bg-blue-950/60 px-1.5 py-0.5 font-bold text-blue-600 dark:text-blue-300">
                                      PDF
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0 justify-end">
                              <Link
                                href={`/materi/${m.id}`}
                                target="_blank"
                                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                                title="Pratinjau di Portal Peserta"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </Link>
                              {bolehTulisMateri && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => bukaModalEditMateri(m)}
                                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                    <span>Edit</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => hapusMateri(m)}
                                    className="inline-flex items-center gap-1 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/40 px-2.5 py-1.5 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-100 cursor-pointer"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>

                          {/* Bagian C: Baris Koneksi Soal & Gerbang KKM */}
                          <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex flex-col gap-2">
                            {soalTerhubung.length === 0 ? (
                              bolehTulisMateri ? (
                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={sedangAksiSoal}
                                    onClick={() => buatSoalDariMateri(m)}
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800/60 px-3 py-1.5 text-xs font-bold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 disabled:opacity-60 cursor-pointer"
                                  >
                                    {sedangAksiSoal ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <Plus className="h-3.5 w-3.5" />
                                    )}
                                    <span>Buat soal</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={sedangAksiSoal}
                                    onClick={() => bukaModalPakaiUjianAda(m)}
                                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                                  >
                                    <Link2 className="h-3.5 w-3.5" />
                                    <span>Pakai ujian yang ada</span>
                                  </button>
                                </div>
                              ) : (
                                <span className="text-[11px] text-slate-400">
                                  Belum ada soal terhubung.
                                </span>
                              )
                            ) : (
                              <div className="space-y-2">
                                {soalTerhubung.map((u) => {
                                  const ringkasanAturan = [
                                    `KKM ${u.nilai_kelulusan ?? 70}`,
                                    (u.jumlah_soal_tampil ?? 200) >= 200
                                      ? "semua soal"
                                      : `${u.jumlah_soal_tampil} soal`,
                                    u.timer_aktif
                                      ? `${u.durasi_menit ?? 30} mnt`
                                      : "tanpa timer",
                                    `${
                                      u.maks_percobaan === null ||
                                      u.maks_percobaan === undefined
                                        ? "ulang tanpa batas"
                                        : `maks ${u.maks_percobaan}×`
                                    }, jeda ${u.jeda_ulang_menit ?? 30} mnt`,
                                  ].join(" • ");
                                  return (
                                    <div
                                      key={u.ujian_id}
                                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 px-3 py-2"
                                    >
                                      <div className="min-w-0 space-y-0.5">
                                        <div className="flex flex-wrap items-center gap-2">
                                          <Award className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                                          <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                                            {u.judul_ujian}
                                          </span>
                                          {u.status_ujian === "terbit" ? (
                                            <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/70 px-2 py-0.5 text-[10px] font-black text-emerald-700 dark:text-emerald-300">
                                              Gerbang KKM aktif ({u.jumlah_soal_aktif ?? 0} soal)
                                            </span>
                                          ) : (
                                            <span className="rounded-full bg-amber-100 dark:bg-amber-950/70 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                                              Draf • {u.jumlah_soal_aktif ?? 0} soal
                                            </span>
                                          )}
                                        </div>
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 pl-5">
                                          {ringkasanAturan}
                                        </p>
                                      </div>

                                      {bolehTulisMateri && (
                                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                          <button
                                            type="button"
                                            disabled={sedangAksiSoal}
                                            onClick={() => bukaModalAtur(m.id, u)}
                                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:border-indigo-400 cursor-pointer"
                                          >
                                            <Settings2 className="h-3 w-3" />
                                            <span>Atur</span>
                                          </button>
                                          <Link
                                            href={`/admin/ujian/${u.ujian_id}/soal`}
                                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:border-blue-400"
                                          >
                                            <BookOpen className="h-3 w-3" />
                                            <span>Isi soal</span>
                                          </Link>
                                          {u.status_ujian !== "terbit" && (
                                            <button
                                              type="button"
                                              disabled={sedangAksiSoal}
                                              onClick={() =>
                                                ubahStatusSoalMateri(m.id, u.ujian_id, "terbit")
                                              }
                                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-500 disabled:opacity-60 cursor-pointer"
                                            >
                                              <Send className="h-3 w-3" />
                                              <span>Terbitkan</span>
                                            </button>
                                          )}
                                          <button
                                            type="button"
                                            disabled={sedangAksiSoal}
                                            onClick={() => lepasSoalMateri(m.id, u.ujian_id)}
                                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-2.5 py-1 text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-100 disabled:opacity-60 cursor-pointer"
                                          >
                                            <Unlink className="h-3 w-3" />
                                            <span>Lepas</span>
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}

                                {kelasAktif.mode_alur === "bebas" && (
                                  <p className="text-[11px] text-amber-700 dark:text-amber-400">
                                    Catatan: kelas ini bermode <strong>Alur Bebas</strong>, sehingga gerbang KKM belum mengunci materi berikutnya sampai kelas diubah ke <strong>Alur Bertingkat</strong>.
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* MODAL FORM KELAS */}
      {modalKelasTerbuka && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                {kelasEditId ? "Edit Kelas" : "Buat Kelas Baru"}
              </h3>
              <button
                type="button"
                onClick={() => setModalKelasTerbuka(false)}
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={simpanKelas} className="space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1">Judul Kelas *</label>
                <input
                  type="text"
                  required
                  value={judulKelas}
                  onChange={(e) => setJudulKelas(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm"
                  placeholder="Contoh: Dauroh Tauhid Dasar"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Deskripsi</label>
                <textarea
                  rows={2}
                  value={deskripsiKelas}
                  onChange={(e) => setDeskripsiKelas(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Mode Akses</label>
                  <select
                    value={modeAksesKelas}
                    onChange={(e) =>
                      setModeAksesKelas(e.target.value as ModeAksesKelas)
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                  >
                    <option value="publik">Publik (Semua Peserta)</option>
                    <option value="tertutup">Privat (Kode Gabung)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">Mode Alur</label>
                  <select
                    value={modeAlurKelas}
                    onChange={(e) =>
                      setModeAlurKelas(e.target.value as ModeAlurKelas)
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                  >
                    <option value="bebas">Bebas (Acak)</option>
                    <option value="bertingkat">Bertingkat (Berurutan)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Status</label>
                  <select
                    value={statusKelas}
                    onChange={(e) => setStatusKelas(e.target.value as StatusKelas)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                  >
                    <option value="terbit">Terbit</option>
                    <option value="draf">Draf</option>
                    <option value="arsip">Arsip</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Urutan</label>
                  <input
                    type="number"
                    min={0}
                    value={urutanKelas}
                    onChange={(e) => setUrutanKelas(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    Cek Hadir (mnt)
                  </label>
                  <input
                    type="number"
                    min={3}
                    max={60}
                    value={cekHadirMenit}
                    onChange={(e) => setCekHadirMenit(e.target.value)}
                    placeholder="Opsional"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalKelasTerbuka(false)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={simpanKelasMemuat}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
                >
                  {simpanKelasMemuat && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>Simpan Kelas</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL KELOLA ANGGOTA KELAS (Admin Only) */}
      {modalAnggotaKelas && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Anggota Kelas: {modalAnggotaKelas.judul}
                </h3>
                <p className="text-xs text-slate-500">
                  Tambah atau keluarkan peserta dari Kelas Privat ini.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalAnggotaKelas(null)}
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={tambahAnggotaManual} className="flex gap-2">
              <input
                type="email"
                required
                value={emailTambahAnggota}
                onChange={(e) => setEmailTambahAnggota(e.target.value)}
                placeholder="Email peserta terdaftar..."
                className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs sm:text-sm"
              />
              <button
                type="submit"
                disabled={tambahAnggotaMemuat}
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
              >
                Tambah
              </button>
            </form>

            {memuatAnggota ? (
              <div className="py-6 flex justify-center">
                <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
              </div>
            ) : daftarAnggota.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-4">
                Belum ada peserta yang bergabung ke kelas ini.
              </p>
            ) : (
              <div className="space-y-2">
                {daftarAnggota.map((a) => (
                  <div
                    key={a.peserta_id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 p-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {a.nama_lengkap}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {a.email} • via {a.sumber}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => keluarkanAnggota(a.peserta_id)}
                      className="rounded-lg bg-rose-50 dark:bg-rose-950/50 px-2.5 py-1 text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-100 cursor-pointer"
                    >
                      Keluarkan
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL FORM MATERI */}
      {modalMateriTerbuka && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                {materiEditId ? "Edit Materi" : "Tambah Materi Baru"}
              </h3>
              <button
                type="button"
                onClick={() => setModalMateriTerbuka(false)}
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={simpanMateri} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-3">
                  <label className="block text-xs font-bold mb-1">
                    Judul Materi *
                  </label>
                  <input
                    type="text"
                    required
                    value={mJudul}
                    onChange={(e) => setMJudul(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Urutan</label>
                  <input
                    type="number"
                    min={0}
                    value={mUrutan}
                    onChange={(e) => setMUrutan(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Jenis Media</label>
                  <select
                    value={mJenisMedia}
                    onChange={(e) =>
                      setMJenisMedia(e.target.value as JenisMediaMateri)
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                  >
                    <option value="video">Video YouTube</option>
                    <option value="audio">Audio MP3 / M4A</option>
                    <option value="teks">Teks / PDF Saja</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Status</label>
                  <select
                    value={mStatus}
                    onChange={(e) => setMStatus(e.target.value as StatusMateri)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                  >
                    <option value="terbit">Terbit</option>
                    <option value="draf">Draf</option>
                    <option value="arsip">Arsip</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    Ambang Selesai (%)
                  </label>
                  <input
                    type="number"
                    min={50}
                    max={100}
                    value={mAmbang}
                    onChange={(e) => setMAmbang(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {mJenisMedia === "video" && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold mb-1">
                      URL / ID YouTube *
                    </label>
                    <input
                      type="text"
                      required
                      value={mYoutube}
                      onChange={(e) => setMYoutube(e.target.value)}
                      placeholder="https://youtu.be/... atau 11 karakter ID"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      Durasi Otomatis
                    </label>
                    {mDurasiError && mStatus === "draf" ? (
                      <input
                        type="number"
                        min={1}
                        value={mDurasiDetik}
                        onChange={(e) => setMDurasiDetik(e.target.value)}
                        placeholder="Isi manual (detik)"
                        className="w-full rounded-xl border border-amber-400 dark:border-amber-700 bg-amber-50/50 dark:bg-amber-950/30 px-3 py-2 text-sm font-bold"
                      />
                    ) : (
                      <div className="flex h-[38px] items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/70 px-3 text-sm font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                        {mMembacaDurasi ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600 shrink-0" />
                            <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                              Membaca durasi…
                            </span>
                          </>
                        ) : (
                          <>
                            <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                            <span>
                              {mDurasiDetik
                                ? formatDurasiLengkap(Number(mDurasiDetik))
                                : "—"}
                            </span>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                  {mDurasiError && (
                    <p className="sm:col-span-3 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                      ⚠️ {mDurasiError}{" "}
                      {mStatus === "draf"
                        ? "Karena status Draf, Anda dapat mengisi durasi manual sementara."
                        : "Ubah ke Draf jika ingin mengisi manual sementara."}
                    </p>
                  )}
                </div>
              )}

              {/* Upload Audio (Wajib untuk jenis audio, opsional Mode Hemat untuk video) */}
              {mJenisMedia !== "teks" && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold">
                      {mJenisMedia === "audio"
                        ? "Berkas Audio MP3/M4A (Wajib, maks 50 MB)"
                        : "Berkas Audio Mode Hemat Kuota (Opsional, MP3/M4A maks 50 MB)"}
                    </label>
                    {mAudioPath && (
                      <button
                        type="button"
                        onClick={() => setMAudioPath(null)}
                        className="text-[11px] font-bold text-rose-600 cursor-pointer"
                      >
                        Hapus Audio
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-bold cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                      <Upload className="h-3.5 w-3.5" />
                      <span>
                        {unggahAsetMemuat === "audio"
                          ? "Mengunggah..."
                          : "Pilih MP3 / M4A"}
                      </span>
                      <input
                        type="file"
                        accept=".mp3,.m4a,audio/mpeg,audio/mp4"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void unggahAset(f, "audio");
                        }}
                      />
                    </label>
                    {mAudioPath && (
                      <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400">
                        ✓ {mAudioPath}
                      </span>
                    )}
                  </div>
                  {mJenisMedia === "audio" && (
                    <div className="pt-1 flex items-center gap-2 text-xs">
                      <span className="font-bold text-slate-600 dark:text-slate-300">
                        Durasi Audio Terdeteksi:
                      </span>
                      <span className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 font-mono font-bold text-slate-800 dark:text-slate-100">
                        {mDurasiDetik
                          ? formatDurasiLengkap(Number(mDurasiDetik))
                          : "Otomatis setelah pilih berkas"}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Upload PDF Lampiran */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold">
                    Lampiran PDF Privat (Opsional, maks 10 MB)
                  </label>
                  {mPdfPath && (
                    <button
                      type="button"
                      onClick={() => {
                        setMPdfPath(null);
                        setMPdfNama(null);
                      }}
                      className="text-[11px] font-bold text-rose-600 cursor-pointer"
                    >
                      Hapus PDF
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-bold cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                    <Upload className="h-3.5 w-3.5" />
                    <span>
                      {unggahAsetMemuat === "pdf" ? "Mengunggah..." : "Pilih PDF"}
                    </span>
                    <input
                      type="file"
                      accept="application/pdf,.pdf"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void unggahAset(f, "pdf");
                      }}
                    />
                  </label>
                  {mPdfNama && (
                    <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      ✓ {mPdfNama}
                    </span>
                  )}
                </div>
              </div>

              {/* Ringkasan Materi dengan Editor WYSIWYG */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold">
                    Ringkasan Materi (Editor Teks Kaya)
                  </label>
                  <select
                    value={mRingkasanDir}
                    onChange={(e) => setMRingkasanDir(e.target.value as ArahTeks)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
                  >
                    <option value="auto">Arah: Auto</option>
                    <option value="ltr">LTR (Latin)</option>
                    <option value="rtl">RTL (Arab)</option>
                  </select>
                </div>
                <EditorTeksKaya
                  key={materiEditId ?? "baru"}
                  nilaiAwal={mRingkasanHtml}
                  onChange={setMRingkasanHtml}
                  arah={mRingkasanDir}
                  onUbahArah={setMRingkasanDir}
                  placeholder="Tulis poin-poin penting, dalil, atau ringkasan kajian di sini..."
                />
              </div>

              {/* Daftar Bab & Transkrip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    Daftar Bab (format: mm:ss Judul Bab per baris)
                  </label>
                  <textarea
                    rows={3}
                    value={mBabTeks}
                    onChange={(e) => setMBabTeks(e.target.value)}
                    placeholder={"00:00 Muqaddimah\n05:30 Pembahasan Inti"}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    Transkrip (dukung [mm:ss] untuk lompat)
                  </label>
                  <textarea
                    rows={3}
                    value={mTranskrip}
                    onChange={(e) => {
                      setMTranskrip(e.target.value);
                      setMTranskripSebelumRapikan(null);
                    }}
                    placeholder="[00:15] Bismillahirrahmanirrahim..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                  />
                  <div className="mt-1.5 flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!mTranskrip.trim()}
                      onClick={() => {
                        setMTranskripSebelumRapikan(mTranskrip);
                        setMTranskrip(rapikanTranskrip(mTranskrip));
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 dark:border-indigo-800/60 bg-indigo-50 dark:bg-indigo-950/50 px-2.5 py-1 text-[11px] font-bold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 disabled:opacity-50 cursor-pointer"
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>Rapikan</span>
                    </button>
                    {mTranskripSebelumRapikan !== null && (
                      <button
                        type="button"
                        onClick={() => {
                          setMTranskrip(mTranskripSebelumRapikan);
                          setMTranskripSebelumRapikan(null);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 cursor-pointer"
                      >
                        <Undo2 className="h-3 w-3" />
                        <span>Urungkan</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    Jadwal Rilis Terjadwal (Opsional)
                  </label>
                  <input
                    type="datetime-local"
                    value={mJadwalRilis}
                    onChange={(e) => setMJadwalRilis(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                  />
                </div>
                <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3.5 py-2.5 cursor-pointer">
                  <div>
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100 block">
                      Izinkan Tanya Ustadz
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Peserta dapat bertanya di menit materi
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={mTanyaUstadzAktif}
                    onChange={(e) => setMTanyaUstadzAktif(e.target.checked)}
                    className="h-4 w-4 rounded accent-blue-600 shrink-0"
                  />
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalMateriTerbuka(false)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={simpanMateriMemuat}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
                >
                  {simpanMateriMemuat && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>Simpan Materi</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* MODAL ATUR PENGATURAN KUIS MATERI (BAGIAN D) */}
      {modalAturSoal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Atur Soal Materi
                </h3>
                <p className="text-xs text-slate-500 truncate max-w-[340px]">
                  {modalAturSoal.ujian.judul_ujian}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalAturSoal(null)}
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={simpanAturSoal} className="space-y-4">
              {/* Nilai Lulus (KKM) & Jeda Mengulang */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    Nilai Lulus / KKM (0–100)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    required
                    value={aturKkm}
                    onChange={(e) => setAturKkm(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    Jeda Sebelum Mengulang (mnt)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={1440}
                    required
                    value={aturJedaMenit}
                    onChange={(e) => setAturJedaMenit(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-bold"
                  />
                </div>
              </div>

              <p className="text-[11px] text-slate-500 dark:text-slate-400 -mt-2">
                Catatan: Jika KKM diubah setelah ada peserta yang lulus, kelulusan lama tetap berlaku.
              </p>

              {/* Jumlah Soal Keluar */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5">
                <label className="block text-xs font-bold">Jumlah Soal Keluar</label>
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <label className="inline-flex items-center gap-2 cursor-pointer font-semibold">
                    <input
                      type="radio"
                      checked={aturModeSemuaSoal}
                      onChange={() => setAturModeSemuaSoal(true)}
                      className="accent-blue-600"
                    />
                    <span>Semua soal aktif</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer font-semibold">
                    <input
                      type="radio"
                      checked={!aturModeSemuaSoal}
                      onChange={() => setAturModeSemuaSoal(false)}
                      className="accent-blue-600"
                    />
                    <span>Batasi jumlah tertentu</span>
                  </label>
                </div>
                {!aturModeSemuaSoal && (
                  <input
                    type="number"
                    min={1}
                    max={199}
                    required
                    value={aturJumlahSoal}
                    onChange={(e) => setAturJumlahSoal(Number(e.target.value))}
                    className="w-36 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-sm font-bold"
                  />
                )}
              </div>

              {/* Batas Waktu */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-xs font-bold">Aktifkan Timer Pengerjaan</span>
                  <input
                    type="checkbox"
                    checked={aturTimerAktif}
                    onChange={(e) => setAturTimerAktif(e.target.checked)}
                    className="h-4 w-4 rounded accent-blue-600"
                  />
                </label>
                {aturTimerAktif && (
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={1440}
                      required
                      value={aturDurasiMenit}
                      onChange={(e) => setAturDurasiMenit(Number(e.target.value))}
                      className="w-28 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-sm font-bold"
                    />
                    <span className="text-xs text-slate-500">menit</span>
                  </div>
                )}
              </div>

              {/* Percobaan */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5">
                <label className="block text-xs font-bold">Batas Percobaan</label>
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <label className="inline-flex items-center gap-2 cursor-pointer font-semibold">
                    <input
                      type="radio"
                      checked={aturTanpaBatasCoba}
                      onChange={() => setAturTanpaBatasCoba(true)}
                      className="accent-blue-600"
                    />
                    <span>Tanpa batas</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer font-semibold">
                    <input
                      type="radio"
                      checked={!aturTanpaBatasCoba}
                      onChange={() => setAturTanpaBatasCoba(false)}
                      className="accent-blue-600"
                    />
                    <span>Batasi kali percobaan</span>
                  </label>
                </div>
                {!aturTanpaBatasCoba && (
                  <>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      required
                      value={aturMaksPercobaan}
                      onChange={(e) => setAturMaksPercobaan(Number(e.target.value))}
                      className="w-32 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-sm font-bold"
                    />
                    <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                      ⚠️ Peserta yang jatahnya habis tidak bisa lanjut ke materi berikutnya.
                    </p>
                  </>
                )}
              </div>

              {/* Acak Soal & Pilihan */}
              <div className="grid grid-cols-2 gap-3">
                <label className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2.5 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={aturAcakSoal}
                    onChange={(e) => setAturAcakSoal(e.target.checked)}
                    className="h-4 w-4 rounded accent-blue-600"
                  />
                  <span>Acak Urutan Soal</span>
                </label>
                <label className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2.5 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={aturAcakPilihan}
                    onChange={(e) => setAturAcakPilihan(e.target.checked)}
                    className="h-4 w-4 rounded accent-blue-600"
                  />
                  <span>Acak Pilihan</span>
                </label>
              </div>

              {/* Tampilkan Pembahasan */}
              <div>
                <label className="block text-xs font-bold mb-1">
                  Tampilkan Pembahasan
                </label>
                <select
                  value={aturPembahasan}
                  onChange={(e) =>
                    setAturPembahasan(
                      e.target.value as "tidak_pernah" | "setelah_ditutup" | "langsung"
                    )
                  }
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                >
                  <option value="tidak_pernah">Tidak pernah</option>
                  <option value="setelah_ditutup">Setelah ujian ditutup</option>
                  <option value="langsung">Langsung setelah kumpul</option>
                </select>
                {aturPembahasan === "langsung" &&
                  (aturTanpaBatasCoba || aturMaksPercobaan > 1) && (
                    <p className="mt-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                      ⚠️ Kunci jawaban bisa dihafal peserta karena percobaan dapat diulang.
                    </p>
                  )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <Link
                  href="/admin/ujian"
                  className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  <span>Pengaturan lengkap</span>
                  <ExternalLink className="h-3 w-3" />
                </Link>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModalAturSoal(null)}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-bold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={simpanAturMemuat}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
                  >
                    {simpanAturMemuat && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    <span>Simpan</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL PILIH UJIAN YANG ADA UNTUK DITAUTKAN KE MATERI */}
      {modalPilihUjianMateri && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Pakai Ujian yang Ada
                </h3>
                <p className="text-xs text-slate-500">
                  Pilih ujian dalam kelas ini untuk ditautkan ke &ldquo;
                  {modalPilihUjianMateri.judul}&rdquo;.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalPilihUjianMateri(null)}
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {memuatUjianKelas ? (
              <div className="py-6 flex justify-center">
                <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
              </div>
            ) : daftarUjianKelas.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                Belum ada ujian lain di kelas ini yang tersedia. Gunakan tombol{" "}
                <strong>Buat soal</strong> untuk membuat paket soal baru secara otomatis.
              </p>
            ) : (
              <div className="space-y-2">
                {daftarUjianKelas.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() =>
                      tautkanUjianAda(modalPilihUjianMateri.id, u.id)
                    }
                    className="w-full flex items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-3.5 text-left hover:border-blue-500 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {u.judul}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Status: {u.status} • {u.jumlah_soal ?? 0} soal
                      </p>
                    </div>
                    <span className="shrink-0 rounded-lg bg-blue-600 px-3 py-1 text-xs font-bold text-white">
                      Pilih
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
