"use client";

/**
 * Utilitas klien untuk membaca durasi video YouTube (via IFrame API)
 * dan durasi berkas audio lokal (MP3/M4A) tanpa API key eksternal.
 */

export function ekstrakYoutubeIdClient(input: string): string | null {
  const s = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  try {
    const url = new URL(s);
    const host = url.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "youtu.be") {
      const id = url.pathname.split("/").filter(Boolean)[0];
      return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "youtube-nocookie.com"
    ) {
      const v = url.searchParams.get("v");
      if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;
      const parts = url.pathname.split("/").filter(Boolean);
      if (
        parts.length >= 2 &&
        ["embed", "shorts", "live", "v"].includes(parts[0]) &&
        /^[A-Za-z0-9_-]{11}$/.test(parts[1])
      ) {
        return parts[1];
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function formatDurasiLengkap(detik: number | null | undefined): string {
  if (!detik || detik <= 0) return "-";
  const d = Math.floor(detik);
  const jam = Math.floor(d / 3600);
  const mnt = Math.floor((d % 3600) / 60);
  const sisa = d % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return jam > 0 ? `${jam}:${pad(mnt)}:${pad(sisa)}` : `${pad(mnt)}:${pad(sisa)}`;
}

function muatYoutubeIframeApi(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Hanya tersedia di browser."));
  }
  if (window.YT?.Player) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      reject(new Error("Gagal memuat pemutar YouTube (waktu habis)."));
    }, 10000);

    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timeout);
      prev?.();
      resolve();
    };

    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      tag.async = true;
      tag.onerror = () => {
        window.clearTimeout(timeout);
        reject(new Error("Gagal memuat skrip YouTube IFrame API."));
      };
      document.body.appendChild(tag);
    }
  });
}

function pesanErrorYoutube(kode: number): string {
  switch (kode) {
    case 2:
      return "ID video YouTube tidak valid.";
    case 5:
      return "Pemutar HTML5 gagal memuat video.";
    case 100:
      return "Video tidak ditemukan atau bersifat privat.";
    case 101:
    case 150:
      return "Pemilik video menonaktifkan pemutaran tersemat (embed).";
    default:
      return "Video YouTube tidak dapat diputar.";
  }
}

export async function ambilDurasiYoutube(videoId: string): Promise<number> {
  await muatYoutubeIframeApi();

  return new Promise<number>((resolve, reject) => {
    if (!window.YT?.Player) {
      reject(new Error("YouTube IFrame API belum siap."));
      return;
    }

    const wadah = document.createElement("div");
    wadah.style.position = "fixed";
    wadah.style.left = "-9999px";
    wadah.style.top = "-9999px";
    wadah.style.width = "160px";
    wadah.style.height = "90px";
    wadah.style.opacity = "0";
    wadah.style.pointerEvents = "none";
    document.body.appendChild(wadah);

    const targetEl = document.createElement("div");
    wadah.appendChild(targetEl);

    let selesai = false;
    let player: {
      getDuration: () => number;
      mute?: () => void;
      playVideo: () => void;
      destroy: () => void;
    } | null = null;
    let pollTimer: number | null = null;

    const bersihkan = () => {
      if (pollTimer !== null) window.clearInterval(pollTimer);
      window.clearTimeout(batasWaktu);
      if (player) {
        try {
          player.destroy();
        } catch {}
        player = null;
      }
      wadah.remove();
    };

    const batasWaktu = window.setTimeout(() => {
      if (selesai) return;
      selesai = true;
      bersihkan();
      reject(new Error("Waktu tunggu habis saat membaca durasi video."));
    }, 10000);

    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      player = new (window.YT.Player as any)(targetEl, {
        videoId,
        host: "https://www.youtube-nocookie.com",
        playerVars: {
          autoplay: 0,
          mute: 1,
          playsinline: 1,
          origin: window.location.origin,
        },
        events: {
          onReady: (e: { target: typeof player }) => {
            if (selesai || !e.target) return;
            const dur = Math.round(e.target.getDuration() || 0);
            if (dur > 0) {
              selesai = true;
              bersihkan();
              resolve(dur);
              return;
            }
            // Bila masih 0, mulai putar dalam keadaan bisu dan baca ulang
            try {
              e.target.mute?.();
              e.target.playVideo();
            } catch {}
            let percobaan = 0;
            pollTimer = window.setInterval(() => {
              if (selesai || !e.target) return;
              percobaan += 1;
              const d2 = Math.round(e.target.getDuration() || 0);
              if (d2 > 0) {
                selesai = true;
                bersihkan();
                resolve(d2);
              } else if (percobaan >= 10) {
                selesai = true;
                bersihkan();
                reject(
                  new Error(
                    "Durasi video tidak terbaca (kemungkinan siaran langsung)."
                  )
                );
              }
            }, 300);
          },
          onError: (e: { data: number }) => {
            if (selesai) return;
            selesai = true;
            bersihkan();
            reject(new Error(pesanErrorYoutube(e.data)));
          },
        },
      });
    } catch {
      if (!selesai) {
        selesai = true;
        bersihkan();
        reject(new Error("Gagal menginisialisasi pemutar YouTube."));
      }
    }
  });
}

export function ambilDurasiAudio(file: File): Promise<number> {
  return new Promise<number>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    let selesai = false;

    const bersihkan = () => {
      window.clearTimeout(batasWaktu);
      audio.src = "";
      URL.revokeObjectURL(url);
    };

    const batasWaktu = window.setTimeout(() => {
      if (selesai) return;
      selesai = true;
      bersihkan();
      reject(new Error("Waktu tunggu habis saat membaca durasi audio."));
    }, 10000);

    audio.preload = "metadata";
    audio.onloadedmetadata = () => {
      if (selesai) return;
      selesai = true;
      const dur = Math.round(audio.duration || 0);
      bersihkan();
      if (dur > 0 && Number.isFinite(dur)) {
        resolve(dur);
      } else {
        reject(new Error("Durasi berkas audio tidak valid."));
      }
    };
    audio.onerror = () => {
      if (selesai) return;
      selesai = true;
      bersihkan();
      reject(new Error("Berkas audio tidak dapat dibaca oleh browser."));
    };
    audio.src = url;
  });
}
