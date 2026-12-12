import { NextResponse } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import { rapikanNamaPeserta } from "@/lib/nama";

export async function POST(request: Request) {
  const pengguna = await dapatkanPenggunaSaatIni();
  if (!pengguna) {
    return NextResponse.json(
      { error: "Anda harus masuk terlebih dahulu." },
      { status: 401 }
    );
  }

  let body: { nama_lengkap?: string; nomor_whatsapp?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 }
    );
  }

  const nama = rapikanNamaPeserta(body.nama_lengkap ?? "");
  const waRaw = (body.nomor_whatsapp ?? "").trim();

  if (nama.length < 2 || nama.length > 120) {
    return NextResponse.json(
      { error: "Nama lengkap wajib diisi (2–120 karakter)." },
      { status: 400 }
    );
  }

  // Normalisasi angka WhatsApp (opsional): jika diisi, validasi format 8-16 digit
  const waBersih = waRaw.replace(/[\s\-().]/g, "");
  if (waBersih && !/^\+?\d{8,16}$/.test(waBersih)) {
    return NextResponse.json(
      {
        error:
          "Format nomor WhatsApp tidak valid (gunakan 8–16 digit angka, contoh: 081234567890).",
      },
      { status: 400 }
    );
  }

  const adminDb = buatKlienSupabaseAdmin();
  const { error } = await adminDb
    .from("profil")
    .update({
      nama_lengkap: nama,
      nomor_whatsapp: waBersih || null,
      profil_lengkap: true,
    })
    .eq("id", pengguna.profil.id);

  if (error) {
    return NextResponse.json(
      { error: "Gagal menyimpan profil. Silakan coba lagi." },
      { status: 500 }
    );
  }

  return NextResponse.json({ sukses: true });
}
