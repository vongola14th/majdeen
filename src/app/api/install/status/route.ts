import { NextResponse } from "next/server";
import { cekKetersediaanEnv, cekStatusInstalasi } from "@/lib/instalasi";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const [hasil, env] = await Promise.all([
    cekStatusInstalasi(),
    Promise.resolve(cekKetersediaanEnv()),
  ]);

  if (hasil.status === "terinstal") {
    return NextResponse.json(
      {
        error: "Aplikasi sudah terinstal. Halaman instalasi terkunci permanen.",
        status: "terinstal",
      },
      { status: 403 }
    );
  }

  return NextResponse.json({
    status: hasil.status,
    tabelSiap: hasil.tabelSiap,
    sudahAdaAdmin: hasil.sudahAdaAdmin,
    pesanError: hasil.pesanError ?? null,
    env,
    butuhToken:
      process.env.NODE_ENV === "production" || env.installTokenConfigured,
  });
}
