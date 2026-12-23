"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const AMBANG_TERLIHAT = 0.5;

/**
 * Menentukan kapan video perlu mengecil dan mengikuti layar.
 * Sekali muncul, video mini bertahan (termasuk saat dijeda) sampai pemutar
 * besar terlihat lagi atau ditutup pengguna.
 */
export function useVideoMini(tersedia: boolean, sedangDipakai: boolean) {
  const wadahRef = useRef<HTMLDivElement | null>(null);
  const [terlihat, setTerlihat] = useState(true);
  const [ditutup, setDitutup] = useState(false);
  const [terpicu, setTerpicu] = useState(false);

  useEffect(() => {
    const el = wadahRef.current;
    if (!tersedia || !el) {
      setTerlihat(true);
      return;
    }
    // Header atas (3.5rem) di layar kecil menutupi sebagian video.
    const tinggiHeader = window.matchMedia("(min-width: 1024px)").matches ? 0 : 56;
    const pengamat = new IntersectionObserver(
      ([entri]) => {
        // Layar penuh mengubah ukuran viewport tanpa pengguna menggulir.
        if (document.fullscreenElement) return;
        setTerlihat(entri.intersectionRatio >= AMBANG_TERLIHAT);
      },
      {
        threshold: [0, AMBANG_TERLIHAT],
        rootMargin: `-${tinggiHeader}px 0px 0px 0px`,
      }
    );
    pengamat.observe(el);
    return () => pengamat.disconnect();
  }, [tersedia]);

  useEffect(() => {
    if (terlihat) {
      setTerpicu(false);
      setDitutup(false);
    } else if (sedangDipakai) {
      setTerpicu(true);
    }
  }, [terlihat, sedangDipakai]);

  const mini = tersedia && !terlihat && !ditutup && terpicu;

  // Di HP video mini menempel di atas: jaga agar kursor tidak tergulir ke baliknya.
  useEffect(() => {
    if (!mini || !window.matchMedia("(max-width: 639px)").matches) return;
    const akar = document.documentElement;
    const semula = akar.style.scrollPaddingTop;
    akar.style.scrollPaddingTop = "calc(56.25vw + 6rem)";
    return () => {
      akar.style.scrollPaddingTop = semula;
    };
  }, [mini]);

  const tutup = useCallback(() => setDitutup(true), []);
  const kembali = useCallback(() => {
    wadahRef.current?.scrollIntoView({
      block: "center",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  }, []);

  return { wadahRef, mini, tutup, kembali };
}
