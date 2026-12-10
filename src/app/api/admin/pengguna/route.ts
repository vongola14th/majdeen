import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { ambilPengaturanSitusSegar, TAG_CACHE_PENGATURAN } from "@/lib/pengaturan";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import type { PeranPengguna } from "@/types/database";

export const dynamic = "force-dynamic";

/**
 * GET: Mengambil daftar pengguna, penugasan tertunda, dan log audit peran.
 * Hanya dapat diakses oleh peran 'admin'.
 */
export async function GET(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || sesi.profil.peran !== "admin") {
      return NextResponse.json(
        { error: "Akses ditolak. Hanya admin yang dapat melihat data ini." },
        { status: 403 }
      );
    }

    const adminDb = buatKlienSupabaseAdmin();
    const { searchParams } = new URL(request.url);
    const cari = searchParams.get("cari")?.trim() || "";
    const filterPeran = searchParams.get("peran")?.trim() || "";

    // 1. Ambil seluruh profil pengguna
    let queryProfil = adminDb
      .from("profil")
      .select("id, email, nama_lengkap, nomor_whatsapp, peran, profil_lengkap, created_at, updated_at")
      .order("created_at", { ascending: false });

    if (filterPeran && ["admin", "editor_soal", "peserta"].includes(filterPeran)) {
      queryProfil = queryProfil.eq("peran", filterPeran);
    }

    if (cari) {
      queryProfil = queryProfil.or(`email.ilike.%${cari}%,nama_lengkap.ilike.%${cari}%,nomor_whatsapp.ilike.%${cari}%`);
    }

    const { data: daftarProfil, error: errorProfil } = await queryProfil.limit(100);
    if (errorProfil) {
      return NextResponse.json({ error: errorProfil.message }, { status: 500 });
    }

    // 2. Ambil penugasan peran email yang belum terpakai
    const { data: penugasanTertunda, error: errorPenugasan } = await adminDb
      .from("penugasan_peran_email")
      .select("*")
      .eq("sudah_terpakai", false)
      .order("created_at", { ascending: false });

    if (errorPenugasan) {
      return NextResponse.json({ error: errorPenugasan.message }, { status: 500 });
    }

    // 3. Ambil log riwayat perubahan peran (20 terakhir)
    const { data: logRiwayat, error: errorLog } = await adminDb
      .from("log_perubahan_peran")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(20);

    if (errorLog) {
      return NextResponse.json({ error: errorLog.message }, { status: 500 });
    }

    // 4. Hitung ringkasan staf
    const { count: jumlahAdmin } = await adminDb
      .from("profil")
      .select("*", { count: "exact", head: true })
      .eq("peran", "admin");

    const { count: jumlahEditor } = await adminDb
      .from("profil")
      .select("*", { count: "exact", head: true })
      .eq("peran", "editor_soal");

    const { count: jumlahPeserta } = await adminDb
      .from("profil")
      .select("*", { count: "exact", head: true })
      .eq("peran", "peserta");

    // Mapping created_at dan updated_at agar kompatibel dengan UI dibuat_pada
    const penggunaMapped = (daftarProfil || []).map((p) => ({
      ...p,
      dibuat_pada: p.created_at || (p as { dibuat_pada?: string }).dibuat_pada || new Date().toISOString(),
      diperbarui_pada: p.updated_at || (p as { diperbarui_pada?: string }).diperbarui_pada || new Date().toISOString(),
    }));

    const penugasanMapped = (penugasanTertunda || []).map((p) => ({
      ...p,
      dibuat_pada: p.created_at || (p as { dibuat_pada?: string }).dibuat_pada || new Date().toISOString(),
    }));

    const logMapped = (logRiwayat || []).map((l) => ({
      ...l,
      dibuat_pada: l.created_at || (l as { dibuat_pada?: string }).dibuat_pada || new Date().toISOString(),
    }));

    const pengaturan = await ambilPengaturanSitusSegar();

    return NextResponse.json({
      sukses: true,
      pengguna: penggunaMapped,
      penugasanTertunda: penugasanMapped,
      logRiwayat: logMapped,
      pendaftaranTerbuka: pengaturan.pendaftaran_terbuka !== false,
      ringkasan: {
        admin: jumlahAdmin ?? 0,
        editor: jumlahEditor ?? 0,
        peserta: jumlahPeserta ?? 0,
      },
    });
  } catch (err: unknown) {
    const pesan = err instanceof Error ? err.message : "Terjadi kesalahan internal";
    return NextResponse.json({ error: pesan }, { status: 500 });
  }
}

/**
 * POST: Menambah penugasan peran (Admin atau Editor Soal) berdasarkan email.
 * Jika akun sudah ada di tabel profil, peran langsung diperbarui.
 * Jika akun belum ada, disimpan di penugasan_peran_email.
 */
export async function POST(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || sesi.profil.peran !== "admin") {
      return NextResponse.json(
        { error: "Akses ditolak. Hanya admin yang dapat menetapkan peran." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const email = (body.email as string | undefined)?.trim().toLowerCase();
    const peran = body.peran as PeranPengguna | undefined;
    const namaAwal = (body.nama_awal as string | undefined)?.trim() || null;

    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { error: "Format alamat email tidak valid." },
        { status: 400 }
      );
    }

    if (!peran || !["admin", "editor_soal"].includes(peran)) {
      return NextResponse.json(
        { error: "Peran harus berupa 'admin' atau 'editor_soal'." },
        { status: 400 }
      );
    }

    const adminDb = buatKlienSupabaseAdmin();

    // Cek apakah profil dengan email tersebut sudah ada
    const { data: profilAda } = await adminDb
      .from("profil")
      .select("*")
      .ilike("email", email)
      .maybeSingle();

    if (profilAda) {
      // Akun sudah ada: langsung ubah perannya
      const peranLama = profilAda.peran;
      if (peranLama === peran) {
        return NextResponse.json(
          { error: `Pengguna ${email} sudah memiliki peran ${peran}.` },
          { status: 400 }
        );
      }

      const { error: errUpdate } = await adminDb
        .from("profil")
        .update({
          peran,
          updated_at: new Date().toISOString(),
        })
        .eq("id", profilAda.id);

      if (errUpdate) {
        return NextResponse.json({ error: errUpdate.message }, { status: 500 });
      }

      await adminDb.from("log_perubahan_peran").insert({
        pengubah_id: sesi.user.id,
        target_id: profilAda.id,
        target_email: email,
        peran_lama: peranLama,
        peran_baru: peran,
        keterangan: `Peran diubah manual oleh admin ${sesi.profil.email}`,
      });

      return NextResponse.json({
        sukses: true,
        pesan: `Peran untuk akun ${email} berhasil diubah menjadi ${peran}.`,
        langsungAktif: true,
      });
    }

    // Akun belum ada: simpan ke penugasan_peran_email
    const { data: penugasanAda } = await adminDb
      .from("penugasan_peran_email")
      .select("id")
      .ilike("email", email)
      .eq("sudah_terpakai", false)
      .maybeSingle();

    if (penugasanAda) {
      const { error: errUpsert } = await adminDb
        .from("penugasan_peran_email")
        .update({
          peran,
          nama_awal: namaAwal,
          ditugaskan_oleh: sesi.user.id,
        })
        .eq("id", penugasanAda.id);

      if (errUpsert) {
        return NextResponse.json({ error: errUpsert.message }, { status: 500 });
      }
    } else {
      const { error: errInsert } = await adminDb
        .from("penugasan_peran_email")
        .insert({
          email,
          peran,
          nama_awal: namaAwal,
          ditugaskan_oleh: sesi.user.id,
        });

      if (errInsert) {
        return NextResponse.json({ error: errInsert.message }, { status: 500 });
      }
    }

    await adminDb.from("log_perubahan_peran").insert({
      pengubah_id: sesi.user.id,
      target_id: null,
      target_email: email,
      peran_lama: null,
      peran_baru: peran,
      keterangan: `Penugasan peran tertunda oleh admin ${sesi.profil.email} (menunggu akun masuk)`,
    });

    return NextResponse.json({
      sukses: true,
      pesan: `Penugasan peran ${peran} untuk ${email} berhasil disimpan. Peran akan otomatis aktif saat pemilik email pertama kali masuk.`,
      langsungAktif: false,
    });
  } catch (err: unknown) {
    const pesan = err instanceof Error ? err.message : "Terjadi kesalahan internal";
    return NextResponse.json({ error: pesan }, { status: 500 });
  }
}

/**
 * PATCH: Mengubah atau mencabut peran profil yang sudah ada.
 * Mengandung pengaman admin terakhir.
 */
export async function PATCH(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || sesi.profil.peran !== "admin") {
      return NextResponse.json(
        { error: "Akses ditolak. Hanya admin yang dapat mengubah peran." },
        { status: 403 }
      );
    }

    const body = await request.json();

    // Mode 1: Toggle buka/tutup pendaftaran akun baru (blokir login akun belum terdaftar)
    if (typeof body.pendaftaran_terbuka === "boolean") {
      const adminDb = buatKlienSupabaseAdmin();
      const nilaiBaru = Boolean(body.pendaftaran_terbuka);
      const { error: errUpdatePengaturan } = await adminDb
        .from("pengaturan_situs")
        .update({
          pendaftaran_terbuka: nilaiBaru,
          updated_at: new Date().toISOString(),
        })
        .eq("id", 1);

      if (errUpdatePengaturan) {
        return NextResponse.json(
          { error: errUpdatePengaturan.message },
          { status: 500 }
        );
      }

      revalidateTag(TAG_CACHE_PENGATURAN);
      revalidatePath("/login");

      return NextResponse.json({
        sukses: true,
        pendaftaranTerbuka: nilaiBaru,
        pesan: nilaiBaru
          ? "Pendaftaran akun baru dibuka. Peserta baru kini dapat mendaftar atau masuk."
          : "Pendaftaran akun baru ditutup. Hanya akun yang sudah terdaftar yang dapat masuk.",
      });
    }

    const targetId = body.target_id as string | undefined;
    const peranBaru = body.peran_baru as PeranPengguna | undefined;

    if (!targetId) {
      return NextResponse.json(
        { error: "ID pengguna target wajib disertakan." },
        { status: 400 }
      );
    }

    if (!peranBaru || !["admin", "editor_soal", "peserta"].includes(peranBaru)) {
      return NextResponse.json(
        { error: "Peran baru tidak valid." },
        { status: 400 }
      );
    }

    const adminDb = buatKlienSupabaseAdmin();

    const { data: targetProfil, error: errTarget } = await adminDb
      .from("profil")
      .select("*")
      .eq("id", targetId)
      .single();

    if (errTarget || !targetProfil) {
      return NextResponse.json(
        { error: "Profil pengguna target tidak ditemukan." },
        { status: 404 }
      );
    }

    const peranLama = targetProfil.peran as PeranPengguna;

    // PENGAMAN ADMIN TERAKHIR:
    // Jika target adalah admin dan peran baru BUKAN admin, periksa jumlah admin aktif yang tersisa.
    if (peranLama === "admin" && peranBaru !== "admin") {
      const { count: jumlahAdminAktif } = await adminDb
        .from("profil")
        .select("*", { count: "exact", head: true })
        .eq("peran", "admin");

      if ((jumlahAdminAktif ?? 0) <= 1) {
        return NextResponse.json(
          {
            error:
              "Pengaman Admin Terakhir: Tidak dapat mencabut peran admin ini karena sistem harus memiliki minimal satu admin aktif.",
          },
          { status: 400 }
        );
      }
    }

    const { error: errUpdate } = await adminDb
      .from("profil")
      .update({
        peran: peranBaru,
        updated_at: new Date().toISOString(),
      })
      .eq("id", targetId);

    if (errUpdate) {
      return NextResponse.json({ error: errUpdate.message }, { status: 500 });
    }

    await adminDb.from("log_perubahan_peran").insert({
      pengubah_id: sesi.user.id,
      target_id: targetId,
      target_email: targetProfil.email,
      peran_lama: peranLama,
      peran_baru: peranBaru,
      keterangan: `Peran diubah dari ${peranLama} menjadi ${peranBaru} oleh admin ${sesi.profil.email}`,
    });

    return NextResponse.json({
      sukses: true,
      pesan: `Peran untuk ${targetProfil.email} berhasil diubah menjadi ${peranBaru}.`,
    });
  } catch (err: unknown) {
    const pesan = err instanceof Error ? err.message : "Terjadi kesalahan internal";
    return NextResponse.json({ error: pesan }, { status: 500 });
  }
}

/**
 * DELETE:
 * - ?user_id=<uuid>: Menghapus akun pengguna terdaftar secara permanen (Supabase Auth + Profil + data terkait).
 * - ?id=<uuid>: Menghapus penugasan peran email yang belum terpakai.
 */
export async function DELETE(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || sesi.profil.peran !== "admin") {
      return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("user_id")?.trim();
    const id = searchParams.get("id")?.trim();
    const adminDb = buatKlienSupabaseAdmin();

    // 1. Hapus akun pengguna terdaftar
    if (userId) {
      if (userId === sesi.user.id) {
        return NextResponse.json(
          { error: "Anda tidak dapat menghapus akun Anda sendiri." },
          { status: 400 }
        );
      }

      const { data: targetProfil, error: errTarget } = await adminDb
        .from("profil")
        .select("id, email, nama_lengkap, peran")
        .eq("id", userId)
        .maybeSingle();

      if (errTarget || !targetProfil) {
        return NextResponse.json(
          { error: "Akun pengguna tidak ditemukan." },
          { status: 404 }
        );
      }

      // Pengaman admin terakhir
      if (targetProfil.peran === "admin") {
        const { count: jumlahAdminAktif } = await adminDb
          .from("profil")
          .select("*", { count: "exact", head: true })
          .eq("peran", "admin");

        if ((jumlahAdminAktif ?? 0) <= 1) {
          return NextResponse.json(
            {
              error:
                "Pengaman Admin Terakhir: Tidak dapat menghapus satu-satunya admin aktif.",
            },
            { status: 400 }
          );
        }
      }

      // Hapus user dari Supabase Auth (ON DELETE CASCADE ke profil, percobaan_ujian, push_subscriptions, dll.)
      const { error: errAuth } = await adminDb.auth.admin.deleteUser(userId);
      if (errAuth) {
        return NextResponse.json(
          { error: `Gagal menghapus akun: ${errAuth.message}` },
          { status: 500 }
        );
      }

      await adminDb.from("log_perubahan_peran").insert({
        pengubah_id: sesi.user.id,
        target_id: null,
        target_email: targetProfil.email,
        peran_lama: targetProfil.peran,
        peran_baru: "dihapus",
        keterangan: `Akun dihapus permanen oleh admin ${sesi.profil.email}`,
      });

      return NextResponse.json({
        sukses: true,
        pesan: `Akun ${targetProfil.email} berhasil dihapus permanen.`,
      });
    }

    // 2. Hapus penugasan peran tertunda
    if (!id) {
      return NextResponse.json(
        { error: "ID pengguna atau penugasan wajib disertakan." },
        { status: 400 }
      );
    }

    const { error } = await adminDb
      .from("penugasan_peran_email")
      .delete()
      .eq("id", id)
      .eq("sudah_terpakai", false);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      sukses: true,
      pesan: "Penugasan tertunda berhasil dihapus.",
    });
  } catch (err: unknown) {
    const pesan = err instanceof Error ? err.message : "Terjadi kesalahan internal";
    return NextResponse.json({ error: pesan }, { status: 500 });
  }
}
