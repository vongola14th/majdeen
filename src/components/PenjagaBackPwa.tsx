"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const KUNCI_STATE_GUARD = "__arkanaPwaRootGuard";
const KUNCI_SESSION_OAUTH = "arkana_oauth_guard";

function adalahModePwa(): boolean {
  if (typeof window === "undefined") return false;
  const standaloneMedia = window.matchMedia?.(
    "(display-mode: standalone)"
  )?.matches;
  const standaloneIos =
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return Boolean(standaloneMedia || standaloneIos);
}

/**
 * Penjaga tombol Back pada halaman root dasbor (`/ujian` atau `/admin`)
 * agar setelah login (termasuk via Google OAuth) di PWA, pengguna tidak
 * terpental mundur ke halaman pilih akun Google atau halaman `/login`.
 * Navigasi Back dari sub-halaman (mis. `/ujian/[id]/hasil` -> `/ujian`) tetap normal.
 */
export default function PenjagaBackPwa({
  ruteRoot,
}: {
  ruteRoot: "/ujian" | "/admin";
}) {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname !== ruteRoot) return;

    const aktifkanGuard =
      adalahModePwa() ||
      (typeof sessionStorage !== "undefined" &&
        sessionStorage.getItem(KUNCI_SESSION_OAUTH) === "1");

    if (!aktifkanGuard) return;

    const pasangSentinel = () => {
      const stateSaatIni =
        window.history.state && typeof window.history.state === "object"
          ? (window.history.state as Record<string, unknown>)
          : {};
      if (stateSaatIni[KUNCI_STATE_GUARD]) return;
      window.history.pushState(
        { ...stateSaatIni, [KUNCI_STATE_GUARD]: true },
        "",
        window.location.href
      );
    };

    pasangSentinel();

    const tanganiPopState = (event: PopStateEvent) => {
      const stateEvent =
        event.state && typeof event.state === "object"
          ? (event.state as Record<string, unknown>)
          : null;

      // Jika baru kembali dari sub-halaman ke entry sentinel ruteRoot, biarkan mendarat normal
      if (stateEvent?.[KUNCI_STATE_GUARD]) return;

      // Jika sedang di ruteRoot dan pengguna menekan Back melewati sentinel, tahan di dasbor
      if (window.location.pathname === ruteRoot) {
        pasangSentinel();
      }
    };

    window.addEventListener("popstate", tanganiPopState);
    return () => {
      window.removeEventListener("popstate", tanganiPopState);
    };
  }, [pathname, ruteRoot]);

  return null;
}
