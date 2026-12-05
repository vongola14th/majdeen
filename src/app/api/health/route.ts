import { NextResponse } from "next/server";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * Rute ringan untuk pemantauan kesehatan aplikasi dan ping anti-tidur Supabase Free.
 * Hanya membaca 1 baris dari tabel pengaturan_situs.
 */
export async function GET() {
  try {
    const adminDb = buatKlienSupabaseAdmin();
    const { data, error } = await adminDb
      .from("pengaturan_situs")
      .select("id, nama_situs")
      .eq("id", 1)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        {
          status: "gangguan",
          pesan: "Basis data tidak merespons dengan baik.",
          waktu: new Date().toISOString(),
        },
        { status: 503 }
      );
    }

    return NextResponse.json({
      status: "sehat",
      situs: data?.nama_situs ?? "ArkanaCBT",
      waktu: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      {
        status: "gangguan",
        pesan: "Konfigurasi Supabase belum lengkap.",
        waktu: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
