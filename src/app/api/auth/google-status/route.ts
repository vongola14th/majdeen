import { NextResponse } from "next/server";
import { cekGoogleAuthAktif } from "@/lib/google-auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const googleAktif = await cekGoogleAuthAktif();
  return NextResponse.json({ googleAktif });
}
