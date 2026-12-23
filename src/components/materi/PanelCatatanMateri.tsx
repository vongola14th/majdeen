"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  Loader2,
  NotebookPen,
  Pause,
  Play,
  Plus,
  Trash2,
} from "lucide-react";
import type { CatatanMateri } from "@/types/database";
import EditorTeksKaya from "@/components/EditorTeksKaya";
import { formatMenit } from "@/lib/format-menit";
import { buangPenanda, daftarPenanda, teksPenanda } from "@/lib/penanda-menit";

const MAKS_CATATAN = 50;
const JEDA_AUTOSAVE_MS = 900;

type StatusSimpan = "idle" | "menunggu" | "menyimpan" | "tersimpan" | "gagal";

/** Satu sesi penyuntingan. Disimpan di ref agar penyimpanan selalu membaca isi terbaru. */
interface DrafCatatan {
  kunci: number;
  id: string | null;
  html: string;
  versi: number;
  versiTersimpan: number;
  proses: Promise<boolean> | null;
}

function urutkanCatatan(list: CatatanMateri[]): CatatanMateri[] {
  return [...list].sort((a, b) => {
    if (a.detik !== null && b.detik !== null && a.detik !== b.detik) {
      return a.detik - b.detik;
    }
    if ((a.detik === null) !== (b.detik === null)) return a.detik === null ? 1 : -1;
    return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
  });
}

function barisTeks(isi: string | null, format?: string): string[] {
  if (!isi) return [];
  const teks =
    format === "html"
      ? isi
          .replace(/<\/(p|div|h2|h3|h4|li|blockquote)>/gi, "\n")
          .replace(/<br\s*\/?>/gi, "\n")
          .replace(/<[^>]+>/g, "")
          .replace(/&nbsp;/gi, " ")
          .replace(/&lt;/gi, "<")
          .replace(/&gt;/gi, ">")
          .replace(/&quot;/gi, '"')
          .replace(/&amp;/gi, "&")
      : isi;
  return teks
    .split(/\r?\n/)
    .map((b) => buangPenanda(b).trim())
    .filter(Boolean);
}

function teksKeHtmlAman(teks: string): string {
  return teks
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .split(/\r?\n/)
    .map((baris) => `<p>${baris || "<br>"}</p>`)
    .join("");
}

function htmlUntukEditor(c: CatatanMateri): string {
  const html = c.format === "html" ? c.isi || "" : teksKeHtmlAman(c.isi || "");
  if (c.detik === null || daftarPenanda(html).length > 0) return html;
  // Catatan lama menyimpan satu menit di luar teks: pindahkan ke awal tulisan.
  const penanda = teksPenanda(c.detik);
  const sisip = html.replace(/^(<(?:p|h2|h3)(?:\s[^>]*)?>)/, `$1${penanda} `);
  return sisip === html ? `<p>${penanda}</p>${html}` : sisip;
}

export default function PanelCatatanMateri({
  materiId,
  catatanAwal,
  bermedia,
  posisiSekarang,
  sedangPutar,
  onLompat,
  onTogglePutar,
  onUbahJumlah,
  onUbahMenulis,
}: {
  materiId: string;
  catatanAwal: CatatanMateri[];
  bermedia: boolean;
  posisiSekarang: number;
  sedangPutar: boolean;
  onLompat: (detik: number) => void;
  onTogglePutar: () => void;
  onUbahJumlah: (jumlah: number) => void;
  onUbahMenulis?: (menulis: boolean) => void;
}) {
  const [daftar, setDaftar] = useState<CatatanMateri[]>(() =>
    urutkanCatatan(catatanAwal)
  );
  const [editor, setEditor] = useState<{ kunci: number; htmlAwal: string } | null>(
    null
  );
  const [status, setStatus] = useState<StatusSimpan>("idle");
  const [error, setError] = useState<string | null>(null);

  const drafRef = useRef<DrafCatatan | null>(null);
  const kunciRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    onUbahJumlah(daftar.length);
  }, [daftar.length, onUbahJumlah]);

  const sedangMenulis = editor !== null;
  useEffect(() => {
    onUbahMenulis?.(sedangMenulis);
  }, [sedangMenulis, onUbahMenulis]);

  const hentikanTimer = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
  };

  // Satu draf hanya punya satu proses simpan. Perubahan yang masuk saat proses
  // berjalan disimpan pada putaran berikutnya, sehingga catatan baru tidak ganda.
  const simpanDraf = useCallback(
    (draf: DrafCatatan): Promise<boolean> => {
      if (draf.proses) return draf.proses;

      const aktif = () => drafRef.current === draf;
      const jalankan = async (): Promise<boolean> => {
        while (draf.versiTersimpan < draf.versi) {
          if (!draf.html) {
            if (aktif()) setStatus("idle");
            return true;
          }
          const versi = draf.versi;
          if (aktif()) {
            setStatus("menyimpan");
            setError(null);
          }
          try {
            const res = await fetch(`/api/materi/${materiId}/catatan`, {
              method: draf.id ? "PATCH" : "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                ...(draf.id ? { catatan_id: draf.id } : { jenis: "catatan" }),
                isi: draf.html,
                format: "html",
                // Menit pertama dipakai untuk mengurutkan daftar catatan.
                detik: daftarPenanda(draf.html)[0] ?? null,
              }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Gagal menyimpan catatan.");

            const tersimpan = data.catatan as CatatanMateri;
            draf.id = tersimpan.id;
            draf.versiTersimpan = versi;
            setDaftar((prev) =>
              urutkanCatatan([
                ...prev.filter((c) => c.id !== tersimpan.id),
                tersimpan,
              ])
            );
          } catch (err) {
            if (aktif()) {
              setStatus("gagal");
              setError(
                err instanceof Error && !(err instanceof TypeError)
                  ? err.message
                  : "Koneksi terputus."
              );
            }
            return false;
          }
        }
        if (aktif()) setStatus("tersimpan");
        return true;
      };

      draf.proses = jalankan().finally(() => {
        draf.proses = null;
      });
      return draf.proses;
    },
    [materiId]
  );

  // Pindah halaman di dalam aplikasi: simpan ketikan terakhir yang belum terkirim.
  useEffect(() => {
    return () => {
      hentikanTimer();
      if (drafRef.current) void simpanDraf(drafRef.current);
    };
  }, [simpanDraf]);

  const belumAman = status === "menunggu" || status === "menyimpan" || status === "gagal";
  useEffect(() => {
    if (!belumAman) return;
    const tahan = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", tahan);
    return () => window.removeEventListener("beforeunload", tahan);
  }, [belumAman]);

  function ubahDraf(html: string) {
    const draf = drafRef.current;
    if (!draf) return;
    draf.html = html;
    draf.versi += 1;
    hentikanTimer();
    if (!draf.html) {
      setStatus("idle");
      return;
    }
    setStatus("menunggu");
    timerRef.current = setTimeout(() => void simpanDraf(draf), JEDA_AUTOSAVE_MS);
  }

  function bukaEditor(c: CatatanMateri | null) {
    const htmlAwal = c ? htmlUntukEditor(c) : "";
    kunciRef.current += 1;
    drafRef.current = {
      kunci: kunciRef.current,
      id: c?.id ?? null,
      html: htmlAwal,
      versi: 0,
      versiTersimpan: 0,
      proses: null,
    };
    setStatus("idle");
    setError(null);
    setEditor({ kunci: kunciRef.current, htmlAwal });
  }

  function lepasEditor() {
    hentikanTimer();
    drafRef.current = null;
    setEditor(null);
    setStatus("idle");
    setError(null);
  }

  async function tutupEditor() {
    const draf = drafRef.current;
    hentikanTimer();
    if (draf && !(await simpanDraf(draf))) return;
    if (drafRef.current === draf) lepasEditor();
  }

  async function hapusCatatan(id: string) {
    if (!window.confirm("Hapus catatan ini?")) return;
    try {
      const res = await fetch(
        `/api/materi/${materiId}/catatan?catatan_id=${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error();
      setDaftar((prev) => prev.filter((c) => c.id !== id));
      setError(null);
    } catch {
      setError("Catatan gagal dihapus. Coba lagi.");
    }
  }

  if (editor) {
    return (
      <div className="space-y-2.5">
        <button
          type="button"
          onClick={() => void tutupEditor()}
          className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Semua catatan
        </button>

        <EditorTeksKaya
          key={editor.kunci}
          ringkas
          nilaiAwal={editor.htmlAwal}
          onChange={ubahDraf}
          onKlikMenit={bermedia ? onLompat : undefined}
          placeholder="Baris pertama menjadi judul catatan..."
          tinggiMinimal="min-h-[180px]"
          atas={
            bermedia
              ? (sisipkanMenit) => (
                  <div className="flex items-center gap-2 px-2.5 py-2">
                    <button
                      type="button"
                      // Fokus tetap di editor supaya penanda masuk di posisi kursor.
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => sisipkanMenit(posisiSekarang)}
                      title="Sisipkan penanda menit di posisi kursor"
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-2.5 text-xs font-bold text-white hover:bg-blue-500 cursor-pointer"
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                      Tandai menit
                      <span className="tabular-nums">
                        {formatMenit(posisiSekarang)}
                      </span>
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={onTogglePutar}
                      title={sedangPutar ? "Jeda" : "Putar"}
                      aria-label={sedangPutar ? "Jeda" : "Putar"}
                      className="ml-auto inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {sedangPutar ? (
                        <Pause className="h-4 w-4" />
                      ) : (
                        <Play className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                )
              : undefined
          }
          bawah={
            <div
              aria-live="polite"
              className="flex min-h-9 flex-wrap items-center gap-x-3 gap-y-1 px-3.5 py-2 text-[11px] font-semibold"
            >
              {status === "idle" && (
                <span className="text-slate-500 dark:text-slate-400">
                  Tersimpan otomatis saat Anda mengetik
                </span>
              )}
              {(status === "menunggu" || status === "menyimpan") && (
                <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Menyimpan…
                </span>
              )}
              {status === "tersimpan" && (
                <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-3 w-3" />
                  Tersimpan
                </span>
              )}
              {status === "gagal" && (
                <>
                  <span className="inline-flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
                    <AlertCircle className="h-3 w-3" />
                    Belum tersimpan: {error}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (drafRef.current) void simpanDraf(drafRef.current);
                    }}
                    className="font-bold text-blue-600 dark:text-blue-400 underline cursor-pointer"
                  >
                    Coba lagi
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm("Buang perubahan yang belum tersimpan?")) {
                        lepasEditor();
                      }
                    }}
                    className="text-slate-500 dark:text-slate-400 underline cursor-pointer"
                  >
                    Buang perubahan
                  </button>
                </>
              )}
            </div>
          }
        />
      </div>
    );
  }

  const penuh = daftar.length >= MAKS_CATATAN;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          Hanya Anda yang bisa membaca
          <span className="ml-2 tabular-nums">
            {daftar.length}/{MAKS_CATATAN}
          </span>
        </p>
        <button
          type="button"
          disabled={penuh}
          onClick={() => bukaEditor(null)}
          className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 text-xs font-bold text-white hover:bg-blue-500 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
        >
          <Plus className="h-3.5 w-3.5" />
          Catatan baru
        </button>
      </div>

      {error && (
        <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          {error}
        </p>
      )}

      {daftar.length === 0 ? (
        <div className="flex items-center gap-3 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 px-4 py-5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          <NotebookPen className="h-5 w-5 shrink-0" />
          <span>
            Belum ada catatan.
            {bermedia && " Sisipkan penanda menit di tulisan agar bagian video mudah diputar ulang."}
          </span>
        </div>
      ) : (
        <ul className="divide-y divide-slate-200/80 dark:divide-slate-800 overflow-hidden rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-slate-900/50">
          {daftar.map((c) => {
            const baris = barisTeks(c.isi, c.format);
            const sisaPenanda = daftarPenanda(c.isi).length - 1;
            return (
              <li key={c.id} className="flex items-center gap-2 px-2.5 py-1.5">
                {c.detik !== null && bermedia && (
                  <button
                    type="button"
                    onClick={() => onLompat(c.detik!)}
                    title="Putar dari menit ini"
                    aria-label={`Putar dari menit ${formatMenit(c.detik)}`}
                    className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 px-2 text-[11px] font-bold tabular-nums text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 cursor-pointer"
                  >
                    <Play className="h-3 w-3 fill-current" />
                    {formatMenit(c.detik)}
                  </button>
                )}
                {sisaPenanda > 0 && bermedia && (
                  <span
                    title={`${sisaPenanda} penanda menit lainnya`}
                    className="shrink-0 text-[11px] font-bold tabular-nums text-slate-500 dark:text-slate-400"
                  >
                    +{sisaPenanda}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => bukaEditor(c)}
                  className="min-h-[44px] min-w-0 flex-1 rounded-lg px-1.5 py-1 text-left hover:bg-slate-100/80 dark:hover:bg-slate-800/60 cursor-pointer"
                >
                  <span className="block truncate text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                    {baris[0] || "Penanda menit"}
                  </span>
                  {baris.length > 1 && (
                    <span className="block truncate text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                      {baris.slice(1).join(" ")}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void hapusCatatan(c.id)}
                  title="Hapus catatan"
                  aria-label={`Hapus catatan ${baris[0] || ""}`}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
