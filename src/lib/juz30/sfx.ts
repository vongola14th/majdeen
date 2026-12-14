/**
 * Efek suara ringan berbasis Web Audio API (0 KB file eksternal, tanpa musik latar).
 * Sesuai PRD v3.0: default OFF agar menghormati adab ruang kelas/masjid, opt-in 1 klik.
 */

let audioCtx: AudioContext | null = null;

function ambilAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!audioCtx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) return null;
      audioCtx = new Ctor();
    }
    if (audioCtx.state === "suspended") {
      void audioCtx.resume();
    }
    return audioCtx;
  } catch {
    return null;
  }
}

export function putarSfxBenar(aktif: boolean, combo = 1) {
  if (!aktif) return;
  const ctx = ambilAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    // Nada chime lembut naik setengah tangga nada seiring combo (dibatasi agar tetap lembut)
    const langkah = Math.min(12, Math.max(0, combo - 1));
    const freq = 523.25 * Math.pow(2, langkah / 16);
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  } catch {
    // Abaikan jika browser memblokir audio
  }
}

export function putarSfxSalah(aktif: boolean) {
  if (!aktif) return;
  const ctx = ambilAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(135, now + 0.14);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.07, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  } catch {
    // Abaikan
  }
}

export function putarSfxMenang(aktif: boolean, bintang = 3) {
  if (!aktif) return;
  const ctx = ambilAudioContext();
  if (!ctx) return;
  try {
    const nadaList =
      bintang === 3 ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 659.25, 783.99];
    const base = ctx.currentTime;
    nadaList.forEach((freq, idx) => {
      const start = base + idx * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.08, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  } catch {
    // Abaikan
  }
}

export function getarRingan(pola: number | number[]) {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") {
    return;
  }
  try {
    if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    navigator.vibrate(pola);
  } catch {
    // Abaikan
  }
}
