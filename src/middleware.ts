import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const RUTE_TERLINDUNGI = ["/ujian", "/materi", "/riwayat", "/profil", "/admin"];

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return supabaseResponse;
  }

  const pathname = request.nextUrl.pathname;

  // Fallback jika Supabase OAuth mengembalikan ?code=... ke root (/) karena Redirect URL preview belum terdaftar
  if (pathname === "/" && request.nextUrl.searchParams.has("code")) {
    const callbackUrl = request.nextUrl.clone();
    callbackUrl.pathname = "/auth/callback";
    return NextResponse.redirect(callbackUrl);
  }

  const ua = request.headers.get("user-agent") || "";
  const apakahCrawlerMedsos =
    /WhatsApp|TelegramBot|Twitterbot|facebookexternalhit|Facebot|LinkedInBot|Discordbot|Slackbot/i.test(
      ua
    );
  const apakahPratinjauUjianPublik =
    /^\/ujian\/[^/]+(?:\/opengraph-image[^/]*)?\/?$/.test(pathname);
  const apakahPratinjauHafalanCrawler =
    pathname === "/hafalan" && apakahCrawlerMedsos;
  const perluLogin =
    !apakahPratinjauUjianPublik &&
    !apakahPratinjauHafalanCrawler &&
    RUTE_TERLINDUNGI.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    );

  // Fast-path: jika tidak ada cookie sesi Supabase sama sekali, hindari network call getUser()
  const punyaCookieAuth = request.cookies
    .getAll()
    .some((c) => c.name.startsWith("sb-"));

  if (!punyaCookieAuth) {
    if (perluLogin) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      const tujuanLengkap = `${pathname}${request.nextUrl.search || ""}`;
      loginUrl.search = "";
      loginUrl.searchParams.set("lanjut", tujuanLengkap);
      return NextResponse.redirect(loginUrl);
    }
    return supabaseResponse;
  }

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(
        cookiesToSet: Array<{
          name: string;
          value: string;
          options: CookieOptions;
        }>
      ) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // 1. Jika belum masuk dan mencoba membuka rute terlindungi
  if (perluLogin && !user) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    const tujuanLengkap = `${pathname}${request.nextUrl.search || ""}`;
    loginUrl.search = "";
    loginUrl.searchParams.set("lanjut", tujuanLengkap);
    return NextResponse.redirect(loginUrl);
  }

  // 2. Jika sudah masuk, periksa profil dan peran
  if (user && perluLogin) {
    const { data: profil } = await supabase
      .from("profil")
      .select("peran, profil_lengkap")
      .eq("id", user.id)
      .maybeSingle();

    // Wajib lengkapi profil jika belum lengkap (kecuali sedang di halaman /profil)
    if (profil && !profil.profil_lengkap && pathname !== "/profil") {
      const profilUrl = request.nextUrl.clone();
      const tujuanLengkap = `${pathname}${request.nextUrl.search || ""}`;
      profilUrl.pathname = "/profil";
      profilUrl.search = "";
      profilUrl.searchParams.set("lengkapi", "1");
      profilUrl.searchParams.set("lanjut", tujuanLengkap);
      return NextResponse.redirect(profilUrl);
    }

    // Penjagaan rute admin (/admin/*)
    if (pathname.startsWith("/admin")) {
      const peran = profil?.peran || "peserta";

      // Peserta biasa ditolak total dari seluruh area /admin
      if (peran === "peserta") {
        const ujianUrl = request.nextUrl.clone();
        ujianUrl.pathname = "/ujian";
        ujianUrl.searchParams.set("pesan", "akses_ditolak");
        return NextResponse.redirect(ujianUrl);
      }

      // Editor Soal hanya boleh membuka /admin, /admin/ujian, /admin/soal, /admin/materi, dan /admin/pesan
      if (peran === "editor_soal") {
        const diizinkan =
          pathname === "/admin" ||
          pathname.startsWith("/admin/ujian") ||
          pathname.startsWith("/admin/soal") ||
          pathname.startsWith("/admin/materi") ||
          pathname.startsWith("/admin/pesan");

        if (!diizinkan) {
          const redirectUrl = request.nextUrl.clone();
          redirectUrl.pathname = "/admin/ujian";
          redirectUrl.searchParams.set("pesan", "akses_terbatas");
          return NextResponse.redirect(redirectUrl);
        }
      }
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!api/|_next/static|_next/image|favicon.ico|sw\\.js|manifest\\.webmanifest|apple-icon|pwa-icon|pwa-screenshot|opengraph-image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?|ttf)$).*)",
  ],
};
