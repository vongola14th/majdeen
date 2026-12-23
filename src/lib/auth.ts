import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { buatKlienSupabaseServer } from "@/lib/supabase/server";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import { ambilPengaturanSitusSegar } from "@/lib/pengaturan";
import { rapikanNamaPeserta } from "@/lib/nama";
import type { PeranPengguna, Profil } from "@/types/database";

export function bolehBacaAdmin(
  peran: PeranPengguna | string | null | undefined
): boolean {
  return peran === "admin";
}

export function bolehBacaStaf(
  peran: PeranPengguna | string | null | undefined
): boolean {
  return peran === "admin" || peran === "editor_soal";
}

export function bolehTulisAdmin(
  peran: PeranPengguna | string | null | undefined
): boolean {
  return peran === "admin";
}

export function bolehTulisStaf(
  peran: PeranPengguna | string | null | undefined
): boolean {
  return peran === "admin" || peran === "editor_soal";
}

/**
 * Mengambil daftar email admin bootstrap dari variabel lingkungan ADMIN_EMAILS.
 * Hanya dipakai untuk admin pertama saat pertama kali masuk.
 */
function ambilDaftarAdminBootstrap(): string[] {
  const raw = process.env.ADMIN_EMAILS ?? "";
  return raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Memastikan pengguna yang terautentikasi memiliki baris di tabel `profil`,
 * menerapkan penugasan peran berdasarkan email (jika ada) atau bootstrap ADMIN_EMAILS.
 */
export async function sinkronkanProfilPengguna(user: User): Promise<Profil> {
  const adminDb = buatKlienSupabaseAdmin();
  const email = (user.email ?? "").trim().toLowerCase();

  // 1. Cek apakah profil sudah ada
  const { data: profilAda } = await adminDb
    .from("profil")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (profilAda) {
    const pembaruan: Record<string, unknown> = {};
    // Sinkronkan email jika berubah (mis. setelah penautan)
    if (email && profilAda.email !== email) {
      pembaruan.email = email;
      profilAda.email = email;
    }
    // Jika nama sudah ada namun profil_lengkap masih false (karena sebelumnya wajib WA), aktifkan otomatis
    if (
      !profilAda.profil_lengkap &&
      profilAda.nama_lengkap &&
      profilAda.nama_lengkap.trim().length >= 2
    ) {
      pembaruan.profil_lengkap = true;
      profilAda.profil_lengkap = true;
    }
    if (Object.keys(pembaruan).length > 0) {
      await adminDb.from("profil").update(pembaruan).eq("id", user.id);
    }
    return profilAda as Profil;
  }

  // 2. Pengguna baru — tentukan peran awal
  let peranAwal: PeranPengguna = "peserta";
  let namaAwal: string | null =
    (user.user_metadata?.full_name as string | undefined) ??
    (user.user_metadata?.name as string | undefined) ??
    null;

  // Cek penugasan peran berdasarkan email yang belum terpakai
  if (email) {
    const { data: penugasan } = await adminDb
      .from("penugasan_peran_email")
      .select("*")
      .ilike("email", email)
      .eq("sudah_terpakai", false)
      .maybeSingle();

    if (penugasan) {
      peranAwal = penugasan.peran as PeranPengguna;
      if (!namaAwal && penugasan.nama_awal) {
        namaAwal = penugasan.nama_awal;
      }

      await adminDb
        .from("penugasan_peran_email")
        .update({
          sudah_terpakai: true,
          terpakai_pada: new Date().toISOString(),
        })
        .eq("id", penugasan.id);

      await adminDb.from("log_perubahan_peran").insert({
        pengubah_id: penugasan.ditugaskan_oleh ?? null,
        target_id: user.id,
        target_email: email,
        peran_lama: null,
        peran_baru: peranAwal,
        keterangan: "Penugasan peran otomatis saat masuk pertama kali",
      });
    } else if (ambilDaftarAdminBootstrap().includes(email)) {
      peranAwal = "admin";
      await adminDb.from("log_perubahan_peran").insert({
        pengubah_id: null,
        target_id: user.id,
        target_email: email,
        peran_lama: null,
        peran_baru: "admin",
        keterangan: "Bootstrap admin pertama dari ADMIN_EMAILS",
      });
    }
  }

  // 3. Simpan baris profil baru (WhatsApp opsional: cukup punya nama lengkap dari Google/input)
  const namaRapi = namaAwal ? rapikanNamaPeserta(namaAwal) : null;
  const sudahAdaNama = Boolean(namaRapi && namaRapi.trim().length >= 2);
  const { data: profilBaru, error } = await adminDb
    .from("profil")
    .insert({
      id: user.id,
      email,
      nama_lengkap: namaRapi || null,
      nomor_whatsapp: null,
      peran: peranAwal,
      profil_lengkap: sudahAdaNama,
    })
    .select("*")
    .single();

  if (error || !profilBaru) {
    throw new Error(
      `Gagal membuat profil pengguna: ${error?.message ?? "tidak diketahui"}`
    );
  }

  return profilBaru as Profil;
}

/**
 * Memeriksa apakah pengguna (yang baru saja terautentikasi di Supabase Auth)
 * diizinkan masuk. Mengembalikan false jika pendaftaran publik sedang ditutup
 * dan akun belum memiliki profil, bukan penugasan email tertunda, serta bukan ADMIN_EMAILS.
 */
export async function cekIzinPendaftaranBaru(user: User): Promise<boolean> {
  const adminDb = buatKlienSupabaseAdmin();
  const email = (user.email ?? "").trim().toLowerCase();

  // 1. Jika profil sudah ada → akun terdaftar, selalu diizinkan
  const { data: profilAda } = await adminDb
    .from("profil")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();

  if (profilAda) return true;

  // 2. Jika ada penugasan peran tertunda atau bootstrap ADMIN_EMAILS → diizinkan
  if (email) {
    if (ambilDaftarAdminBootstrap().includes(email)) return true;

    const { data: penugasan } = await adminDb
      .from("penugasan_peran_email")
      .select("id")
      .ilike("email", email)
      .eq("sudah_terpakai", false)
      .maybeSingle();

    if (penugasan) return true;
  }

  // 3. Akun benar-benar baru → cek saklar pendaftaran_terbuka
  const pengaturan = await ambilPengaturanSitusSegar();
  return pengaturan.pendaftaran_terbuka !== false;
}

/**
 * Mengambil sesi pengguna saat ini beserta profil dari basis data.
 * Dibungkus React.cache() agar dalam 1 request render (misal Layout + Page)
 * tidak melakukan query berulang ke Supabase Auth & tabel profil.
 */
export const dapatkanPenggunaSaatIni = cache(
  async (): Promise<{
    user: User;
    profil: Profil;
  } | null> => {
    const cookieStore = await cookies();
    const punyaCookieAuth = cookieStore
      .getAll()
      .some((c) => c.name.startsWith("sb-"));
    if (!punyaCookieAuth) return null;

    const supabase = await buatKlienSupabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return null;

    const bolehMasuk = await cekIzinPendaftaranBaru(user);
    if (!bolehMasuk) {
      const adminDb = buatKlienSupabaseAdmin();
      await adminDb.auth.admin.deleteUser(user.id).catch(() => {});
      await supabase.auth.signOut().catch(() => {});
      return null;
    }

    const profil = await sinkronkanProfilPengguna(user);
    return { user, profil };
  }
);

/**
 * Memeriksa apakah profil sudah dianggap lengkap.
 * Cukup memiliki nama_lengkap (nomor_whatsapp bersifat opsional).
 */
export function apakahProfilLengkap(profil: Profil): boolean {
  return Boolean(profil.nama_lengkap && profil.nama_lengkap.trim().length >= 2);
}

/**
 * Penjaga rute server: mewajibkan login dan (opsional) peran tertentu.
 */
export async function wajibLogin(opsi?: {
  peranDiizinkan?: PeranPengguna[];
  wajibProfilLengkap?: boolean;
}): Promise<{ user: User; profil: Profil }> {
  const hasil = await dapatkanPenggunaSaatIni();
  if (!hasil) {
    redirect("/login");
  }

  const { peranDiizinkan, wajibProfilLengkap = false } = opsi ?? {};

  if (peranDiizinkan && !peranDiizinkan.includes(hasil.profil.peran)) {
    if (hasil.profil.peran === "peserta") {
      redirect("/ujian");
    }
    redirect("/admin");
  }

  if (wajibProfilLengkap && !apakahProfilLengkap(hasil.profil)) {
    redirect("/profil?lengkapi=1");
  }

  return hasil;
}
