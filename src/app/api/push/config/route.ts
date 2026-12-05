import { NextResponse } from "next/server";
import { ambilVapidPublicKey } from "@/lib/push";

export const dynamic = "force-dynamic";

export async function GET() {
  const vapidPublicKey = await ambilVapidPublicKey();
  return NextResponse.json({ vapidPublicKey });
}
