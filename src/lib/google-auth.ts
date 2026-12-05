/**
 * Mengecek apakah provider Google OAuth sudah diaktifkan di proyek Supabase
 * melalui endpoint publik GoTrue `/auth/v1/settings`.
 */
export async function cekGoogleAuthAktif(): Promise<boolean> {
  const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || "")
    .trim()
    .replace(/\/+$/, "");
  const anonKey = (
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    ""
  ).trim();

  if (!supabaseUrl || !anonKey) {
    return false;
  }

  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/settings`, {
      headers: {
        apikey: anonKey,
      },
      next: { revalidate: 30 },
      signal: AbortSignal.timeout(3000),
    });

    if (!res.ok) return false;
    const data = (await res.json()) as {
      external?: { google?: boolean };
    };
    return Boolean(data?.external?.google);
  } catch {
    return false;
  }
}
