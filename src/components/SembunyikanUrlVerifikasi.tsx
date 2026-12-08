"use client";

import { useEffect } from "react";

/**
 * Menyembunyikan token QR terenkripsi dari address bar browser segera setelah
 * verifikasi berhasil dimuat, sehingga URL di address bar tidak dapat di-copy-paste
 * ulang untuk melewati scan QR resmi.
 */
export default function SembunyikanUrlVerifikasi() {
  useEffect(() => {
    try {
      if (
        typeof window !== "undefined" &&
        window.location.pathname !== "/verify/terverifikasi"
      ) {
        window.history.replaceState(null, "", "/verify/terverifikasi");
      }
    } catch {
      // Abaikan jika browser membatasi history API
    }
  }, []);

  return null;
}
