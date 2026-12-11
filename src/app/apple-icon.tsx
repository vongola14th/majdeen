import { ImageResponse } from "next/og";
import { ambilPengaturanSitusSegar } from "@/lib/pengaturan";
import {
  ambilDataUriLogoArkana,
  siapkanGambarUntukSatori,
} from "@/lib/ikon-arkana";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const size = {
  width: 180,
  height: 180,
};
export const contentType = "image/png";

export default async function AppleIcon() {
  const pengaturan = await ambilPengaturanSitusSegar();
  const logoUrl = await siapkanGambarUntukSatori(pengaturan.logo_url);
  const logoDefault = logoUrl ? null : await ambilDataUriLogoArkana();

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
          backgroundImage:
            "linear-gradient(135deg, #1d4ed8 0%, #3730a3 55%, #1e1b4b 100%)",
        }}
      >
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logoUrl}
            alt="Ikon Aplikasi"
            width={180}
            height={180}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
            }}
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logoDefault!}
            alt="Arkana"
            width={126}
            height={126}
            style={{
              width: "126px",
              height: "126px",
              objectFit: "contain",
            }}
          />
        )}
      </div>
    ),
    {
      ...size,
      headers: {
        "Cache-Control": "public, max-age=0, must-revalidate",
      },
    }
  );
}
