import { NextResponse, type NextRequest } from "next/server";
import { revalidateTag } from "next/cache";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import { TAG_CACHE_PENGATURAN } from "@/lib/pengaturan";
import { generateDanSimpanVapidJikaBelumAda } from "@/lib/push";
import { cekStatusInstalasi, validasiTokenInstalasi } from "@/lib/instalasi";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  let adminDb: ReturnType<typeof buatKlienSupabaseAdmin> | null = null;
  let klaimBerhasil = false;
  let userIdDibuat: string | null = null;

  try {
    const cek = await cekStatusInstalasi();
    if (cek.status === "terinstal") {
      return NextResponse.json(
        { error: "Aplikasi sudah terinstal. API instalasi terkunci permanen." },
        { status: 403 }
      );
    }

    if (!cek.tabelSiap) {
      return NextResponse.json(
        {
          error:
            "Database belum diinisialisasi. Jalankan Langkah 1 (Inisialisasi Database) terlebih dahulu.",
        },
        { status: 400 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      token?: string;
      nama_situs?: string;
      teks_sambutan?: string;
      nama_admin?: string;
      email_admin?: string;
      kata_sandi?: string;
    };

    const hasilToken = validasiTokenInstalasi(body.token);
    if (!hasilToken.valid) {
      return NextResponse.json(
        { error: hasilToken.alasan || "Kode instalasi tidak valid." },
        { status: 403 }
      );
    }

    const namaSitus = (body.nama_situs || "").trim();
    const teksSambutan =
      (body.teks_sambutan || "").trim() ||
      `Selamat datang di sistem ulangan online ${namaSitus || "ArkanaCBT"}.`;
    const namaAdmin = (body.nama_admin || "").trim();
    const emailAdmin = (body.email_admin || "").trim().toLowerCase();
    const kataSandi = body.kata_sandi || "";

    if (namaSitus.length < 2) {
      return NextResponse.json(
        { error: "Nama situs / lembaga wajib diisi (minimal 2 karakter)." },
        { status: 400 }
      );
    }
    if (namaAdmin.length < 2) {
      return NextResponse.json(
        { error: "Nama lengkap admin wajib diisi (minimal 2 karakter)." },
        { status: 400 }
      );
    }
    if (!emailAdmin || !emailAdmin.includes("@")) {
      return NextResponse.json(
        { error: "Alamat email admin tidak valid." },
        { status: 400 }
      );
    }
    if (kataSandi.length < 8) {
      return NextResponse.json(
        { error: "Kata sandi admin minimal 8 karakter." },
        { status: 400 }
      );
    }

    adminDb = buatKlienSupabaseAdmin();

    // 1. Klaim atomik instalasi (mencegah 2 request paralel membuat admin ganda)
    const batasKedaluwarsa = new Date(
      Date.now() - 10 * 60 * 1000
    ).toISOString();
    const { data: hasilKlaim, error: errKlaim } = await adminDb
      .from("pengaturan_situs")
      .update({
        status_instalasi: "berjalan",
        instalasi_berjalan_sejak: new Date().toISOString(),
      })
      .eq("id", 1)
      .eq("sudah_terinstal", false)
      .or(
        `status_instalasi.eq.belum,instalasi_berjalan_sejak.lt.${batasKedaluwarsa}`
      )
      .select("id");

    if (errKlaim) {
      throw new Error(`Gagal mengklaim kunci instalasi: ${errKlaim.message}`);
    }

    if (!hasilKlaim || hasilKlaim.length === 0) {
      return NextResponse.json(
        {
          error:
            "Instalasi sedang berlangsung oleh permintaan lain atau sudah selesai.",
        },
        { status: 409 }
      );
    }
    klaimBerhasil = true;

    // 2. Buat akun admin pertama di Supabase Auth
    const { data: userBaru, error: errAuth } =
      await adminDb.auth.admin.createUser({
        email: emailAdmin,
        password: kataSandi,
        email_confirm: true,
        user_metadata: {
          full_name: namaAdmin,
        },
      });

    if (errAuth || !userBaru?.user) {
      throw new Error(
        `Gagal membuat akun admin: ${errAuth?.message || "tidak diketahui"}`
      );
    }
    userIdDibuat = userBaru.user.id;

    // 3. Simpan profil admin & catatan log perubahan peran
    const { error: errProfil } = await adminDb.from("profil").insert({
      id: userIdDibuat,
      email: emailAdmin,
      nama_lengkap: namaAdmin,
      nomor_whatsapp: null,
      peran: "admin",
      profil_lengkap: true,
    });

    if (errProfil) {
      throw new Error(`Gagal menyimpan profil admin: ${errProfil.message}`);
    }

    await adminDb.from("log_perubahan_peran").insert({
      pengubah_id: null,
      target_id: userIdDibuat,
      target_email: emailAdmin,
      peran_lama: null,
      peran_baru: "admin",
      keterangan: "Admin pertama dibuat lewat wizard instalasi",
    });

    // 4. Generate VAPID keys sekali saja jika belum ada di env maupun DB
    let vapidPublicKey = "";
    try {
      const hasilVapid = await generateDanSimpanVapidJikaBelumAda();
      vapidPublicKey = hasilVapid.publicKey;
    } catch {
      // Push notifikasi bersifat opsional; jangan gagalkan instalasi inti jika VAPID gagal
    }

    // 5. Simpan pengaturan situs & kunci permanen instalasi
    const { error: errSelesai } = await adminDb
      .from("pengaturan_situs")
      .update({
        nama_situs: namaSitus,
        teks_sambutan: teksSambutan,
        ...(vapidPublicKey ? { vapid_public_key: vapidPublicKey } : {}),
        sudah_terinstal: true,
        status_instalasi: "selesai",
        instalasi_berjalan_sejak: null,
      })
      .eq("id", 1);

    if (errSelesai) {
      throw new Error(
        `Gagal menyimpan pengaturan situs: ${errSelesai.message}`
      );
    }

    revalidateTag(TAG_CACHE_PENGATURAN);

    return NextResponse.json({
      sukses: true,
      pesan: "Instalasi ArkanaCBT selesai! Silakan masuk menggunakan akun Admin Anda.",
      vapidAktif: Boolean(vapidPublicKey),
    });
  } catch (err: unknown) {
    // Rollback kompensasi jika gagal setelah createUser / klaim
    if (adminDb && userIdDibuat) {
      await adminDb.auth.admin.deleteUser(userIdDibuat).catch(() => {});
    }
    if (adminDb && klaimBerhasil) {
      await adminDb
        .from("pengaturan_situs")
        .update({
          status_instalasi: "belum",
          instalasi_berjalan_sejak: null,
        })
        .eq("id", 1)
        .eq("sudah_terinstal", false);
    }

    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat menyelesaikan instalasi.",
      },
      { status: 500 }
    );
  }
}
