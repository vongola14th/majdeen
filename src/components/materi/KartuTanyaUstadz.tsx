"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Clock,
  Loader2,
  MessageCircleQuestion,
  Play,
  Send,
  X,
} from "lucide-react";
import { formatMenit } from "@/lib/format-menit";

export interface ItemPertanyaanMateri {
  id: string;
  isi: string;
  anonim: boolean;
  status_baca: string;
  balasan: string | null;
  dibalas_pada: string | null;
  dibalas_oleh_nama?: string | null;
  timestamp_detik: number | null;
  created_at: string;
}

const MAKS_KARAKTER = 1000;

export default function KartuTanyaUstadz({
  materiId,
  pertanyaanAwal,
  bermedia,
  posisiSekarang,
  onJeda,
  onLompat,
}: {
  materiId: string;
  pertanyaanAwal: ItemPertanyaanMateri[];
  bermedia: boolean;
  posisiSekarang: number;
  onJeda: () => void;
  onLompat: (detik: number) => void;
}) {
  const [daftar, setDaftar] = useState(pertanyaanAwal);
  const [panel, setPanel] = useState<"tutup" | "tulis" | "riwayat">("tutup");
  const [terbukaId, setTerbukaId] = useState<string | null>(null);
  const [isi, setIsi] = useState("");
  const [anonim, setAnonim] = useState(false);
  const [menit, setMenit] = useState<number | null>(null);
  const [mengirim, setMengirim] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [baruTerkirim, setBaruTerkirim] = useState(false);

  const jumlahDibalas = daftar.filter((q) => q.balasan).length;

  function bukaTulis() {
    if (panel === "tulis") {
      setPanel("tutup");
      return;
    }
    if (bermedia) {
      onJeda();
      // Draf yang belum terkirim mempertahankan menit asalnya.
      if (!isi.trim()) setMenit(Math.floor(posisiSekarang));
    }
    setError(null);
    setBaruTerkirim(false);
    setPanel("tulis");
  }

  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    const teks = isi.trim();
    if (teks.length < 3) {
      setError("Pertanyaan minimal 3 karakter.");
      return;
    }
    setMengirim(true);
    setError(null);
    try {
      const res = await fetch("/api/ujian/pesan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sumber: "tanya_ustadz",
          materi_id: materiId,
          timestamp_detik: menit,
          isi: teks,
          anonim,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal mengirim pertanyaan.");
        return;
      }
      const baru = json.data as ItemPertanyaanMateri;
      setDaftar((prev) => [baru, ...prev]);
      setIsi("");
      setMenit(null);
      setBaruTerkirim(true);
      setTerbukaId(baru.id);
      setPanel("riwayat");
    } catch {
      setError("Koneksi terputus. Pertanyaan belum terkirim.");
    } finally {
      setMengirim(false);
    }
  }

  return (
    <section
      aria-label="Tanya Ustadz"
      className="glass-card rounded-2xl border border-indigo-200/70 dark:border-indigo-900/50 p-2"
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={bukaTulis}
          aria-expanded={panel === "tulis"}
          className="inline-flex h-11 min-w-0 items-center gap-2 rounded-xl bg-indigo-600 px-3.5 text-xs sm:text-sm font-bold text-white hover:bg-indigo-500 cursor-pointer"
        >
          <MessageCircleQuestion className="h-4 w-4 shrink-0" />
          <span className="truncate">Tanya Ustadz</span>
          {bermedia && (
            <span className="shrink-0 rounded-md bg-white/20 px-1.5 py-0.5 text-[11px] tabular-nums">
              {formatMenit(
                panel === "tulis" && menit !== null ? menit : posisiSekarang
              )}
            </span>
          )}
        </button>

        {daftar.length > 0 ? (
          <button
            type="button"
            onClick={() => {
              setBaruTerkirim(false);
              setPanel((p) => (p === "riwayat" ? "tutup" : "riwayat"));
            }}
            aria-expanded={panel === "riwayat"}
            className="ml-auto inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <span className="tabular-nums">
              {daftar.length}
              <span className="hidden sm:inline"> pertanyaan</span>
            </span>
            {jumlahDibalas > 0 && (
              <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/70 px-2 py-0.5 text-[10px] tabular-nums text-emerald-700 dark:text-emerald-300">
                <span aria-hidden className="sm:hidden">✓ </span>
                {jumlahDibalas}
                <span className="sr-only sm:not-sr-only"> dijawab</span>
              </span>
            )}
            <ChevronDown
              className={`h-4 w-4 transition-transform ${
                panel === "riwayat" ? "rotate-180" : ""
              }`}
            />
          </button>
        ) : (
          <p className="ml-auto hidden pr-2 text-xs text-slate-500 dark:text-slate-400 sm:block">
            Hanya Anda dan ustadz yang bisa melihat
          </p>
        )}
      </div>

      {panel === "tulis" && (
        <form
          onSubmit={kirim}
          className="mt-2 overflow-hidden rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 focus-within:border-indigo-500"
        >
          <textarea
            rows={3}
            autoFocus
            maxLength={MAKS_KARAKTER}
            value={isi}
            onChange={(e) => setIsi(e.target.value)}
            aria-label="Pertanyaan untuk ustadz"
            placeholder="Bagian mana yang ingin Anda tanyakan?"
            className="block w-full resize-y bg-transparent px-3.5 py-2.5 text-base sm:text-sm text-slate-900 dark:text-white focus:outline-none"
          />
          {error && (
            <p
              role="alert"
              className="flex items-center gap-1.5 px-3.5 pb-2 text-xs font-semibold text-rose-600 dark:text-rose-400"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              {error}
            </p>
          )}
          <div className="flex items-center gap-2 border-t border-slate-200 dark:border-slate-800 px-2 py-1.5">
            {bermedia &&
              (menit !== null ? (
                <button
                  type="button"
                  onClick={() => setMenit(null)}
                  title="Lepas penanda menit"
                  aria-label={`Lepas penanda menit ${formatMenit(menit)}`}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/70 px-2 text-xs font-bold tabular-nums text-indigo-700 dark:text-indigo-300 cursor-pointer"
                >
                  <Clock className="h-3.5 w-3.5" />
                  {formatMenit(menit)}
                  <X className="h-3 w-3" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setMenit(Math.floor(posisiSekarang))}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-600 px-2 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  <Clock className="h-3.5 w-3.5" />
                  Menit
                </button>
              ))}
            <label className="inline-flex h-9 cursor-pointer select-none items-center gap-1.5 px-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={anonim}
                onChange={(e) => setAnonim(e.target.checked)}
                className="h-4 w-4 accent-indigo-600"
              />
              Anonim
            </label>
            {isi.length > MAKS_KARAKTER * 0.8 && (
              <span className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                {isi.length}/{MAKS_KARAKTER}
              </span>
            )}
            <button
              type="submit"
              disabled={mengirim || !isi.trim()}
              className="ml-auto inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-bold text-white hover:bg-indigo-500 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
            >
              {mengirim ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              Kirim
            </button>
          </div>
        </form>
      )}

      {panel === "riwayat" && (
        <div className="mt-2 space-y-2">
          {baruTerkirim && (
            <p
              role="status"
              className="flex items-center gap-1.5 px-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400"
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              Terkirim. Jawaban ustadz akan muncul di sini.
            </p>
          )}
          <ul className="max-h-80 divide-y divide-slate-200/80 dark:divide-slate-800 overflow-y-auto overscroll-contain rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60">
            {daftar.map((q) => {
              const terbuka = terbukaId === q.id;
              return (
                <li key={q.id} className="px-2 py-1">
                  <div className="flex items-center gap-2">
                    {q.timestamp_detik !== null && bermedia && (
                      <button
                        type="button"
                        onClick={() => onLompat(q.timestamp_detik!)}
                        title="Putar dari menit ini"
                        aria-label={`Putar dari menit ${formatMenit(q.timestamp_detik)}`}
                        className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 px-2 text-[11px] font-bold tabular-nums text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 cursor-pointer"
                      >
                        <Play className="h-3 w-3 fill-current" />
                        {formatMenit(q.timestamp_detik)}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setTerbukaId(terbuka ? null : q.id)}
                      aria-expanded={terbuka}
                      className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                    >
                      <span className="min-w-0 flex-1 truncate text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100">
                        {q.isi}
                      </span>
                      <span
                        className={`shrink-0 text-[11px] font-bold ${
                          q.balasan
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        {q.balasan ? "Dijawab" : "Menunggu"}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                          terbuka ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                  </div>
                  {terbuka && (
                    <div className="space-y-2 px-1 pb-2.5 text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                      <p className="whitespace-pre-wrap break-words">{q.isi}</p>
                      {q.anonim && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Dikirim sebagai anonim
                        </p>
                      )}
                      {q.balasan && (
                        <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 p-2.5">
                          <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                            {q.dibalas_oleh_nama || "Ustadz"}
                          </p>
                          <p className="whitespace-pre-wrap break-words">{q.balasan}</p>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
