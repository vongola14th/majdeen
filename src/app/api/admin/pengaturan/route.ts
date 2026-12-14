import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import {
  ambilPengaturanSitusSegar,
  TAG_CACHE_PENGATURAN,
} from "@/lib/pengaturan";

export const dynamic = "force-dynamic";

/**
 * GET: Mengambil pengaturan situs saat ini.
 */
export async function GET() {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || sesi.profil.peran !== "admin") {
      return NextResponse.json(
        { error: "Akses ditolak. Hanya admin yang dapat melihat pengaturan." },
        { status: 403 }
      );
    }

    const pengaturan = await ambilPengaturanSitusSegar();
    return NextResponse.json({ sukses: true, pengaturan });
  } catch (err: unknown) {
    const pesan = err instanceof Error ? err.message : "Terjadi kesalahan";
    return NextResponse.json({ error: pesan }, { status: 500 });
  }
}

/**
 * POST: Menyimpan pembaruan pengaturan situs.
 */
export async function POST(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || sesi.profil.peran !== "admin") {
      return NextResponse.json(
        { error: "Akses ditolak. Hanya admin yang dapat mengubah pengaturan." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const namaSitus = (body.nama_situs as string | undefined)?.trim();
    const logoUrl =
      typeof body.logo_url === "string" && body.logo_url.trim()
        ? body.logo_url.trim()
        : null;
    const badgeUrl =
      typeof body.badge_url === "string" && body.badge_url.trim()
        ? body.badge_url.trim()
        : null;
    const pwaScreenshotMobileUrl =
      typeof body.pwa_screenshot_mobile_url === "string" &&
      body.pwa_screenshot_mobile_url.trim()
        ? body.pwa_screenshot_mobile_url.trim()
        : null;
    const pwaScreenshotDesktopUrl =
      typeof body.pwa_screenshot_desktop_url === "string" &&
      body.pwa_screenshot_desktop_url.trim()
        ? body.pwa_screenshot_desktop_url.trim()
        : null;
    const deskripsiSitus = (body.deskripsi_situs as string | undefined)?.trim() ?? "";
    const modeBeranda = body.mode_beranda as "landing" | "login" | "ujian" | undefined;
    const sumberLanding = body.sumber_landing as "bawaan" | "folder_khusus" | undefined;
    const nilaiKelulusanDefault = Math.min(
      100,
      Math.max(
        0,
        Math.round(
          typeof body.nilai_kelulusan_default === "number"
            ? body.nilai_kelulusan_default
            : typeof body.nilai_kelulusan_bawaan === "number"
            ? body.nilai_kelulusan_bawaan
            : 70
        )
      )
    );
    const batasPelanggaranDefault = Math.max(
      1,
      Math.round(
        typeof body.batas_pelanggaran_default === "number"
          ? body.batas_pelanggaran_default
          : typeof body.batas_pelanggaran_bawaan === "number"
          ? body.batas_pelanggaran_bawaan
          : 3
      )
    );
    const maksPercobaanBawaan = body.maks_percobaan_bawaan === null || body.maks_percobaan_bawaan === "" || body.maks_percobaan_bawaan === undefined ? null : Math.max(1, Number(body.maks_percobaan_bawaan));
    const gradeMumtazMin = typeof body.grade_mumtaz_min === "number" ? body.grade_mumtaz_min : 90;
    const gradeJayyidJiddanMin = typeof body.grade_jayyid_jiddan_min === "number" ? body.grade_jayyid_jiddan_min : 75;
    const gradeJayyidMin = typeof body.grade_jayyid_min === "number" ? body.grade_jayyid_min : 60;

    if (!namaSitus) {
      return NextResponse.json(
        { error: "Nama situs tidak boleh kosong." },
        { status: 400 }
      );
    }

    if (logoUrl) {
      const adalahDataUri = /^data:image\/(?:png|jpeg|jpg|webp);base64,/i.test(
        logoUrl
      );
      const adalahUrlAman =
        /^https?:\/\/.+/i.test(logoUrl) ||
        (logoUrl.startsWith("/") && !logoUrl.startsWith("//"));

      if (!adalahDataUri && !adalahUrlAman) {
        return NextResponse.json(
          {
            error:
              "URL ikon/logo harus berupa tautan http(s), path lokal (/), atau gambar PNG/JPG/WebP.",
          },
          { status: 400 }
        );
      }

      if (adalahDataUri && logoUrl.length > 500_000) {
        return NextResponse.json(
          {
            error:
              "Ukuran data gambar ikon terlalu besar (maksimal 500 KB).",
          },
          { status: 400 }
        );
      }

      if (!adalahDataUri && logoUrl.length > 1024) {
        return NextResponse.json(
          { error: "URL ikon/logo terlalu panjang (maksimal 1024 karakter)." },
          { status: 400 }
        );
      }
    }

    if (badgeUrl) {
      const adalahDataUriBadge = /^data:image\/png;base64,/i.test(badgeUrl);
      const adalahUrlAmanBadge =
        /^https?:\/\/.+/i.test(badgeUrl) ||
        (badgeUrl.startsWith("/") && !badgeUrl.startsWith("//"));

      if (!adalahDataUriBadge && !adalahUrlAmanBadge) {
        return NextResponse.json(
          { error: "Badge notifikasi harus berupa PNG transparan atau URL aman." },
          { status: 400 }
        );
      }
      if (adalahDataUriBadge && badgeUrl.length > 210_000) {
        return NextResponse.json(
          { error: "Ukuran badge notifikasi terlalu besar (maksimal 150 KB)." },
          { status: 400 }
        );
      }
    }

    for (const [label, nilaiUrl] of [
      ["Screenshot Install Mobile", pwaScreenshotMobileUrl],
      ["Screenshot Install Desktop", pwaScreenshotDesktopUrl],
    ] as const) {
      if (!nilaiUrl) continue;
      const adalahDataUri = /^data:image\/(?:png|jpeg|jpg|webp);base64,/i.test(
        nilaiUrl
      );
      const adalahUrlAman =
        /^https?:\/\/.+/i.test(nilaiUrl) ||
        (nilaiUrl.startsWith("/") && !nilaiUrl.startsWith("//"));

      if (!adalahDataUri && !adalahUrlAman) {
        return NextResponse.json(
          {
            error: `${label} harus berupa gambar PNG/JPG/WebP atau URL aman.`,
          },
          { status: 400 }
        );
      }
      if (adalahDataUri && nilaiUrl.length > 600_000) {
        return NextResponse.json(
          {
            error: `Ukuran ${label} terlalu besar (maksimal 450 KB setelah kompresi).`,
          },
          { status: 400 }
        );
      }
      if (!adalahDataUri && nilaiUrl.length > 1024) {
        return NextResponse.json(
          { error: `URL ${label} terlalu panjang (maksimal 1024 karakter).` },
          { status: 400 }
        );
      }
    }

    if (gradeJayyidMin >= gradeJayyidJiddanMin || gradeJayyidJiddanMin >= gradeMumtazMin) {
      return NextResponse.json(
        { error: "Urutan ambang grade harus: Ambang Jayyid < Ambang Jayyid Jiddan < Ambang Mumtaz." },
        { status: 400 }
      );
    }

    const payloadData: Record<string, unknown> = {
      nama_situs: namaSitus,
      logo_url: logoUrl,
      teks_sambutan: deskripsiSitus,
      mode_beranda: modeBeranda || "landing_page",
      sumber_landing: sumberLanding || "bawaan",
      nilai_kelulusan_bawaan: nilaiKelulusanDefault,
      batas_pelanggaran_bawaan: batasPelanggaranDefault,
      maks_percobaan_bawaan: maksPercobaanBawaan,
      grade_mumtaz_min: gradeMumtazMin,
      grade_jayyid_jiddan_min: gradeJayyidJiddanMin,
      grade_jayyid_min: gradeJayyidMin,
      updated_at: new Date().toISOString(),
    };

    if (body.badge_url !== undefined) {
      payloadData.badge_url = badgeUrl;
    }
    if (body.pwa_screenshot_mobile_url !== undefined) {
      payloadData.pwa_screenshot_mobile_url = pwaScreenshotMobileUrl;
    }
    if (body.pwa_screenshot_desktop_url !== undefined) {
      payloadData.pwa_screenshot_desktop_url = pwaScreenshotDesktopUrl;
    }

    if (body.pendaftaran_terbuka !== undefined) {
      payloadData.pendaftaran_terbuka = Boolean(body.pendaftaran_terbuka);
    }
    if (body.aktif_minigame_juz30 !== undefined) {
      payloadData.aktif_minigame_juz30 = Boolean(body.aktif_minigame_juz30);
    }
    if (body.leaderboard_juz30_publik !== undefined) {
      payloadData.leaderboard_juz30_publik = Boolean(body.leaderboard_juz30_publik);
    }
    if (body.notif_terbit_aktif !== undefined) {
      payloadData.notif_terbit_aktif = Boolean(body.notif_terbit_aktif);
    }
    if (typeof body.notif_terbit_judul === "string" && body.notif_terbit_judul.trim()) {
      payloadData.notif_terbit_judul = body.notif_terbit_judul.trim();
    }
    if (typeof body.notif_terbit_isi === "string" && body.notif_terbit_isi.trim()) {
      payloadData.notif_terbit_isi = body.notif_terbit_isi.trim();
    }

    const adminDb = buatKlienSupabaseAdmin();
    const { data: pengaturanAda } = await adminDb
      .from("pengaturan_situs")
      .select("id")
      .order("id", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (pengaturanAda) {
      let { error: errUpdate } = await adminDb
        .from("pengaturan_situs")
        .update(payloadData)
        .eq("id", pengaturanAda.id);

      // Graceful Migration Guard: jika kolom 0013 belum dimigrasi, simpan kolom lama tanpa gagal
      if (
        errUpdate &&
        /aktif_minigame_juz30|leaderboard_juz30_publik/i.test(errUpdate.message)
      ) {
        delete payloadData.aktif_minigame_juz30;
        delete payloadData.leaderboard_juz30_publik;
        const retry = await adminDb
          .from("pengaturan_situs")
          .update(payloadData)
          .eq("id", pengaturanAda.id);
        errUpdate = retry.error;
      }

      if (errUpdate) {
        return NextResponse.json({ error: errUpdate.message }, { status: 500 });
      }
    } else {
      const { error: errInsert } = await adminDb.from("pengaturan_situs").insert({
        id: 1,
        ...payloadData,
      });

      if (errInsert) {
        return NextResponse.json({ error: errInsert.message }, { status: 500 });
      }
    }

    revalidateTag(TAG_CACHE_PENGATURAN);
    revalidatePath("/", "layout");
    revalidatePath("/login");
    revalidatePath("/ujian", "layout");
    revalidatePath("/hafalan", "layout");
    revalidatePath("/admin", "layout");
    revalidatePath("/pwa-icon/[size]", "page");
    revalidatePath("/pwa-screenshot/[form]", "page");
    revalidatePath("/pwa-screenshot/mobile");
    revalidatePath("/pwa-screenshot/desktop");
    revalidatePath("/apple-icon");
    revalidatePath("/manifest.webmanifest");
    revalidatePath("/opengraph-image");

    return NextResponse.json({
      sukses: true,
      pesan: "Pengaturan situs berhasil diperbarui.",
    });
  } catch (err: unknown) {
    const pesan = err instanceof Error ? err.message : "Terjadi kesalahan internal";
    return NextResponse.json({ error: pesan }, { status: 500 });
  }
}
