"use client";

import { useState, useRef } from "react";
import * as XLSX from "xlsx";
import { validasiFormatKunci } from "@/lib/jawaban";
import {
  FileSpreadsheet,
  Download,
  Upload,
  CheckCircle2,
  AlertTriangle,
  X,
  FileCheck,
  Eye,
  RefreshCw,
} from "lucide-react";

export interface SoalValid {
  nomorBaris: number;
  soal: string;
  gambar_soal_url?: string | null;
  video_youtube_url?: string | null;
  pilihan_a: string;
  pilihan_a_gambar_url?: string | null;
  pilihan_b: string;
  pilihan_b_gambar_url?: string | null;
  pilihan_c: string;
  pilihan_c_gambar_url?: string | null;
  pilihan_d: string;
  pilihan_d_gambar_url?: string | null;
  kunci_jawaban: string;
  pembahasan?: string | null;
  pembahasan_gambar_url?: string | null;
  kategori?: string | null;
}

export interface BarisBermasalah {
  nomorBaris: number;
  alasan: string[];
  dataMentah: Record<string, unknown>;
}

const CONTOH_TEMPLATE = [
  {
    soal: "Apa hukum mempelajari ilmu tajwid bagi setiap muslim?",
    gambar_soal_url: "",
    video_youtube_url: "",
    pilihan_a: "Fardhu Kifayah",
    pilihan_a_gambar_url: "",
    pilihan_b: "Fardhu 'Ain",
    pilihan_b_gambar_url: "",
    pilihan_c: "Sunnah Muakkad",
    pilihan_c_gambar_url: "",
    pilihan_d: "Mubah",
    pilihan_d_gambar_url: "",
    kunci_jawaban: "A",
    pembahasan: "Hukum mempelajari ilmunya adalah fardhu kifayah, sedangkan membaca Al-Qur'an sesuai tajwid adalah fardhu 'ain.",
    pembahasan_gambar_url: "",
    kategori: "Tajwid",
  },
  {
    soal: "Manakah di bawah ini yang merupakan contoh bacaan Idgham Bighunnah?",
    gambar_soal_url: "",
    video_youtube_url: "",
    pilihan_a: "مَنْ يَقُولُ",
    pilihan_a_gambar_url: "",
    pilihan_b: "مِنْ بَعْدِ",
    pilihan_b_gambar_url: "",
    pilihan_c: "مِنْ خَوْفٍ",
    pilihan_c_gambar_url: "",
    pilihan_d: "مِنْ رَبِّهِمْ",
    pilihan_d_gambar_url: "",
    kunci_jawaban: "A",
    pembahasan: "Nun sukun bertemu huruf Ya (ي) adalah Idgham Bighunnah.",
    pembahasan_gambar_url: "",
    kategori: "Tajwid",
  },
];

export default function ModalImporSoal({
  ujianId,
  namaUjian,
  terbuka,
  onTutup,
  onSelesai,
}: {
  ujianId: string;
  namaUjian: string;
  terbuka: boolean;
  onTutup: () => void;
  onSelesai: () => void;
}) {
  const [tabPratinjau, setTabPratinjau] = useState<"valid" | "masalah">("valid");
  const [barisValid, setBarisValid] = useState<SoalValid[]>([]);
  const [barisMasalah, setBarisMasalah] = useState<BarisBermasalah[]>([]);
  const [namaBerkas, setNamaBerkas] = useState<string | null>(null);
  const [sedangBaca, setSedangBaca] = useState(false);
  const [sedangKirim, setSedangKirim] = useState(false);
  const [pesanError, setPesanError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!terbuka) return null;

  // Fungsi Unduh Template Excel (.xlsx)
  const unduhTemplateExcel = () => {
    const ws = XLSX.utils.json_to_sheet(CONTOH_TEMPLATE);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Template_Soal");
    XLSX.writeFile(wb, "Template_Impor_Soal_Arkana.xlsx");
  };

  // Fungsi Unduh Template CSV (.csv)
  const unduhTemplateCsv = () => {
    const ws = XLSX.utils.json_to_sheet(CONTOH_TEMPLATE);
    const csv = XLSX.utils.sheet_to_csv(ws);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "Template_Impor_Soal_Arkana.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Validasi dan Parsing Berkas Excel / CSV
  const tanganiPilihBerkas = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSedangBaca(true);
    setPesanError(null);
    setNamaBerkas(file.name);

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array" });
      const namaSheet = workbook.SheetNames[0];
      const sheet = workbook.Sheets[namaSheet];
      const dataRaw: Record<string, unknown>[] = XLSX.utils.sheet_to_json(sheet, {
        defval: "",
      });

      if (dataRaw.length === 0) {
        throw new Error("Berkas kosong atau tidak ada data yang terdeteksi.");
      }

      const listValid: SoalValid[] = [];
      const listMasalah: BarisBermasalah[] = [];

      dataRaw.forEach((row, idx) => {
        const noBaris = idx + 2; // Baris 1 adalah header di spreadsheet
        const alasan: string[] = [];

        // Normalisasi kunci kolom (case-insensitive & trim)
        const getVal = (colName: string): string => {
          for (const k of Object.keys(row)) {
            if (k.trim().toLowerCase() === colName.toLowerCase()) {
              return String(row[k] ?? "").trim();
            }
          }
          return "";
        };

        const soal = getVal("soal") || getVal("pertanyaan");
        const pilihanA = getVal("pilihan_a") || getVal("opsi_a");
        const pilihanB = getVal("pilihan_b") || getVal("opsi_b");
        const pilihanC = getVal("pilihan_c") || getVal("opsi_c");
        const pilihanD = getVal("pilihan_d") || getVal("opsi_d");
        const kunciRaw = getVal("kunci_jawaban") || getVal("kunci");
        const pembahasan = getVal("pembahasan") || getVal("penjelasan");
        const kategori = getVal("kategori");
        const gambarSoal = getVal("gambar_soal_url");
        const videoYt = getVal("video_youtube_url");
        const gbrA = getVal("pilihan_a_gambar_url");
        const gbrB = getVal("pilihan_b_gambar_url");
        const gbrC = getVal("pilihan_c_gambar_url");
        const gbrD = getVal("pilihan_d_gambar_url");
        const gbrPembahasan = getVal("pembahasan_gambar_url");

        if (!soal) {
          alasan.push("Teks pertanyaan tidak boleh kosong.");
        }
        if (!pilihanA) {
          alasan.push("Pilihan A tidak boleh kosong.");
        }
        if (!pilihanB) {
          alasan.push("Pilihan B tidak boleh kosong.");
        }
        if (!pilihanC) {
          alasan.push("Pilihan C tidak boleh kosong.");
        }
        if (!pilihanD) {
          alasan.push("Pilihan D tidak boleh kosong.");
        }

        const hasilKunci = validasiFormatKunci(kunciRaw);
        if (!hasilKunci.valid) {
          alasan.push(
            `Kunci jawaban harus A, B, C, D atau gabungan seperti A,C (ditemukan: "${kunciRaw || "kosong"}").`
          );
        }

        if (alasan.length > 0) {
          listMasalah.push({
            nomorBaris: noBaris,
            alasan,
            dataMentah: row,
          });
        } else {
          listValid.push({
            nomorBaris: noBaris,
            soal,
            gambar_soal_url: gambarSoal || null,
            video_youtube_url: videoYt || null,
            pilihan_a: pilihanA,
            pilihan_a_gambar_url: gbrA || null,
            pilihan_b: pilihanB,
            pilihan_b_gambar_url: gbrB || null,
            pilihan_c: pilihanC,
            pilihan_c_gambar_url: gbrC || null,
            pilihan_d: pilihanD,
            pilihan_d_gambar_url: gbrD || null,
            kunci_jawaban: hasilKunci.valid ? hasilKunci.kunci : "A",
            pembahasan: pembahasan || null,
            pembahasan_gambar_url: gbrPembahasan || null,
            kategori: kategori || null,
          });
        }
      });

      setBarisValid(listValid);
      setBarisMasalah(listMasalah);
      setTabPratinjau(listValid.length > 0 ? "valid" : "masalah");
    } catch (err: unknown) {
      setPesanError(err instanceof Error ? err.message : "Gagal memproses berkas.");
    } finally {
      setSedangBaca(false);
    }
  };

  // Konfirmasi & Kirim Data Valid ke Backend
  const tanganiKirimImpor = async () => {
    if (barisValid.length === 0) return;

    setSedangKirim(true);
    setPesanError(null);

    try {
      const res = await fetch("/api/admin/soal/impor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ujian_id: ujianId,
          daftar_soal: barisValid,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal mengimpor soal.");
      }

      alert(json.pesan || "Soal berhasil diimpor!");
      onSelesai();
      onTutup();
    } catch (err: unknown) {
      setPesanError(err instanceof Error ? err.message : "Terjadi kesalahan saat mengimpor.");
    } finally {
      setSedangKirim(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-4xl rounded-3xl bg-white dark:bg-slate-900 shadow-2xl border border-slate-200 dark:border-slate-800 my-8 overflow-hidden">
        {/* Header Modal */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4 bg-slate-50/80 dark:bg-slate-900/80">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800/60">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Impor Soal Excel / CSV
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Ujian: {namaUjian}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onTutup}
            className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          {/* Bagian Unduh Template */}
          <div className="rounded-2xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/60 dark:bg-blue-950/40 p-4 sm:p-5">
            <h3 className="text-sm font-bold text-blue-900 dark:text-blue-300 flex items-center gap-2">
              <Download className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              Langkah 1: Unduh Format Template
            </h3>
            <p className="mt-1 text-xs text-blue-800/90 dark:text-blue-300/80 leading-relaxed">
              Pastikan kolom sesuai format: <code>soal</code>, <code>pilihan_a</code>, <code>pilihan_b</code>, <code>pilihan_c</code>, <code>pilihan_d</code>, dan <code>kunci_jawaban</code> (A/B/C/D, atau pisahkan koma seperti <code>A,C</code> untuk multi-jawaban). Kolom gambar, video YouTube, pembahasan, dan kategori bersifat opsional.
            </p>

            <div className="mt-3 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={unduhTemplateExcel}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition-colors shadow-sm"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Unduh Template Excel (.xlsx)</span>
              </button>

              <button
                type="button"
                onClick={unduhTemplateCsv}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-bold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-sm"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Unduh Template CSV (.csv)</span>
              </button>
            </div>
          </div>

          {/* Bagian Upload Berkas */}
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-[#0f172a] flex items-center gap-2">
              <Upload className="h-4 w-4 text-[#2563eb]" />
              Langkah 2: Pilih atau Unggah Berkas Soal
            </h3>

            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={tanganiPilihBerkas}
              className="hidden"
            />

            <div
              onClick={() => fileInputRef.current?.click()}
              className="cursor-pointer rounded-2xl border-2 border-dashed border-[#94a3b8] hover:border-[#2563eb] bg-[#f8fafc] p-6 text-center transition-colors hover:bg-[#eff6ff]/30"
            >
              <Upload className="mx-auto h-8 w-8 text-[#64748b]" />
              <p className="mt-2 text-sm font-semibold text-[#0f172a]">
                Klik di sini untuk memilih berkas (.xlsx, .xls, .csv)
              </p>
              <p className="text-xs text-[#64748b] mt-0.5">
                {namaBerkas ? `Berkas terpilih: ${namaBerkas}` : "Maksimal 200 soal per unggahan"}
              </p>
            </div>
          </div>

          {/* Pesan Kesalahan */}
          {pesanError && (
            <div className="flex items-center gap-2 rounded-xl border border-[#fed7aa] bg-[#fff7ed] p-4 text-sm text-[#9a3412]">
              <AlertTriangle className="h-5 w-5 flex-shrink-0 text-[#ea580c]" />
              <span>{pesanError}</span>
            </div>
          )}

          {/* Loading Baca Berkas */}
          {sedangBaca && (
            <div className="py-6 text-center text-sm text-[#475569] flex items-center justify-center gap-2">
              <RefreshCw className="h-4 w-4 animate-spin text-[#2563eb]" />
              <span>Menganalisis dan memvalidasi baris berkas...</span>
            </div>
          )}

          {/* Pratinjau Hasil Validasi */}
          {(barisValid.length > 0 || barisMasalah.length > 0) && (
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between border-b border-[#e2e8f0] pb-2">
                <div className="flex gap-4">
                  <button
                    type="button"
                    onClick={() => setTabPratinjau("valid")}
                    className={`pb-2 text-sm font-bold border-b-2 flex items-center gap-1.5 transition-colors ${
                      tabPratinjau === "valid"
                        ? "border-[#15803d] text-[#15803d]"
                        : "border-transparent text-[#64748b] hover:text-[#0f172a]"
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4 text-[#15803d]" />
                    <span>Siap Diimpor ({barisValid.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTabPratinjau("masalah")}
                    className={`pb-2 text-sm font-bold border-b-2 flex items-center gap-1.5 transition-colors ${
                      tabPratinjau === "masalah"
                        ? "border-[#ea580c] text-[#ea580c]"
                        : "border-transparent text-[#64748b] hover:text-[#0f172a]"
                    }`}
                  >
                    <AlertTriangle className="h-4 w-4 text-[#ea580c]" />
                    <span>Baris Bermasalah ({barisMasalah.length})</span>
                  </button>
                </div>
              </div>

              {/* Tabel Pratinjau Baris Valid */}
              {tabPratinjau === "valid" && (
                <div className="overflow-x-auto max-h-60 rounded-xl border border-[#e2e8f0]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#f8fafc] text-[#475569] font-semibold border-b border-[#e2e8f0]">
                      <tr>
                        <th className="py-2 px-3 w-12 text-center">Baris</th>
                        <th className="py-2 px-3">Pertanyaan</th>
                        <th className="py-2 px-3 w-16 text-center">Kunci</th>
                        <th className="py-2 px-3">Kategori</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f1f5f9]">
                      {barisValid.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-6 text-center text-[#64748b]">
                            Tidak ada baris yang valid.
                          </td>
                        </tr>
                      ) : (
                        barisValid.map((item, idx) => (
                          <tr key={idx} className="hover:bg-[#f8fafc]">
                            <td className="py-2.5 px-3 text-center font-bold text-[#64748b]">
                              #{item.nomorBaris}
                            </td>
                            <td className="py-2.5 px-3 font-medium text-[#0f172a] max-w-md truncate">
                              {item.soal}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <span className="inline-flex h-6 min-w-6 px-1.5 items-center justify-center rounded-full bg-[#dcfce7] font-bold text-[#15803d]">
                                {item.kunci_jawaban}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-[#64748b]">
                              {item.kategori || "-"}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Tabel Pratinjau Baris Bermasalah */}
              {tabPratinjau === "masalah" && (
                <div className="overflow-x-auto max-h-60 rounded-xl border border-[#fed7aa] bg-[#fff7ed]/40">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#fff7ed] text-[#9a3412] font-semibold border-b border-[#fed7aa]">
                      <tr>
                        <th className="py-2 px-3 w-16 text-center">Baris Asli</th>
                        <th className="py-2 px-3">Penyebab Masalah (Bahasa Indonesia)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ffedd5]">
                      {barisMasalah.length === 0 ? (
                        <tr>
                          <td colSpan={2} className="py-6 text-center text-[#15803d] font-semibold">
                            Alhamdulillah, tidak ada baris yang bermasalah!
                          </td>
                        </tr>
                      ) : (
                        barisMasalah.map((item, idx) => (
                          <tr key={idx} className="hover:bg-[#ffedd5]/50">
                            <td className="py-2.5 px-3 text-center font-bold text-[#c2410c]">
                              Baris {item.nomorBaris}
                            </td>
                            <td className="py-2.5 px-3 text-[#9a3412]">
                              <ul className="list-disc list-inside space-y-0.5">
                                {item.alasan.map((als, aIdx) => (
                                  <li key={aIdx}>{als}</li>
                                ))}
                              </ul>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Aksi */}
        <div className="grid grid-cols-2 gap-3 border-t border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-4 bg-slate-50/80 dark:bg-slate-900/80">
          <button
            type="button"
            onClick={onTutup}
            className="min-h-[48px] w-full inline-flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Batal
          </button>

          <button
            type="button"
            onClick={tanganiKirimImpor}
            disabled={barisValid.length === 0 || sedangKirim}
            className="tombol-utama !min-h-[48px] w-full !px-3 !text-xs sm:!text-sm flex items-center justify-center gap-2 shadow-md shadow-blue-500/20"
          >
            <FileCheck className="h-4 w-4 shrink-0" />
            <span className="truncate">
              {sedangKirim
                ? "Mengimpor..."
                : `Konfirmasi (${barisValid.length} Soal)`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
