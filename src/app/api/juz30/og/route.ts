import type { NextRequest } from "next/server";
import { buatGambarOgJuz30 } from "@/lib/juz30/og-gambar";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  return buatGambarOgJuz30(searchParams);
}
