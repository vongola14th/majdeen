function normalisasiOrigin(nilai: string | undefined | null): string | null {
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

function apakahUrlDeployPreviewVercel(origin: string): boolean {
  try {
    const host = new URL(origin).hostname.toLowerCase();
    // Pola URL deployment hash Vercel, mis. arkana-lms-vongolas-projects-bb39d892.vercel.app
    return (
      host.endsWith(".vercel.app") &&
      (host.includes("-projects-") || /-[a-z0-9]{8,}\.vercel\.app$/.test(host))
    );
  } catch {
    return false;
  }
}

/**
 * Mengambil origin situs produksi secara dinamis tanpa hardcode domain pribadi.
 * Selalu menghindari URL deployment hash Vercel (*-projects-*.vercel.app)
 * bahkan jika NEXT_PUBLIC_SITE_URL telanjur terisi URL deployment lama.
 */
export function ambilOriginSitus(
  requestUrl?: string | null,
  headersObj?: Headers | null
): string {
  // 1. Prioritaskan host aktual yang sedang diakses user (x-forwarded-host / host) jika bukan preview hash
  const forwardedHost =
    headersObj?.get("x-forwarded-host") || headersObj?.get("host") || null;
  const forwardedProto = headersObj?.get("x-forwarded-proto") || "https";
  const dariHeader = forwardedHost
    ? normalisasiOrigin(`${forwardedProto}://${forwardedHost}`)
    : null;

  if (dariHeader && !apakahUrlDeployPreviewVercel(dariHeader)) {
    return dariHeader;
  }

  // 2. NEXT_PUBLIC_SITE_URL jika bukan preview hash Vercel
  const dariEnvSite = normalisasiOrigin(process.env.NEXT_PUBLIC_SITE_URL);
  if (dariEnvSite && !apakahUrlDeployPreviewVercel(dariEnvSite)) {
    return dariEnvSite;
  }

  // 3. Domain produksi resmi dari Vercel
  const dariVercelProd = normalisasiOrigin(
    process.env.VERCEL_PROJECT_PRODUCTION_URL
  );
  if (dariVercelProd && !apakahUrlDeployPreviewVercel(dariVercelProd)) {
    return dariVercelProd;
  }

  // 4. Origin dari requestUrl jika bukan preview hash
  const dariRequest = normalisasiOrigin(requestUrl);
  if (dariRequest && !apakahUrlDeployPreviewVercel(dariRequest)) {
    return dariRequest;
  }

  if (dariHeader) return dariHeader;
  if (dariEnvSite) return dariEnvSite;
  if (dariVercelProd) return dariVercelProd;
  if (dariRequest) return dariRequest;

  const dariVercelUrl = normalisasiOrigin(process.env.VERCEL_URL);
  if (dariVercelUrl) return dariVercelUrl;

  return "http://localhost:3000";
}
