"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Users,
  ShieldCheck,
  Edit3,
  UserPlus,
  Clock,
  History,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Search,
  RefreshCw,
  Eye,
  X,
  Phone,
  Mail,
  Calendar,
  UserCog,
} from "lucide-react";
import type { PeranPengguna, Profil } from "@/types/database";

interface PenugasanTertunda {
  id: string;
  email: string;
  peran: PeranPengguna;
  nama_awal: string | null;
  dibuat_pada: string;
}

interface LogPerubahanPeran {
  id: string;
  target_email: string;
  peran_lama: PeranPengguna | null;
  peran_baru: PeranPengguna;
  keterangan: string | null;
  dibuat_pada: string;
}

interface RingkasanPeran {
  admin: number;
  editor: number;
  peserta: number;
}

export default function KelolaPengguna({ adminEmail }: { adminEmail: string }) {
  const [tabAktif, setTabAktif] = useState<"staf" | "tertunda" | "peserta" | "riwayat">("staf");
  const [daftarPengguna, setDaftarPengguna] = useState<Profil[]>([]);
  const [penugasanTertunda, setPenugasanTertunda] = useState<PenugasanTertunda[]>([]);
  const [logRiwayat, setLogRiwayat] = useState<LogPerubahanPeran[]>([]);
  const [ringkasan, setRingkasan] = useState<RingkasanPeran>({ admin: 0, editor: 0, peserta: 0 });
  const [sedangMemuat, setSedangMemuat] = useState(true);

  // Form tambah staf
  const [bukaFormTambah, setBukaFormTambah] = useState(false);
  const [inputEmail, setInputEmail] = useState("");
  const [inputNamaAwal, setInputNamaAwal] = useState("");
  const [inputPeran, setInputPeran] = useState<"admin" | "editor_soal">("editor_soal");
  const [sedangKirim, setSedangKirim] = useState(false);

  // Pesan status
  const [pesanSukses, setPesanSukses] = useState<string | null>(null);
  const [pesanError, setPesanError] = useState<string | null>(null);
  const [cari, setCari] = useState("");
  const [detailPengguna, setDetailPengguna] = useState<Profil | null>(null);
  const [promosiPengguna, setPromosiPengguna] = useState<Profil | null>(null);

  const ringkasKeterangan = (ket: string | null) => {
    if (!ket) return "";
    const matchOleh = ket.match(/oleh\s+(?:admin\s+)?([^\s]+@[^\s]+)/i);
    if (matchOleh) return `oleh ${matchOleh[1]}`;
    return ket.length > 32 ? `${ket.slice(0, 32)}…` : ket;
  };

  const muatData = useCallback(async () => {
    setSedangMemuat(true);
    setPesanError(null);
    try {
      const res = await fetch(`/api/admin/pengguna?cari=${encodeURIComponent(cari)}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal memuat data pengguna.");
      }
      setDaftarPengguna(data.pengguna || []);
      setPenugasanTertunda(data.penugasanTertunda || []);
      setLogRiwayat(data.logRiwayat || []);
      setRingkasan(data.ringkasan || { admin: 0, editor: 0, peserta: 0 });
    } catch (err: unknown) {
      setPesanError(err instanceof Error ? err.message : "Terjadi kesalahan saat memuat data.");
    } finally {
      setSedangMemuat(false);
    }
  }, [cari]);

  useEffect(() => {
    muatData();
  }, [muatData]);

  const tanganiTambahStaf = async (e: React.FormEvent) => {
    e.preventDefault();
    setPesanError(null);
    setPesanSukses(null);
    setSedangKirim(true);

    try {
      const res = await fetch("/api/admin/pengguna", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: inputEmail,
          peran: inputPeran,
          nama_awal: inputNamaAwal || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal menyimpan penugasan peran.");
      }

      setPesanSukses(data.pesan);
      setInputEmail("");
      setInputNamaAwal("");
      setBukaFormTambah(false);
      muatData();
    } catch (err: unknown) {
      setPesanError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setSedangKirim(false);
    }
  };

  const tanganiUbahPeran = async (targetId: string, email: string, peranBaru: PeranPengguna) => {
    const konfirmasi = window.confirm(
      `Apakah Anda yakin ingin mengubah peran ${email} menjadi "${peranBaru}"?`
    );
    if (!konfirmasi) return;

    setPesanError(null);
    setPesanSukses(null);

    try {
      const res = await fetch("/api/admin/pengguna", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target_id: targetId, peran_baru: peranBaru }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal mengubah peran.");
      }

      setPesanSukses(data.pesan);
      setDetailPengguna((prev) => (prev && prev.id === targetId ? null : prev));
      setPromosiPengguna((prev) => (prev && prev.id === targetId ? null : prev));
      muatData();
    } catch (err: unknown) {
      setPesanError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    }
  };

  const tanganiHapusTertunda = async (id: string, email: string) => {
    const konfirmasi = window.confirm(`Batalkan penugasan peran tertunda untuk ${email}?`);
    if (!konfirmasi) return;

    try {
      const res = await fetch(`/api/admin/pengguna?id=${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menghapus penugasan.");
      setPesanSukses("Penugasan peran berhasil dibatalkan.");
      muatData();
    } catch (err: unknown) {
      setPesanError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    }
  };

  const daftarStaf = daftarPengguna.filter((p) => p.peran === "admin" || p.peran === "editor_soal");
  const daftarPeserta = daftarPengguna.filter((p) => p.peran === "peserta");

  return (
    <div className="space-y-6">
      {/* Kartu Ringkasan (3 Kolom Kompak di Mobile & Desktop) */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        <div className="glass-card hover-lift rounded-2xl p-3 sm:p-5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
              Admin
            </p>
            <p className="text-xl sm:text-2xl font-black text-[#1d4ed8] dark:text-blue-400 mt-0.5 sm:mt-1 tabular-nums">
              {ringkasan.admin}
            </p>
          </div>
          <div className="hidden sm:flex h-11 w-11 shrink-0 rounded-2xl bg-blue-50 dark:bg-blue-950/60 items-center justify-center text-[#2563eb] dark:text-blue-400 border border-blue-100 dark:border-blue-900/60">
            <ShieldCheck className="h-5 w-5" />
          </div>
        </div>

        <div className="glass-card hover-lift rounded-2xl p-3 sm:p-5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
              Editor Soal
            </p>
            <p className="text-xl sm:text-2xl font-black text-[#2563eb] dark:text-blue-400 mt-0.5 sm:mt-1 tabular-nums">
              {ringkasan.editor}
            </p>
          </div>
          <div className="hidden sm:flex h-11 w-11 shrink-0 rounded-2xl bg-blue-50 dark:bg-blue-950/60 items-center justify-center text-[#2563eb] dark:text-blue-400 border border-blue-100 dark:border-blue-900/60">
            <Edit3 className="h-5 w-5" />
          </div>
        </div>

        <div className="glass-card hover-lift rounded-2xl p-3 sm:p-5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
              Peserta
            </p>
            <p className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-0.5 sm:mt-1 tabular-nums">
              {ringkasan.peserta}
            </p>
          </div>
          <div className="hidden sm:flex h-11 w-11 shrink-0 rounded-2xl bg-slate-100 dark:bg-slate-800 items-center justify-center text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
            <Users className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* Notifikasi Status */}
      {pesanSukses && (
        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 p-4 text-sm text-emerald-800 dark:text-emerald-300 flex items-start gap-3">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>{pesanSukses}</span>
        </div>
      )}

      {pesanError && (
        <div className="rounded-2xl border border-orange-200 dark:border-orange-800/60 bg-orange-50 dark:bg-orange-950/40 p-4 text-sm text-orange-900 dark:text-orange-300 flex items-start gap-3">
          <AlertCircle className="h-5 w-5 shrink-0 text-[#ea580c]" />
          <span>{pesanError}</span>
        </div>
      )}

      {/* Tombol Tambah Staf & Pencarian */}
      <div className="glass-card rounded-2xl p-3.5 sm:p-5 space-y-4 shadow-xs">
        <div className="flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <div className="relative flex-1 min-w-0 max-w-md">
              <Search className="absolute left-3 sm:left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Cari nama, email, atau WhatsApp..."
                value={cari}
                onChange={(e) => setCari(e.target.value)}
                className="w-full min-h-[40px] sm:min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-9 sm:pl-10 pr-3 sm:pr-4 py-2 text-xs sm:text-sm text-slate-900 dark:text-white focus:border-[#2563eb] focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20"
              />
            </div>
            <button
              type="button"
              onClick={() => muatData()}
              className="h-[40px] w-[40px] sm:h-[46px] sm:w-[46px] shrink-0 flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors"
              title="Segarkan data"
              aria-label="Segarkan data"
            >
              <RefreshCw className={`h-4 w-4 ${sedangMemuat ? "animate-spin" : ""}`} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setBukaFormTambah(!bukaFormTambah)}
            title={bukaFormTambah ? "Tutup Formulir" : "Tambah Staf"}
            aria-label={bukaFormTambah ? "Tutup Formulir" : "Tambah Staf"}
            className="inline-flex h-[40px] w-[40px] sm:h-auto sm:w-auto sm:min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#2563eb] sm:px-5 sm:py-2.5 text-sm font-bold text-white shadow-xs hover:bg-[#1d4ed8] transition-all"
          >
            <UserPlus className="h-4 w-4" />
            <span className="hidden sm:inline">
              {bukaFormTambah ? "Tutup Formulir" : "Tambah Staf"}
            </span>
          </button>
        </div>

        {/* Formulir Tambah Staf / Penugasan Peran */}
        {bukaFormTambah && (
          <form
            onSubmit={tanganiTambahStaf}
            className="rounded-2xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/50 dark:bg-blue-950/40 p-5 space-y-4"
          >
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-[#2563eb] dark:text-blue-400" />
              Tambah Admin atau Editor Soal
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Masukkan email staf. Jika akun sudah terdaftar, perannya langsung diperbarui. Jika belum mendaftar, peran otomatis berlaku saat staf pertama kali masuk.
            </p>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Alamat Email Staf <span className="text-[#ea580c]">*</span>
                </label>
                <input
                  type="email"
                  required
                  placeholder="staf@instansi.com"
                  value={inputEmail}
                  onChange={(e) => setInputEmail(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-[#2563eb] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Nama Awal (Opsional)
                </label>
                <input
                  type="text"
                  placeholder="Nama calon staf"
                  value={inputNamaAwal}
                  onChange={(e) => setInputNamaAwal(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-[#2563eb] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Peran yang Ditugaskan <span className="text-[#ea580c]">*</span>
                </label>
                <select
                  value={inputPeran}
                  onChange={(e) => setInputPeran(e.target.value as "admin" | "editor_soal")}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm font-semibold text-slate-900 dark:text-white focus:border-[#2563eb] focus:outline-none"
                >
                  <option value="editor_soal">Editor Soal (Kelola Ujian & Soal)</option>
                  <option value="admin">Admin (Akses Penuh Seluruh Sistem)</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setBukaFormTambah(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={sedangKirim}
                className="inline-flex items-center gap-2 rounded-xl bg-[#2563eb] px-5 py-2 text-sm font-bold text-white shadow-xs hover:bg-[#1d4ed8]"
              >
                {sedangKirim ? "Menyimpan..." : "Simpan Penugasan"}
              </button>
            </div>
          </form>
        )}

        {/* Tab Navigasi */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 gap-3.5 sm:gap-5 overflow-x-auto">
          <button
            onClick={() => setTabAktif("staf")}
            className={`shrink-0 pb-2.5 sm:pb-3 text-xs sm:text-sm font-bold border-b-2 whitespace-nowrap transition-colors ${
              tabAktif === "staf"
                ? "border-[#2563eb] text-[#2563eb] dark:text-blue-400"
                : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            Pengelola ({daftarStaf.length})
          </button>

          <button
            onClick={() => setTabAktif("peserta")}
            className={`shrink-0 pb-2.5 sm:pb-3 text-xs sm:text-sm font-bold border-b-2 whitespace-nowrap transition-colors ${
              tabAktif === "peserta"
                ? "border-[#2563eb] text-[#2563eb] dark:text-blue-400"
                : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            Peserta ({daftarPeserta.length})
          </button>

          <button
            onClick={() => setTabAktif("tertunda")}
            className={`shrink-0 pb-2.5 sm:pb-3 text-xs sm:text-sm font-bold border-b-2 whitespace-nowrap transition-colors flex items-center gap-1 sm:gap-1.5 ${
              tabAktif === "tertunda"
                ? "border-[#2563eb] text-[#2563eb] dark:text-blue-400"
                : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span>Tertunda ({penugasanTertunda.length})</span>
          </button>

          <button
            onClick={() => setTabAktif("riwayat")}
            className={`shrink-0 pb-2.5 sm:pb-3 text-xs sm:text-sm font-bold border-b-2 whitespace-nowrap transition-colors flex items-center gap-1 sm:gap-1.5 ${
              tabAktif === "riwayat"
                ? "border-[#2563eb] text-[#2563eb] dark:text-blue-400"
                : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <History className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span>Riwayat</span>
          </button>
        </div>

        {/* TAB 1: STAF PENGELOLA */}
        {tabAktif === "staf" && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800 text-[11px] sm:text-xs uppercase tracking-wider">
                <tr>
                  <th className="py-2.5 sm:py-3 px-2.5 sm:px-4">Nama & Email</th>
                  <th className="py-2.5 sm:py-3 px-2 sm:px-4">Peran</th>
                  <th className="hidden md:table-cell py-3 px-4">WhatsApp</th>
                  <th className="hidden md:table-cell py-3 px-4">Tanggal Masuk</th>
                  <th className="py-2.5 sm:py-3 px-2.5 sm:px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                {daftarStaf.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400">
                      Belum ada staf yang terdaftar selain Anda.
                    </td>
                  </tr>
                ) : (
                  daftarStaf.map((staf) => {
                    const adalahAdminIni = staf.email.toLowerCase() === adminEmail.toLowerCase();
                    return (
                      <tr key={staf.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/50 transition-colors">
                        <td className="py-3 sm:py-3.5 px-2.5 sm:px-4 max-w-[165px] sm:max-w-none">
                          <p className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                            {staf.nama_lengkap || "(Belum mengisi nama)"}
                          </p>
                          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-mono truncate">
                            {staf.email}
                          </p>
                        </td>
                        <td className="py-3 sm:py-3.5 px-2 sm:px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 sm:px-2.5 py-0.5 rounded-full text-[11px] sm:text-xs font-semibold ${
                              staf.peran === "admin"
                                ? "bg-blue-50 dark:bg-blue-950/60 text-[#1d4ed8] dark:text-blue-300 border border-blue-200 dark:border-blue-800/60"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                            }`}
                          >
                            {staf.peran === "admin" ? "Admin" : "Editor"}
                          </span>
                        </td>
                        <td className="hidden md:table-cell py-3.5 px-4 text-slate-600 dark:text-slate-300 font-mono text-xs">
                          {staf.nomor_whatsapp || "-"}
                        </td>
                        <td className="hidden md:table-cell py-3.5 px-4 text-xs text-slate-500 dark:text-slate-400">
                          {new Date(staf.dibuat_pada || staf.created_at || Date.now()).toLocaleDateString("id-ID")}
                        </td>
                        <td className="py-3 sm:py-3.5 px-2.5 sm:px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            {!adalahAdminIni && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setPromosiPengguna(staf)}
                                  className="md:hidden inline-flex h-8 w-8 items-center justify-center rounded-xl border border-blue-200 dark:border-blue-800/60 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-[#1d4ed8] dark:text-blue-300 transition-colors"
                                  title="Ubah / Promosikan Peran"
                                  aria-label="Ubah / Promosikan Peran"
                                >
                                  <UserCog className="h-4 w-4" />
                                </button>

                                <div className="hidden md:flex items-center gap-1.5">
                                  {staf.peran === "admin" ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        tanganiUbahPeran(staf.id, staf.email, "editor_soal")
                                      }
                                      className="text-xs px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 text-[#2563eb] dark:text-blue-400 transition-colors"
                                    >
                                      Ubah ke Editor Soal
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => tanganiUbahPeran(staf.id, staf.email, "admin")}
                                      className="text-xs px-2.5 py-1.5 rounded-xl border border-blue-200 dark:border-blue-800/60 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-[#1d4ed8] dark:text-blue-300 font-semibold transition-colors"
                                    >
                                      Jadikan Admin
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => tanganiUbahPeran(staf.id, staf.email, "peserta")}
                                    className="text-xs px-2.5 py-1.5 rounded-xl border border-orange-200 dark:border-orange-800/60 bg-orange-50 dark:bg-orange-950/40 hover:bg-orange-100 dark:hover:bg-orange-900/50 text-[#c2410c] dark:text-orange-400 transition-colors"
                                    title="Cabut peran staf menjadi peserta biasa"
                                  >
                                    Cabut Peran
                                  </button>
                                </div>
                              </>
                            )}

                            <button
                              type="button"
                              onClick={() => setDetailPengguna(staf)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-[#2563eb] dark:text-blue-400 transition-colors"
                              title="Lihat Detail"
                              aria-label="Lihat Detail"
                            >
                              <Eye className="h-4 w-4" />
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
        )}

        {/* TAB 2: PENUGASAN TERTUNDA */}
        {tabAktif === "tertunda" && (
          <div className="space-y-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Daftar email yang telah ditetapkan perannya oleh Admin namun pemilik email belum pernah masuk / membuat akun di ArkanaCBT.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800 text-[11px] sm:text-xs uppercase tracking-wider">
                  <tr>
                    <th className="py-2.5 sm:py-3 px-2.5 sm:px-4">Alamat Email</th>
                    <th className="py-2.5 sm:py-3 px-2 sm:px-4">Peran</th>
                    <th className="hidden md:table-cell py-3 px-4">Nama Awal</th>
                    <th className="hidden md:table-cell py-3 px-4">Waktu Ditugaskan</th>
                    <th className="py-2.5 sm:py-3 px-2.5 sm:px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                  {penugasanTertunda.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400">
                        Tidak ada penugasan staf yang tertunda.
                      </td>
                    </tr>
                  ) : (
                    penugasanTertunda.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/50 transition-colors">
                        <td className="py-3 sm:py-3.5 px-2.5 sm:px-4 max-w-[180px] sm:max-w-none">
                          <p className="font-semibold text-xs sm:text-sm text-slate-900 dark:text-white font-mono truncate">
                            {p.email}
                          </p>
                          {p.nama_awal && (
                            <p className="md:hidden text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {p.nama_awal}
                            </p>
                          )}
                        </td>
                        <td className="py-3 sm:py-3.5 px-2 sm:px-4 whitespace-nowrap">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] sm:text-xs font-semibold bg-blue-50 dark:bg-blue-950/60 text-[#2563eb] dark:text-blue-400 border border-blue-200 dark:border-blue-800/60">
                            {p.peran === "admin" ? "Admin" : "Editor"}
                          </span>
                        </td>
                        <td className="hidden md:table-cell py-3.5 px-4 text-slate-600 dark:text-slate-300">{p.nama_awal || "-"}</td>
                        <td className="hidden md:table-cell py-3.5 px-4 text-xs text-slate-500 dark:text-slate-400">
                          {new Date(p.dibuat_pada || Date.now()).toLocaleString("id-ID")}
                        </td>
                        <td className="py-3 sm:py-3.5 px-2.5 sm:px-4 text-right">
                          <button
                            type="button"
                            onClick={() => tanganiHapusTertunda(p.id, p.email)}
                            className="p-1.5 rounded-lg text-[#ea580c] hover:bg-orange-50 dark:hover:bg-orange-950/40"
                            title="Batalkan penugasan"
                            aria-label="Batalkan penugasan"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: DAFTAR PESERTA */}
        {tabAktif === "peserta" && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800 text-[11px] sm:text-xs uppercase tracking-wider">
                <tr>
                  <th className="py-2.5 sm:py-3 px-2.5 sm:px-4">Nama & Email</th>
                  <th className="hidden md:table-cell py-3 px-4">Alamat Email</th>
                  <th className="hidden md:table-cell py-3 px-4">Nomor WhatsApp</th>
                  <th className="py-2.5 sm:py-3 px-2 sm:px-4">Status</th>
                  <th className="py-2.5 sm:py-3 px-2.5 sm:px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                {daftarPeserta.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400">
                      Belum ada peserta yang sesuai dengan pencarian.
                    </td>
                  </tr>
                ) : (
                  daftarPeserta.map((peserta) => (
                    <tr key={peserta.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="py-3 sm:py-3.5 px-2.5 sm:px-4 max-w-[165px] sm:max-w-none">
                        <p className="font-semibold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                          {peserta.nama_lengkap || "(Belum mengisi)"}
                        </p>
                        <p className="md:hidden text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">
                          {peserta.email}
                        </p>
                      </td>
                      <td className="hidden md:table-cell py-3.5 px-4 text-slate-500 dark:text-slate-400 font-mono text-xs">
                        {peserta.email}
                      </td>
                      <td className="hidden md:table-cell py-3.5 px-4 text-slate-500 dark:text-slate-400 font-mono text-xs">
                        {peserta.nomor_whatsapp || "-"}
                      </td>
                      <td className="py-3 sm:py-3.5 px-2 sm:px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] sm:text-xs font-semibold ${
                            peserta.profil_lengkap
                              ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60"
                              : "bg-orange-50 dark:bg-orange-950/60 text-orange-800 dark:text-orange-400 border border-orange-200 dark:border-orange-800/60"
                          }`}
                        >
                          {peserta.profil_lengkap ? "Lengkap" : "Belum"}
                        </span>
                      </td>
                      <td className="py-3 sm:py-3.5 px-2.5 sm:px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPromosiPengguna(peserta)}
                            className="md:hidden inline-flex h-8 w-8 items-center justify-center rounded-xl border border-blue-200 dark:border-blue-800/60 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-[#1d4ed8] dark:text-blue-300 transition-colors"
                            title="Promosikan Peran"
                            aria-label="Promosikan Peran"
                          >
                            <UserCog className="h-4 w-4" />
                          </button>

                          <div className="hidden md:flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => tanganiUbahPeran(peserta.id, peserta.email, "editor_soal")}
                              className="text-xs px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 text-[#2563eb] dark:text-blue-400 transition-colors"
                            >
                              Jadikan Editor
                            </button>
                            <button
                              type="button"
                              onClick={() => tanganiUbahPeran(peserta.id, peserta.email, "admin")}
                              className="text-xs px-2.5 py-1.5 rounded-xl border border-blue-200 dark:border-blue-800/60 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-[#1d4ed8] dark:text-blue-300 font-semibold transition-colors"
                            >
                              Jadikan Admin
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => setDetailPengguna(peserta)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-[#2563eb] dark:text-blue-400 transition-colors"
                            title="Lihat Detail"
                            aria-label="Lihat Detail"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 4: RIWAYAT PERUBAHAN PERAN */}
        {tabAktif === "riwayat" && (
          <div className="space-y-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Log audit pencatatan perubahan peran demi transparansi dan keamanan sistem.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800 text-[11px] sm:text-xs uppercase tracking-wider">
                  <tr>
                    <th className="py-2.5 sm:py-3 px-2.5 sm:px-4">Target Email</th>
                    <th className="py-2.5 sm:py-3 px-2 sm:px-4">Perubahan Peran</th>
                    <th className="hidden md:table-cell py-3 px-4">Keterangan</th>
                    <th className="hidden md:table-cell py-3 px-4">Waktu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                  {logRiwayat.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-slate-500 dark:text-slate-400">
                        Belum ada catatan log perubahan peran.
                      </td>
                    </tr>
                  ) : (
                    logRiwayat.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/50 transition-colors">
                        <td className="py-3 sm:py-3.5 px-2.5 sm:px-4 max-w-[180px] sm:max-w-none">
                          <p className="font-semibold text-xs sm:text-sm text-slate-900 dark:text-white font-mono truncate">
                            {log.target_email}
                          </p>
                          <p className="md:hidden text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                            {new Date(log.dibuat_pada || Date.now()).toLocaleDateString("id-ID")}
                            {log.keterangan ? ` • ${ringkasKeterangan(log.keterangan)}` : ""}
                          </p>
                        </td>
                        <td className="py-3 sm:py-3.5 px-2 sm:px-4 whitespace-nowrap">
                          <span className="text-[11px] sm:text-xs font-semibold text-slate-600 dark:text-slate-300">
                            {log.peran_lama || "(Awal)"} →{" "}
                            <span className="text-[#2563eb] dark:text-blue-400 font-bold">{log.peran_baru}</span>
                          </span>
                        </td>
                        <td className="hidden md:table-cell py-3.5 px-4 text-xs text-slate-600 dark:text-slate-400">
                          {log.keterangan || "-"}
                        </td>
                        <td className="hidden md:table-cell py-3.5 px-4 text-xs text-slate-500 dark:text-slate-400">
                          {new Date(log.dibuat_pada || Date.now()).toLocaleString("id-ID")}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Modal Detail Pengguna & Aksi */}
      {detailPengguna && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          onClick={() => setDetailPengguna(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                  {detailPengguna.nama_lengkap || "(Belum mengisi nama)"}
                </h3>
                <p className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {detailPengguna.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailPengguna(null)}
                aria-label="Tutup modal"
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 text-xs">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Peran</p>
                <p className="mt-1 font-bold text-slate-900 dark:text-white">
                  {detailPengguna.peran === "admin"
                    ? "Admin"
                    : detailPengguna.peran === "editor_soal"
                      ? "Editor Soal"
                      : "Peserta"}
                </p>
              </div>

              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Status Profil</p>
                <p
                  className={`mt-1 font-bold ${
                    detailPengguna.profil_lengkap
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-orange-600 dark:text-orange-400"
                  }`}
                >
                  {detailPengguna.profil_lengkap ? "Lengkap" : "Belum Lengkap"}
                </p>
              </div>

              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                  <Phone className="h-3 w-3" /> WhatsApp
                </p>
                <p className="mt-1 font-mono font-semibold text-slate-700 dark:text-slate-200">
                  {detailPengguna.nomor_whatsapp || "-"}
                </p>
              </div>

              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                  <Calendar className="h-3 w-3" /> Tanggal Masuk
                </p>
                <p className="mt-1 font-semibold text-slate-700 dark:text-slate-200">
                  {new Date(detailPengguna.dibuat_pada || detailPengguna.created_at || Date.now()).toLocaleDateString("id-ID")}
                </p>
              </div>

              <div className="col-span-2 pt-1 border-t border-slate-200/70 dark:border-slate-700/60">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                  <Mail className="h-3 w-3" /> Email
                </p>
                <p className="mt-1 font-mono text-slate-700 dark:text-slate-200 break-all">
                  {detailPengguna.email}
                </p>
              </div>
            </div>

            {detailPengguna.email.toLowerCase() === adminEmail.toLowerCase() ? (
              <p className="text-center text-xs italic text-slate-500 dark:text-slate-400 py-1">
                Ini adalah akun Anda yang sedang aktif.
              </p>
            ) : (
              <div className="flex flex-col gap-2 pt-1">
                {detailPengguna.peran === "peserta" && (
                  <>
                    <button
                      type="button"
                      onClick={() => tanganiUbahPeran(detailPengguna.id, detailPengguna.email, "editor_soal")}
                      className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 text-xs font-bold text-[#2563eb] dark:text-blue-400 transition-colors"
                    >
                      Jadikan Editor Soal
                    </button>
                    <button
                      type="button"
                      onClick={() => tanganiUbahPeran(detailPengguna.id, detailPengguna.email, "admin")}
                      className="w-full min-h-[40px] rounded-xl border border-blue-200 dark:border-blue-800/60 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-xs font-bold text-[#1d4ed8] dark:text-blue-300 transition-colors"
                    >
                      Jadikan Admin
                    </button>
                  </>
                )}

                {detailPengguna.peran === "admin" && (
                  <>
                    <button
                      type="button"
                      onClick={() => tanganiUbahPeran(detailPengguna.id, detailPengguna.email, "editor_soal")}
                      className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 text-xs font-bold text-[#2563eb] dark:text-blue-400 transition-colors"
                    >
                      Ubah ke Editor Soal
                    </button>
                    <button
                      type="button"
                      onClick={() => tanganiUbahPeran(detailPengguna.id, detailPengguna.email, "peserta")}
                      className="w-full min-h-[40px] rounded-xl border border-orange-200 dark:border-orange-800/60 bg-orange-50 dark:bg-orange-950/40 hover:bg-orange-100 dark:hover:bg-orange-900/50 text-xs font-bold text-[#c2410c] dark:text-orange-400 transition-colors"
                    >
                      Cabut Peran (Jadi Peserta)
                    </button>
                  </>
                )}

                {detailPengguna.peran === "editor_soal" && (
                  <>
                    <button
                      type="button"
                      onClick={() => tanganiUbahPeran(detailPengguna.id, detailPengguna.email, "admin")}
                      className="w-full min-h-[40px] rounded-xl border border-blue-200 dark:border-blue-800/60 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-xs font-bold text-[#1d4ed8] dark:text-blue-300 transition-colors"
                    >
                      Jadikan Admin
                    </button>
                    <button
                      type="button"
                      onClick={() => tanganiUbahPeran(detailPengguna.id, detailPengguna.email, "peserta")}
                      className="w-full min-h-[40px] rounded-xl border border-orange-200 dark:border-orange-800/60 bg-orange-50 dark:bg-orange-950/40 hover:bg-orange-100 dark:hover:bg-orange-900/50 text-xs font-bold text-[#c2410c] dark:text-orange-400 transition-colors"
                    >
                      Cabut Peran (Jadi Peserta)
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Cepat Promosikan / Ubah Peran */}
      {promosiPengguna && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          onClick={() => setPromosiPengguna(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Ubah / Promosikan Peran
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 truncate mt-0.5">
                  {promosiPengguna.nama_lengkap || "(Belum mengisi nama)"}
                </p>
                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                  {promosiPengguna.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPromosiPengguna(null)}
                aria-label="Tutup modal"
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-col gap-2">
              {promosiPengguna.peran !== "editor_soal" && (
                <button
                  type="button"
                  onClick={() =>
                    tanganiUbahPeran(promosiPengguna.id, promosiPengguna.email, "editor_soal")
                  }
                  className="w-full text-left rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 p-3 transition-colors"
                >
                  <p className="text-xs font-bold text-[#2563eb] dark:text-blue-400">
                    {promosiPengguna.peran === "admin" ? "Ubah ke Editor Soal" : "Jadikan Editor Soal"}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Dapat membuat dan mengelola ujian serta bank soal.
                  </p>
                </button>
              )}

              {promosiPengguna.peran !== "admin" && (
                <button
                  type="button"
                  onClick={() =>
                    tanganiUbahPeran(promosiPengguna.id, promosiPengguna.email, "admin")
                  }
                  className="w-full text-left rounded-xl border border-blue-200 dark:border-blue-800/60 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 p-3 transition-colors"
                >
                  <p className="text-xs font-bold text-[#1d4ed8] dark:text-blue-300">
                    Jadikan Admin
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                    Akses penuh seluruh sistem, pengguna, hasil, dan pengaturan.
                  </p>
                </button>
              )}

              {promosiPengguna.peran !== "peserta" && (
                <button
                  type="button"
                  onClick={() =>
                    tanganiUbahPeran(promosiPengguna.id, promosiPengguna.email, "peserta")
                  }
                  className="w-full text-left rounded-xl border border-orange-200 dark:border-orange-800/60 bg-orange-50 dark:bg-orange-950/40 hover:bg-orange-100 dark:hover:bg-orange-900/50 p-3 transition-colors"
                >
                  <p className="text-xs font-bold text-[#c2410c] dark:text-orange-400">
                    Cabut Peran (Jadi Peserta)
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                    Kembalikan akses menjadi peserta ujian biasa.
                  </p>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
