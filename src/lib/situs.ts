function normalisasiOrigin(nilai: string | undefined): string | null {
  const bersih = (nilai || "").trim().replace(/^["']|["']$/g, "").trim();
  if (!bersih) return null;

  const denganProtokol =
    bersih.startsWith("http://") || bersih.startsWith("https://")
      ? bersih
      : `https://${bersih}`;

  try {
    return new URL(denganProtokol).origin;
  } catch {
    return null;
  }
}

/**
 * Mengambil origin situs secara dinamis tanpa hardcode domain pribadi.
 * Prioritas:
 * 1. NEXT_PUBLIC_SITE_URL (jika dikonfigurasi di env)
 * 2. requestUrl (origin dari request aktif, jika tersedia)
 * 3. VERCEL_PROJECT_PRODUCTION_URL (otomatis disuntikkan Vercel)
 * 4. VERCEL_URL (otomatis disuntikkan Vercel pada preview/deploy)
 * 5. http://localhost:3000 (fallback pengembangan lokal)
 */
export function ambilOriginSitus(requestUrl?: string | null): string {
  const dariEnvSite = normalisasiOrigin(process.env.NEXT_PUBLIC_SITE_URL);
  if (dariEnvSite) return dariEnvSite;

  if (requestUrl) {
    const dariRequest = normalisasiOrigin(requestUrl);
    if (dariRequest) return dariRequest;
  }

  const dariVercelProd = normalisasiOrigin(
    process.env.VERCEL_PROJECT_PRODUCTION_URL
  );
  if (dariVercelProd) return dariVercelProd;

  const dariVercelUrl = normalisasiOrigin(process.env.VERCEL_URL);
  if (dariVercelUrl) return dariVercelUrl;

  return "http://localhost:3000";
}
