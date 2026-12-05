import { NextResponse, type NextRequest } from "next/server";
import { Client } from "pg";
import {
  ambilPostgresUrl,
  bersihkanUrlPostgres,
  cekStatusInstalasi,
  validasiTokenInstalasi,
} from "@/lib/instalasi";
import {
  SQL_INSTALASI_LENGKAP,
  VERSI_SKEMA_TERBARU,
} from "@/lib/install-sql.generated";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const cek = await cekStatusInstalasi();
    if (cek.status === "terinstal") {
      return NextResponse.json(
        { error: "Aplikasi sudah terinstal. API instalasi terkunci permanen." },
        { status: 403 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      token?: string;
    };

    const hasilToken = validasiTokenInstalasi(body.token);
    if (!hasilToken.valid) {
      return NextResponse.json(
        { error: hasilToken.alasan || "Kode instalasi tidak valid." },
        { status: 403 }
      );
    }

    const rawPostgresUrl = ambilPostgresUrl();
    if (!rawPostgresUrl) {
      return NextResponse.json(
        {
          error:
            "Variabel POSTGRES_URL_NON_POOLING belum tersedia. Hubungkan integrasi Supabase di Vercel lalu tunggu redeploy selesai.",
        },
        { status: 400 }
      );
    }

    const { connectionString, isLocalhost } =
      bersihkanUrlPostgres(rawPostgresUrl);

    const client = new Client({
      connectionString,
      ssl: isLocalhost ? false : { rejectUnauthorized: false },
      connectionTimeoutMillis: 15000,
    });

    await client.connect();
    try {
      await client.query("BEGIN");
      await client.query(SQL_INSTALASI_LENGKAP);
      await client.query("COMMIT");
    } catch (sqlErr) {
      await client.query("ROLLBACK").catch(() => {});
      throw sqlErr;
    } finally {
      await client.end().catch(() => {});
    }

    return NextResponse.json({
      sukses: true,
      versi: VERSI_SKEMA_TERBARU,
      pesan:
        "Skema database, kebijakan RLS, dan bucket penyimpanan berhasil diinisialisasi.",
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Gagal menginisialisasi database: ${err.message}`
            : "Terjadi kesalahan saat menginisialisasi database.",
      },
      { status: 500 }
    );
  }
}
