import type { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";

interface BarisDenganPembalas {
  dibalas_oleh?: string | null;
}

/**
 * Melengkapi setiap baris pesan peserta dengan `dibalas_oleh_nama`
 * dari `public.profil` tanpa membocorkan ID atau data sensitif pembalas.
 */
export async function lengkapiNamaPembalas<T extends BarisDenganPembalas>(
  adminDb: ReturnType<typeof buatKlienSupabaseAdmin>,
  rows: T[]
): Promise<Array<Omit<T, "dibalas_oleh"> & { dibalas_oleh_nama: string | null }>> {
  const pembalasIds = Array.from(
    new Set(
      rows
        .map((r) => r.dibalas_oleh)
        .filter((id): id is string => typeof id === "string" && id.length > 0)
    )
  );

  const mapNama: Record<string, string> = {};
  if (pembalasIds.length > 0) {
    const { data: profilRows } = await adminDb
      .from("profil")
      .select("id, nama_lengkap, peran")
      .in("id", pembalasIds);

    for (const p of profilRows || []) {
      mapNama[p.id] =
        p.nama_lengkap?.trim() ||
        (p.peran === "admin" ? "Admin" : "Pengajar");
    }
  }

  return rows.map((r) => {
    const { dibalas_oleh, ...sisa } = r;
    return {
      ...sisa,
      dibalas_oleh_nama: dibalas_oleh ? mapNama[dibalas_oleh] || "Admin" : null,
    };
  });
}
