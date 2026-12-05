"use client";

import { useEffect, useState } from "react";
import { Bell, BellRing, Loader2 } from "lucide-react";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export default function TombolPushNotifikasi({
  ringkas = false,
}: {
  ringkas?: boolean;
}) {
  const [didukung, setDidukung] = useState(false);
  const [aktif, setAktif] = useState(false);
  const [memuat, setMemuat] = useState(false);

  const [vapidPublicKey, setVapidPublicKey] = useState(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || ""
  );

  useEffect(() => {
    if (vapidPublicKey) return;
    let aktifMount = true;
    fetch("/api/push/config")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { vapidPublicKey?: string } | null) => {
        if (aktifMount && data?.vapidPublicKey) {
          setVapidPublicKey(data.vapidPublicKey);
        }
      })
      .catch(() => {});
    return () => {
      aktifMount = false;
    };
  }, [vapidPublicKey]);

  useEffect(() => {
    if (
      !vapidPublicKey ||
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window) ||
      !("Notification" in window)
    ) {
      return;
    }

    setDidukung(true);

    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => {
        if (sub && Notification.permission === "granted") {
          setAktif(true);
        }
      })
      .catch(() => {});
  }, [vapidPublicKey]);

  if (!didukung) return null;

  async function tanganiToggle() {
    if (memuat) return;
    setMemuat(true);

    try {
      const registration = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;

      if (aktif) {
        const sub = await registration.pushManager.getSubscription();
        if (sub) {
          await fetch("/api/push/subscribe", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ endpoint: sub.endpoint }),
          });
          await sub.unsubscribe();
        }
        setAktif(false);
        return;
      }

      const izin = await Notification.requestPermission();
      if (izin !== "granted") {
        alert(
          "Izin notifikasi ditolak oleh browser. Aktifkan izin notifikasi di pengaturan situs browser Anda."
        );
        return;
      }

      const keyArray = urlBase64ToUint8Array(vapidPublicKey);
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: keyArray.buffer as ArrayBuffer,
      });

      const subJson = subscription.toJSON();
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: subJson.endpoint,
          keys: subJson.keys,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Gagal mengaktifkan notifikasi.");
      }

      setAktif(true);
    } catch (err: unknown) {
      alert(
        err instanceof Error
          ? err.message
          : "Gagal mengatur notifikasi di perangkat ini."
      );
    } finally {
      setMemuat(false);
    }
  }

  if (ringkas) {
    return (
      <button
        type="button"
        onClick={tanganiToggle}
        disabled={memuat}
        title={
          aktif
            ? "Notifikasi ujian aktif (klik untuk nonaktifkan)"
            : "Aktifkan notifikasi ujian baru"
        }
        aria-label="Notifikasi Ujian"
        className={`flex h-8 w-8 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
          aktif
            ? "border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400"
            : "border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400"
        }`}
      >
        {memuat ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : aktif ? (
          <BellRing className="h-4 w-4" />
        ) : (
          <Bell className="h-4 w-4" />
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={tanganiToggle}
      disabled={memuat}
      className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-2xl border text-xs font-bold transition-all cursor-pointer ${
        aktif
          ? "border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300"
          : "border-slate-200/80 dark:border-slate-700/70 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 hover:border-blue-400 hover:bg-blue-50/50 dark:hover:bg-slate-800"
      }`}
    >
      <span className="inline-flex items-center gap-2">
        {memuat ? (
          <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
        ) : aktif ? (
          <BellRing className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
        ) : (
          <Bell className="h-4 w-4 text-blue-600 dark:text-blue-400" />
        )}
        <span>Notifikasi Ujian</span>
      </span>
      <span
        className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
          aktif
            ? "bg-emerald-600 text-white"
            : "bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300"
        }`}
      >
        {aktif ? "Aktif" : "Aktifkan"}
      </span>
    </button>
  );
}
