import { ImageResponse } from "next/og";
import { NextResponse, type NextRequest } from "next/server";
import { ambilPengaturanSitusSegar } from "@/lib/pengaturan";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function renderIkonDefault(ukuran: number, radius: number, iconSize: number) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: `${radius}px`,
          overflow: "hidden",
          backgroundImage:
            "linear-gradient(135deg, #1d4ed8 0%, #3730a3 55%, #1e1b4b 100%)",
        }}
      >
        <svg
          width={iconSize}
          height={iconSize}
          viewBox="0 0 24 24"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z" />
          <path d="M22 10v6" />
          <path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5" />
        </svg>
      </div>
    ),
    {
      width: ukuran,
      height: ukuran,
      headers: {
        "Cache-Control": "public, max-age=0, must-revalidate",
      },
    }
  );
}

function ekstrakDataUriGambar(
  uri: string
): { mime: string; buffer: Buffer } | null {
  const m = uri.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/i);
  if (!m) return null;
  try {
    const mime = m[1].toLowerCase() === "image/jpg" ? "image/jpeg" : m[1].toLowerCase();
    const buffer = Buffer.from(m[2], "base64");
    if (buffer.length === 0) return null;
    return { mime, buffer };
  } catch {
    return null;
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ size: string }> }
) {
  const { size: rawSize } = await params;
  const ukuran = rawSize === "96" ? 96 : rawSize === "192" ? 192 : 512;
  const maskable = request.nextUrl.searchParams.get("maskable") === "1";
  const adalahBadge = request.nextUrl.searchParams.get("badge") === "1";

  const pengaturan = await ambilPengaturanSitusSegar();

  // 1. Mode Badge notifikasi Android (wajib transparan dengan siluet putih)
  if (adalahBadge) {
    const badgeUrl = pengaturan.badge_url?.trim() || null;

    if (badgeUrl) {
      const dataBadge = ekstrakDataUriGambar(badgeUrl);
      if (dataBadge) {
        return new NextResponse(new Uint8Array(dataBadge.buffer), {
          headers: {
            "Content-Type": dataBadge.mime,
            "Cache-Control": "public, max-age=0, must-revalidate",
          },
        });
      }
    }

    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {badgeUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={badgeUrl}
              alt="Badge Notifikasi"
              width={ukuran}
              height={ukuran}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "contain",
              }}
            />
          ) : (
            <svg
              width={Math.round(ukuran * 0.72)}
              height={Math.round(ukuran * 0.72)}
              viewBox="0 0 24 24"
              fill="#ffffff"
            >
              <path d="M12 2a7 7 0 0 0-7 7v4.29l-1.71 1.7A1 1 0 0 0 4 16.7h16a1 1 0 0 0 .71-1.71L19 13.29V9a7 7 0 0 0-7-7Zm0 20a3 3 0 0 1-2.83-2h5.66A3 3 0 0 1 12 22Z" />
            </svg>
          )}
        </div>
      ),
      {
        width: ukuran,
        height: ukuran,
        headers: {
          "Cache-Control": "public, max-age=0, must-revalidate",
        },
      }
    );
  }

  // 2. Mode Ikon Utama Aplikasi / PWA
  const logoUrl = pengaturan.logo_url?.trim() || null;
  const radius = maskable ? 0 : Math.round(ukuran * 0.22);
  const iconSize = Math.round(ukuran * (maskable ? 0.48 : 0.56));

  if (logoUrl) {
    // Fast-path: Data URI PNG/JPEG/WebP langsung dikirim sebagai binary image (bebas crash Satori)
    const dataLogo = ekstrakDataUriGambar(logoUrl);
    if (dataLogo) {
      return new NextResponse(new Uint8Array(dataLogo.buffer), {
        headers: {
          "Content-Type": dataLogo.mime,
          "Cache-Control": "public, max-age=0, must-revalidate",
        },
      });
    }

    // Jika URL eksternal https://..., render via Satori dengan try/catch aman
    try {
      return await new ImageResponse(
        (
          <div
            style={{
              width: "100%",
              height: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={logoUrl}
              alt="Ikon Aplikasi"
              width={ukuran}
              height={ukuran}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
              }}
            />
          </div>
        ),
        {
          width: ukuran,
          height: ukuran,
          headers: {
            "Cache-Control": "public, max-age=0, must-revalidate",
          },
        }
      );
    } catch {
      // Fallback aman ke ikon default jika URL eksternal gagal/tidak didukung Satori
    }
  }

  return renderIkonDefault(ukuran, radius, iconSize);
}
