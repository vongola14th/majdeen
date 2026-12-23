import { NextResponse, type NextRequest } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import {
  ambilAtauBuatTokenCron,
  jalankanCronNotifikasiOtomatis,
} from "@/lib/notif-otomatis";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function tanganiCron(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization") || "";
    const vercelCronHeader = request.headers.get("x-vercel-cron");
    const cronSecret = (process.env.CRON_SECRET || "").trim();
    const { searchParams } = new URL(request.url);
    const queryToken = (searchParams.get("token") || "").trim();

    const sahDariCronSecret =
      Boolean(cronSecret) && authHeader === `Bearer ${cronSecret}`;
    const sahDariVercel = vercelCronHeader === "1";

    let sahDariQueryToken = false;
    if (!sahDariCronSecret && !sahDariVercel && queryToken) {
      const tokenSistem = await ambilAtauBuatTokenCron().catch(() => "");
      sahDariQueryToken = Boolean(tokenSistem && queryToken === tokenSistem);
    }

    let sahDariAdmin = false;
    if (!sahDariCronSecret && !sahDariVercel && !sahDariQueryToken) {
      const sesi = await dapatkanPenggunaSaatIni();
      sahDariAdmin = Boolean(sesi && sesi.profil.peran === "admin");
    }

    if (
      !sahDariCronSecret &&
      !sahDariVercel &&
      !sahDariQueryToken &&
      !sahDariAdmin
    ) {
      return NextResponse.json({ error: "Tidak diizinkan." }, { status: 401 });
    }

    const paksa = searchParams.get("paksa") === "1" && sahDariAdmin;

    const hasil = await jalankanCronNotifikasiOtomatis({ paksa });

    return NextResponse.json({
      sukses: true,
      ...hasil,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal menjalankan cron notifikasi.",
      },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  return tanganiCron(request);
}

export async function POST(request: NextRequest) {
  return tanganiCron(request);
}
