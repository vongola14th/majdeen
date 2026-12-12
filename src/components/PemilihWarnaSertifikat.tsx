"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { Pipette, ChevronDown, Check } from "lucide-react";

interface PemilihWarnaSertifikatProps {
  nilai: string;
  onChange: (hexBaru: string) => void;
  onAktifkanPipetCanvas?: () => void;
  kompak?: boolean;
  onResetWarna?: () => void;
}

const PRESET_WARNA = [
  "#1E3A8A",
  "#0F172A",
  "#B45309",
  "#15803D",
  "#9F1239",
  "#475569",
  "#FFFFFF",
];

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function hexKeHsv(hex: string): { h: number; s: number; v: number } {
  const bersih = hex.replace("#", "").trim();
  const full =
    bersih.length === 3
      ? bersih
          .split("")
          .map((c) => c + c)
          .join("")
      : bersih.padEnd(6, "0").slice(0, 6);

  const r = parseInt(full.slice(0, 2), 16) / 255 || 0;
  const g = parseInt(full.slice(2, 4), 16) / 255 || 0;
  const b = parseInt(full.slice(4, 6), 16) / 255 || 0;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }

  const s = max === 0 ? 0 : (d / max) * 100;
  const v = max * 100;
  return { h, s, v };
}

function hsvKeHex(h: number, s: number, v: number): string {
  const sn = clamp(s, 0, 100) / 100;
  const vn = clamp(v, 0, 100) / 100;
  const c = vn * sn;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = vn - c;

  let r = 0,
    g = 0,
    b = 0;
  if (h < 60) {
    r = c;
    g = x;
  } else if (h < 120) {
    r = x;
    g = c;
  } else if (h < 180) {
    g = c;
    b = x;
  } else if (h < 240) {
    g = x;
    b = c;
  } else if (h < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }

  const toHex = (n: number) =>
    Math.round((n + m) * 255)
      .toString(16)
      .padStart(2, "0")
      .toUpperCase();

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export default function PemilihWarnaSertifikat({
  nilai,
  onChange,
  onAktifkanPipetCanvas,
  kompak = false,
  onResetWarna,
}: PemilihWarnaSertifikatProps) {
  const [terbuka, setTerbuka] = useState(false);
  const [hsv, setHsv] = useState(() => hexKeHsv(nilai || "#0F172A"));
  const [inputHex, setInputHex] = useState(() =>
    /^#[0-9a-fA-F]{3,6}$/.test(nilai || "") ? (nilai || "").toUpperCase() : "#0F172A"
  );
  const [dukungEyedropper, setDukungEyedropper] = useState(false);
  const [infoPipet, setInfoPipet] = useState<string | null>(null);

  const wadahRef = useRef<HTMLDivElement | null>(null);
  const padRef = useRef<HTMLDivElement | null>(null);
  const sedangDragPad = useRef(false);
  const sedangKetikHex = useRef(false);

  useEffect(() => {
    setDukungEyedropper(
      typeof window !== "undefined" && "EyeDropper" in window
    );
  }, []);

  // Sinkronkan HSV & teks Hex jika elemen lain dipilih dari luar
  useEffect(() => {
    if (!sedangDragPad.current && /^#[0-9a-fA-F]{3,6}$/.test(nilai)) {
      setHsv(hexKeHsv(nilai));
      if (!sedangKetikHex.current) {
        setInputHex(nilai.toUpperCase());
      }
    }
  }, [nilai]);

  // Tutup saat klik di luar
  useEffect(() => {
    if (!terbuka) return;
    const tanganiKlikLuar = (e: MouseEvent | TouchEvent) => {
      if (wadahRef.current && !wadahRef.current.contains(e.target as Node)) {
        setTerbuka(false);
      }
    };
    const tanganiEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setTerbuka(false);
    };
    document.addEventListener("mousedown", tanganiKlikLuar);
    document.addEventListener("touchstart", tanganiKlikLuar);
    window.addEventListener("keydown", tanganiEsc);
    return () => {
      document.removeEventListener("mousedown", tanganiKlikLuar);
      document.removeEventListener("touchstart", tanganiKlikLuar);
      window.removeEventListener("keydown", tanganiEsc);
    };
  }, [terbuka]);

  const perbaruiDariPad = useCallback(
    (clientX: number, clientY: number) => {
      const el = padRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const s = clamp(((clientX - rect.left) / rect.width) * 100, 0, 100);
      const v = clamp((1 - (clientY - rect.top) / rect.height) * 100, 0, 100);
      setHsv((prev) => {
        const next = { ...prev, s, v };
        const hexBaru = hsvKeHex(next.h, next.s, next.v);
        setInputHex(hexBaru);
        onChange(hexBaru);
        return next;
      });
    },
    [onChange]
  );

  async function pakaiEyedropper() {
    setInfoPipet(null);
    if (!dukungEyedropper) {
      if (onAktifkanPipetCanvas) {
        setTerbuka(false);
        onAktifkanPipetCanvas();
        return;
      }
      setInfoPipet("Pipet layar hanya didukung di Chrome / Edge desktop.");
      return;
    }
    try {
      const EyeDropperCtor = (
        window as unknown as {
          EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> };
        }
      ).EyeDropper;
      if (!EyeDropperCtor) return;
      const picker = new EyeDropperCtor();
      const hasil = await picker.open();
      if (hasil?.sRGBHex) {
        const hex = hasil.sRGBHex.toUpperCase();
        setHsv(hexKeHsv(hex));
        setInputHex(hex);
        onChange(hex);
      }
    } catch {
      // Pengguna menekan Esc / membatalkan pipet
    }
  }

  const warnaHueMurni = hsvKeHex(hsv.h, 100, 100);
  const warnaTampil = /^#[0-9a-fA-F]{3,6}$/.test(nilai)
    ? nilai.toUpperCase()
    : "#0F172A";

  return (
    <div ref={wadahRef} className="relative">
      {/* Tombol Pemicu Ringkas */}
      <button
        type="button"
        onMouseDown={kompak ? (e) => e.preventDefault() : undefined}
        onClick={() => {
          setTerbuka((v) => !v);
          setInfoPipet(null);
        }}
        aria-expanded={terbuka}
        title="Pilih warna"
        className={
          kompak
            ? `inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[11px] font-bold transition-colors cursor-pointer ${
                terbuka
                  ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs"
                  : "text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700"
              }`
            : `w-full h-[42px] flex items-center justify-between gap-2 rounded-xl border px-2.5 bg-white dark:bg-slate-900 transition-colors cursor-pointer ${
                terbuka
                  ? "border-blue-500 ring-2 ring-blue-500/20"
                  : "border-slate-200 dark:border-slate-800 hover:border-blue-400"
              }`
        }
      >
        <span className="flex items-center gap-1.5 min-w-0">
          <span
            className={
              kompak
                ? "h-3.5 w-3.5 shrink-0 rounded-full border border-slate-300/80 dark:border-slate-500 shadow-xs"
                : "h-6 w-6 shrink-0 rounded-lg border border-slate-300/80 dark:border-slate-600 shadow-xs"
            }
            style={{ backgroundColor: warnaTampil }}
          />
          <span className={kompak ? "text-[11px] font-bold" : "text-[11px] font-bold text-slate-700 dark:text-slate-200 truncate"}>
            {kompak ? "Warna" : "Pilih Warna"}
          </span>
        </span>
        <ChevronDown
          className={`h-3 w-3 shrink-0 text-slate-400 transition-transform ${
            terbuka ? "rotate-180 text-blue-600" : ""
          }`}
        />
      </button>

      {/* Panel Color Picker In-App (Expand di dalam aplikasi, bukan dialog OS) */}
      {terbuka && (
        <div
          onMouseDown={kompak ? (e) => e.preventDefault() : undefined}
          className="absolute right-0 top-[calc(100%+8px)] z-50 w-[260px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 shadow-2xl space-y-3"
        >
          {/* 1. Area Spektrum 2D (Drag & Drop Saturation/Brightness) */}
          <div
            ref={padRef}
            onPointerDown={(e) => {
              sedangDragPad.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              perbaruiDariPad(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (!sedangDragPad.current) return;
              perbaruiDariPad(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              sedangDragPad.current = false;
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
            }}
            className="relative h-36 w-full rounded-xl overflow-hidden cursor-crosshair select-none touch-none border border-slate-200/80 dark:border-slate-700"
            style={{
              backgroundColor: warnaHueMurni,
              backgroundImage:
                "linear-gradient(to top, #000000, transparent), linear-gradient(to right, #ffffff, transparent)",
            }}
          >
            <span
              className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1.5px_rgba(15,23,42,0.7)]"
              style={{
                left: `${hsv.s}%`,
                top: `${100 - hsv.v}%`,
                backgroundColor: warnaTampil,
              }}
            />
          </div>

          {/* 2. Hue Slider + Tombol Eyedropper (Pipet) */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={pakaiEyedropper}
              title={
                dukungEyedropper
                  ? "Eyedropper: ambil sampel warna dari layar"
                  : "Pipet Canvas: tap langsung warna pada gambar sertifikat"
              }
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
            >
              <Pipette className="h-4 w-4" />
            </button>

            <div className="flex-1 flex items-center">
              <input
                type="range"
                min={0}
                max={359}
                value={Math.round(hsv.h)}
                onChange={(e) => {
                  const hBaru = Number(e.target.value);
                  setHsv((prev) => {
                    const next = { ...prev, h: hBaru };
                    const hexBaru = hsvKeHex(next.h, next.s, next.v);
                    setInputHex(hexBaru);
                    onChange(hexBaru);
                    return next;
                  });
                }}
                aria-label="Pilih rona warna (Hue)"
                className="w-full h-3 rounded-full appearance-none cursor-pointer"
                style={{
                  background:
                    "linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)",
                }}
              />
            </div>
          </div>

          {infoPipet && (
            <p className="text-[10px] font-medium text-amber-600 dark:text-amber-400">
              {infoPipet}
            </p>
          )}

          {/* 3. Baris Preset Warna Cepat */}
          <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-1.5">
              {PRESET_WARNA.map((hex) => {
                const aktif = warnaTampil === hex;
                return (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => {
                      setHsv(hexKeHsv(hex));
                      setInputHex(hex);
                      onChange(hex);
                    }}
                    className={`flex h-5 w-5 items-center justify-center rounded-full border transition-transform hover:scale-110 cursor-pointer ${
                      aktif
                        ? "ring-2 ring-blue-500 ring-offset-1 dark:ring-offset-slate-900 border-slate-400"
                        : "border-slate-300 dark:border-slate-600"
                    }`}
                    style={{ backgroundColor: hex }}
                    title={hex}
                  >
                    {aktif && (
                      <Check
                        className={`h-3 w-3 ${
                          hex === "#FFFFFF" ? "text-slate-800" : "text-white"
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Input Kode Hex Manual */}
          <div className="flex items-center gap-2 pt-1.5 border-t border-slate-100 dark:border-slate-800">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 shrink-0">
              Hex
            </span>
            <div className="relative flex-1 flex items-center">
              <span
                className="pointer-events-none absolute left-2 h-3.5 w-3.5 rounded-sm border border-slate-300/80 dark:border-slate-600"
                style={{ backgroundColor: warnaTampil }}
              />
              <input
                type="text"
                value={inputHex}
                maxLength={7}
                spellCheck={false}
                placeholder="#1E3A8A"
                aria-label="Kode warna Hex"
                onMouseDown={(e) => e.stopPropagation()}
                onFocus={() => {
                  sedangKetikHex.current = true;
                }}
                onChange={(e) => {
                  const mentah = e.target.value.toUpperCase().replace(/[^#0-9A-F]/g, "");
                  const berformat = mentah.startsWith("#") ? mentah : mentah ? `#${mentah}` : "";
                  setInputHex(berformat);
                  const bersih = berformat.replace("#", "");
                  if (bersih.length === 6) {
                    const hexValid = `#${bersih}`;
                    setHsv(hexKeHsv(hexValid));
                    onChange(hexValid);
                  }
                }}
                onBlur={() => {
                  sedangKetikHex.current = false;
                  const bersih = inputHex.replace("#", "");
                  if (bersih.length === 3) {
                    const hexValid = `#${bersih[0]}${bersih[0]}${bersih[1]}${bersih[1]}${bersih[2]}${bersih[2]}`;
                    setInputHex(hexValid);
                    setHsv(hexKeHsv(hexValid));
                    onChange(hexValid);
                  } else if (bersih.length === 6) {
                    const hexValid = `#${bersih}`;
                    setInputHex(hexValid);
                    setHsv(hexKeHsv(hexValid));
                    onChange(hexValid);
                  } else {
                    setInputHex(warnaTampil);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.currentTarget.blur();
                  }
                }}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 pl-7 pr-2 py-1.5 text-[11px] font-mono font-bold text-slate-800 dark:text-slate-100 focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
              />
            </div>
          </div>

          {onResetWarna && (
            <button
              type="button"
              onClick={() => {
                onResetWarna();
                setTerbuka(false);
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 py-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              Reset ke Warna Global
            </button>
          )}
        </div>
      )}
    </div>
  );
}
