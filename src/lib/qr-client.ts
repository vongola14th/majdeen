"use client";

import QRCode from "qrcode";

function gambarKotakMembulat(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Membuat QR Code resolusi tinggi dengan errorCorrectionLevel "H" (30%)
 * dan menempelkan ikon situs (/pwa-icon/192) tepat di tengah tanpa mengganggu scanning.
 */
export async function buatQrDenganLogo(
  url: string
): Promise<{ dataUrl: string; blob: Blob | null }> {
  const ukuran = 512;
  const canvas = document.createElement("canvas");
  canvas.width = ukuran;
  canvas.height = ukuran;

  await QRCode.toCanvas(canvas, url, {
    width: ukuran,
    margin: 2,
    errorCorrectionLevel: "H",
    color: {
      dark: "#0f172a",
      light: "#ffffff",
    },
  });

  const ctx = canvas.getContext("2d");
  if (ctx) {
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.crossOrigin = "anonymous";
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = `/pwa-icon/192?v=${Date.now()}`;
      });

      const ukuranBingkai = Math.round(ukuran * 0.24);
      const ukuranLogo = Math.round(ukuran * 0.195);
      const bx = Math.round((ukuran - ukuranBingkai) / 2);
      const by = Math.round((ukuran - ukuranBingkai) / 2);
      const lx = Math.round((ukuran - ukuranLogo) / 2);
      const ly = Math.round((ukuran - ukuranLogo) / 2);

      ctx.save();
      gambarKotakMembulat(ctx, bx, by, ukuranBingkai, ukuranBingkai, 22);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#e2e8f0";
      ctx.stroke();
      ctx.restore();

      ctx.save();
      gambarKotakMembulat(ctx, lx, ly, ukuranLogo, ukuranLogo, 16);
      ctx.clip();
      ctx.drawImage(img, lx, ly, ukuranLogo, ukuranLogo);
      ctx.restore();
    } catch {
      // Tetap gunakan QR murni jika ikon gagal dimuat
    }
  }

  const dataUrl = canvas.toDataURL("image/png");
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/png")
  );
  return { dataUrl, blob };
}
