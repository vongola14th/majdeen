import { NextResponse } from "next/server";
import { buatKlienSupabaseServer } from "@/lib/supabase/server";
import { apakahProfilLengkap, sinkronkanProfilPengguna } from "@/lib/auth";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next");

  if (code) {
    const supabase = await buatKlienSupabaseServer();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data.user) {
      if (next === "/atur-ulang-kata-sandi") {
        return NextResponse.redirect(`${origin}/atur-ulang-kata-sandi`);
      }

      const profil = await sinkronkanProfilPengguna(data.user);

      if (next && next.startsWith("/")) {
        return NextResponse.redirect(`${origin}${next}`);
      }

      if (!apakahProfilLengkap(profil)) {
        return NextResponse.redirect(`${origin}/profil?lengkapi=1`);
      }

      if (profil.peran === "admin" || profil.peran === "editor_soal") {
        return NextResponse.redirect(`${origin}/admin`);
      }

      return NextResponse.redirect(`${origin}/ujian`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=autentikasi`);
}
