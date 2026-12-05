"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export default function NavigasiLoadingBar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);

  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearAllTimers = () => {
    for (const timer of timersRef.current) {
      clearTimeout(timer);
    }
    timersRef.current = [];
  };

  // Setiap kali URL berubah (navigasi selesai)
  useEffect(() => {
    clearAllTimers();
    if (loading) {
      setProgress(100);
      const doneTimer = setTimeout(() => {
        setLoading(false);
        setProgress(0);
      }, 220);
      timersRef.current.push(doneTimer);
    }
    return () => {
      clearAllTimers();
    };
  }, [pathname, searchParams]);

  // Listener klik tautan global untuk feedback 0ms instan
  useEffect(() => {
    const handleDocumentClick = (e: MouseEvent) => {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }

      const target = (e.target as HTMLElement).closest("a");
      if (!target) return;

      const href = target.getAttribute("href");
      if (!href) return;

      // Abaikan target external, new tab, download, atau anchor hash saja
      if (
        target.target === "_blank" ||
        target.hasAttribute("download") ||
        href.startsWith("http://") ||
        href.startsWith("https://") ||
        href.startsWith("mailto:") ||
        href.startsWith("tel:") ||
        href.startsWith("#") ||
        href.startsWith("javascript:")
      ) {
        return;
      }

      // Bandingkan URL ternormalisasi agar tidak memicu loading jika tujuannya sama
      try {
        const targetUrl = new URL(target.href, window.location.origin);
        if (targetUrl.origin !== window.location.origin) return;
        const targetPath = targetUrl.pathname + targetUrl.search;
        const currentPath = window.location.pathname + window.location.search;
        if (targetPath === currentPath) return;
      } catch {
        return;
      }

      clearAllTimers();

      // Mulai feedback visual instan (0ms)
      setLoading(true);
      setProgress(25);

      const t1 = setTimeout(() => {
        setProgress((prev) => (prev < 65 ? 65 : prev));
      }, 120);

      const t2 = setTimeout(() => {
        setProgress((prev) => (prev < 85 ? 85 : prev));
      }, 350);

      // Pengaman jika navigasi dibatalkan/gagal agar bar tidak macet selamanya
      const safetyTimer = setTimeout(() => {
        setLoading(false);
        setProgress(0);
      }, 8000);

      timersRef.current.push(t1, t2, safetyTimer);
    };

    document.addEventListener("click", handleDocumentClick, { capture: true });
    return () => {
      clearAllTimers();
      document.removeEventListener("click", handleDocumentClick, { capture: true });
    };
  }, []);

  if (!loading && progress === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed top-0 inset-x-0 z-[9999] h-1 bg-transparent overflow-hidden"
    >
      {/* Glow Neon Bar */}
      <div
        className="h-full bg-gradient-to-r from-blue-600 via-cyan-400 to-indigo-500 shadow-[0_0_12px_rgba(59,130,246,0.9),0_0_24px_rgba(6,182,212,0.8)] transition-all duration-200 ease-out relative"
        style={{ width: `${progress}%` }}
      >
        {/* Shimmer pulse effect */}
        <div className="absolute right-0 top-0 bottom-0 w-24 bg-gradient-to-r from-transparent to-white/70 animate-pulse" />
      </div>
    </div>
  );
}
