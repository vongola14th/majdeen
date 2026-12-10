"use client";

import { useEffect } from "react";

export default function DaftarkanServiceWorker() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    let registrasiAktif: ServiceWorkerRegistration | null = null;

    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => {
        registrasiAktif = reg;
        return reg.update().catch(() => {});
      })
      .catch(() => {});

    const cekPembaruan = () => {
      if (document.visibilityState === "visible" && registrasiAktif) {
        registrasiAktif.update().catch(() => {});
      }
    };

    window.addEventListener("focus", cekPembaruan);
    document.addEventListener("visibilitychange", cekPembaruan);

    return () => {
      window.removeEventListener("focus", cekPembaruan);
      document.removeEventListener("visibilitychange", cekPembaruan);
    };
  }, []);

  return null;
}
