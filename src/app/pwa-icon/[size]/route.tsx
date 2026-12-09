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
  const ukuran = rawSize === "192" ? 192 : 512;
  const maskable = request.nextUrl.searchParams.get("maskable") === "1";

  const pengaturan = await ambilPengaturanSitusSegar();
  const logoUrl = pengaturan.logo_url?.trim() || null;

  const radius = maskable ? 0 : Math.round(ukuran * 0.22);
  const iconSize = Math.round(ukuran * (maskable ? 0.48 : 0.56));
  const paddingLogo = maskable ? Math.round(ukuran * 0.14) : 0;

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
          padding: `${paddingLogo}px`,
          backgroundImage:
            "linear-gradient(135deg, #1d4ed8 0%, #3730a3 55%, #1e1b4b 100%)",
        }}
      >
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logoUrl}
            alt="Ikon Aplikasi"
            width={ukuran - paddingLogo * 2}
            height={ukuran - paddingLogo * 2}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              borderRadius: maskable ? `${Math.round(ukuran * 0.16)}px` : "0px",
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
