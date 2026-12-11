"use client";

import { useEffect, useState } from "react";
import { Sun, Moon, Monitor } from "lucide-react";

export type PilihanTema = "terang" | "gelap" | "sistem";

export default function SakelarTema({
  ringkas = false,
}: {
  ringkas?: boolean;
}) {
  const [tema, setTema] = useState<PilihanTema>("sistem");
  const [terpasang, setTerpasang] = useState(false);

  useEffect(() => {
    setTerpasang(true);
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const terapkanKelasSistem = (gelap: boolean) => {
      if (gelap) {
        document.documentElement.classList.add("dark");
        document.documentElement.style.colorScheme = "dark";
      } else {
        document.documentElement.classList.remove("dark");
        document.documentElement.style.colorScheme = "light";
      }
    };

    const tersimpan = localStorage.getItem("arkana_tema") as PilihanTema | null;
    if (tersimpan === "terang" || tersimpan === "gelap") {
      setTema(tersimpan);
    } else {
      setTema("sistem");
      terapkanKelasSistem(mediaQuery.matches);
    }

    const tanganiPerubahanSistem = (e: MediaQueryListEvent) => {
      const modeTersimpan = localStorage.getItem("arkana_tema");
      if (!modeTersimpan || modeTersimpan === "sistem") {
        terapkanKelasSistem(e.matches);
      }
    };

    mediaQuery.addEventListener("change", tanganiPerubahanSistem);
    return () => mediaQuery.removeEventListener("change", tanganiPerubahanSistem);
  }, []);

  const terapkanTema = (pilihan: PilihanTema) => {
    setTema(pilihan);
    const root = document.documentElement;

    if (pilihan === "terang") {
      localStorage.setItem("arkana_tema", "terang");
      root.classList.remove("dark");
      root.style.colorScheme = "light";
    } else if (pilihan === "gelap") {
      localStorage.setItem("arkana_tema", "gelap");
      root.classList.add("dark");
      root.style.colorScheme = "dark";
    } else {
      localStorage.removeItem("arkana_tema");
      const sistemGelap = window.matchMedia("(prefers-color-scheme: dark)").matches;
      if (sistemGelap) {
        root.classList.add("dark");
        root.style.colorScheme = "dark";
      } else {
        root.classList.remove("dark");
        root.style.colorScheme = "light";
      }
    }
  };

  const putarTema = () => {
    const urutan: PilihanTema[] = ["sistem", "terang", "gelap"];
    const idxBerikut = (urutan.indexOf(tema) + 1) % urutan.length;
    terapkanTema(urutan[idxBerikut]);
  };

  if (!terpasang) {
    return (
      <div
        className={`flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200/60 dark:border-slate-700/60 animate-pulse ${
          ringkas ? "h-8 w-8 sm:h-9 sm:w-[108px]" : "h-9 w-[108px]"
        }`}
      />
    );
  }

  return (
    <>
      {/* Mode Ringkas Mobile: 1 tombol compact (default Sistem, tap untuk ganti) */}
      {ringkas && (
        <button
          type="button"
          onClick={putarTema}
          title={`Tema: ${tema === "sistem" ? "Ikuti Sistem" : tema === "terang" ? "Terang" : "Gelap"} (ketuk untuk ganti)`}
          aria-label="Ganti tema tampilan"
          className="sm:hidden inline-flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100/90 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/60 text-slate-700 dark:text-slate-200 shadow-xs backdrop-blur-sm transition-transform active:scale-95 cursor-pointer"
        >
          {tema === "terang" ? (
            <Sun className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          ) : tema === "gelap" ? (
            <Moon className="w-4 h-4 text-blue-500 dark:text-blue-300" />
          ) : (
            <Monitor className="w-4 h-4 text-blue-600 dark:text-blue-300" />
          )}
        </button>
      )}

      <div
        role="group"
        aria-label="Pilihan Tema Tampilan"
        className={`${
          ringkas ? "hidden sm:inline-flex" : "inline-flex"
        } items-center gap-1 p-1 bg-slate-100/90 dark:bg-slate-800/80 rounded-xl border border-slate-200/70 dark:border-slate-700/60 shadow-xs backdrop-blur-sm`}
      >
      <button
        type="button"
        onClick={() => terapkanTema("terang")}
        title="Mode Terang"
        aria-pressed={tema === "terang"}
        className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-medium transition-all duration-200 ${
          tema === "terang"
            ? "bg-white text-blue-600 shadow-xs dark:bg-slate-700 dark:text-blue-400 font-semibold"
            : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
        }`}
      >
        <Sun className="w-3.5 h-3.5" />
        {!ringkas && <span>Terang</span>}
      </button>

      <button
        type="button"
        onClick={() => terapkanTema("gelap")}
        title="Mode Gelap"
        aria-pressed={tema === "gelap"}
        className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-medium transition-all duration-200 ${
          tema === "gelap"
            ? "bg-slate-900 text-blue-400 shadow-xs dark:bg-slate-700 dark:text-blue-300 font-semibold"
            : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
        }`}
      >
        <Moon className="w-3.5 h-3.5" />
        {!ringkas && <span>Gelap</span>}
      </button>

      <button
        type="button"
        onClick={() => terapkanTema("sistem")}
        title="Ikuti Tema Sistem"
        aria-pressed={tema === "sistem"}
        className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-medium transition-all duration-200 ${
          tema === "sistem"
            ? "bg-white text-blue-600 shadow-xs dark:bg-slate-700 dark:text-blue-300 font-semibold"
            : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
        }`}
      >
        <Monitor className="w-3.5 h-3.5" />
        {!ringkas && <span>Sistem</span>}
      </button>
      </div>
    </>
  );
}
