import { ImageResponse } from "next/og";
import { NextResponse, type NextRequest } from "next/server";
import { ambilPengaturanSitusSegar } from "@/lib/pengaturan";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function ekstrakDataUriGambar(
  uri: string
): { mime: string; buffer: Buffer } | null {
  const m = uri.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/i);
  if (!m) return null;
  try {
    const mime =
      m[1].toLowerCase() === "image/jpg" ? "image/jpeg" : m[1].toLowerCase();
    const buffer = Buffer.from(m[2], "base64");
    if (buffer.length === 0) return null;
    return { mime, buffer };
  } catch {
    return null;
  }
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ form: string }> }
) {
  const { form } = await params;
  const adalahDesktop = form === "desktop";
  const width = adalahDesktop ? 1280 : 540;
  const height = adalahDesktop ? 720 : 960;

  const pengaturan = await ambilPengaturanSitusSegar();
  const kustomUrl = (
    adalahDesktop
      ? pengaturan.pwa_screenshot_desktop_url
      : pengaturan.pwa_screenshot_mobile_url
  )?.trim();

  if (kustomUrl) {
    const dataGambar = ekstrakDataUriGambar(kustomUrl);
    if (dataGambar) {
      return new NextResponse(new Uint8Array(dataGambar.buffer), {
        headers: {
          "Content-Type": dataGambar.mime,
          "Cache-Control": "public, max-age=0, must-revalidate",
        },
      });
    }

    try {
      return await new ImageResponse(
        (
          <div
            style={{
              width: "100%",
              height: "100%",
              display: "flex",
              overflow: "hidden",
              backgroundColor: "#0f172a",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={kustomUrl}
              alt={`Pratinjau ${pengaturan.nama_situs || "ArkanaCBT"}`}
              width={width}
              height={height}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
              }}
            />
          </div>
        ),
        {
          width,
          height,
          headers: {
            "Cache-Control": "public, max-age=0, must-revalidate",
          },
        }
      );
    } catch {
      // Fallback aman ke mockup bawaan jika URL eksternal gagal
    }
  }

  const namaSitus = pengaturan.nama_situs || "ArkanaCBT";
  const deskripsi =
    pengaturan.teks_sambutan ||
    pengaturan.deskripsi_situs ||
    "Latihan & ujian pilihan ganda online dengan nilai instan, pembahasan, dan sertifikat.";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: adalahDesktop ? "56px 72px" : "48px 36px",
          backgroundImage:
            "linear-gradient(145deg, #0f172a 0%, #1e3a8a 55%, #312e81 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        {/* Header Brand */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                width: adalahDesktop ? "56px" : "48px",
                height: adalahDesktop ? "56px" : "48px",
                borderRadius: "16px",
                backgroundColor: "rgba(255,255,255,0.16)",
                border: "1px solid rgba(255,255,255,0.28)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: adalahDesktop ? "26px" : "22px",
                fontWeight: 800,
              }}
            >
              {namaSitus.slice(0, 1).toUpperCase()}
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span
                style={{
                  fontSize: adalahDesktop ? "28px" : "22px",
                  fontWeight: 800,
                  letterSpacing: "-0.02em",
                }}
              >
                {namaSitus}
              </span>
              <span
                style={{
                  fontSize: adalahDesktop ? "16px" : "14px",
                  color: "#bfdbfe",
                }}
              >
                Portal Ujian &amp; Evaluasi Online
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              padding: "8px 16px",
              borderRadius: "999px",
              backgroundColor: "rgba(16,185,129,0.2)",
              border: "1px solid rgba(52,211,153,0.45)",
              color: "#a7f3d0",
              fontSize: adalahDesktop ? "15px" : "13px",
              fontWeight: 700,
            }}
          >
            Aplikasi PWA
          </div>
        </div>

        {/* Konten Tengah: Mockup Kartu Portal */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: adalahDesktop ? "24px" : "20px",
            marginTop: "24px",
            marginBottom: "24px",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              maxWidth: adalahDesktop ? "820px" : "100%",
            }}
          >
            <span
              style={{
                fontSize: adalahDesktop ? "44px" : "34px",
                fontWeight: 800,
                lineHeight: 1.15,
                letterSpacing: "-0.02em",
              }}
            >
              Kerjakan Ujian Lebih Cepat &amp; Nyaman
            </span>
            <span
              style={{
                fontSize: adalahDesktop ? "20px" : "16px",
                color: "#dbeafe",
                lineHeight: 1.5,
              }}
            >
              {deskripsi}
            </span>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: adalahDesktop ? "row" : "column",
              gap: "16px",
              marginTop: "8px",
            }}
          >
            {[
              {
                judul: "Ujian & Timer Otomatis",
                ket: "Akses instan dari layar utama tanpa ribet ketik alamat.",
              },
              {
                judul: "Notifikasi Real-Time",
                ket: "Pengingat jadwal ujian & info saat pembahasan terbuka.",
              },
              {
                judul: "Nilai & Sertifikat PDF",
                ket: "Lihat skor, pembahasan lengkap, dan unduh sertifikat.",
              },
            ].map((kartu) => (
              <div
                key={kartu.judul}
                style={{
                  ...(adalahDesktop ? { flex: 1 } : {}),
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                  padding: adalahDesktop ? "24px" : "20px",
                  borderRadius: "20px",
                  backgroundColor: "rgba(255,255,255,0.1)",
                  border: "1px solid rgba(255,255,255,0.18)",
                }}
              >
                <span
                  style={{
                    fontSize: adalahDesktop ? "20px" : "18px",
                    fontWeight: 800,
                    color: "#ffffff",
                  }}
                >
                  {kartu.judul}
                </span>
                <span
                  style={{
                    fontSize: adalahDesktop ? "15px" : "14px",
                    color: "#e2e8f0",
                    lineHeight: 1.45,
                  }}
                >
                  {kartu.ket}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(255,255,255,0.15)",
            paddingTop: "18px",
            fontSize: adalahDesktop ? "16px" : "14px",
            color: "#93c5fd",
          }}
        >
          <span>Ringan • Aman • Layar Penuh</span>
          <span style={{ fontWeight: 700, color: "#ffffff" }}>{namaSitus}</span>
        </div>
      </div>
    ),
    {
      width,
      height,
      headers: {
        "Cache-Control": "public, max-age=0, must-revalidate",
      },
    }
  );
}
