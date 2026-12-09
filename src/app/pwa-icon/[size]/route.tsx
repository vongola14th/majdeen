import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";
import { ambilPengaturanSitusSegar } from "@/lib/pengaturan";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ size: string }> }
) {
  const { size: rawSize } = await params;
  const ukuran = rawSize === "96" ? 96 : rawSize === "192" ? 192 : 512;
  const maskable = request.nextUrl.searchParams.get("maskable") === "1";
  const adalahBadge = request.nextUrl.searchParams.get("badge") === "1";

  // Badge notifikasi Android wajib transparan dengan siluet putih agar tidak jadi kotak hitam
  if (adalahBadge) {
    const pengaturanBadge = await ambilPengaturanSitusSegar();
    const badgeUrl = pengaturanBadge.badge_url?.trim() || null;

    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "transparent",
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

  const pengaturan = await ambilPengaturanSitusSegar();
  const logoUrl = pengaturan.logo_url?.trim() || null;

  const radius = logoUrl || maskable ? 0 : Math.round(ukuran * 0.22);
  const iconSize = Math.round(ukuran * (maskable ? 0.48 : 0.56));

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
          backgroundImage: logoUrl
            ? undefined
            : "linear-gradient(135deg, #1d4ed8 0%, #3730a3 55%, #1e1b4b 100%)",
          backgroundColor: logoUrl ? "transparent" : undefined,
        }}
      >
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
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
        ) : (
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
