"use client";

import { createBrowserClient } from "@supabase/ssr";

/**
 * Klien Supabase untuk sisi browser (Client Components).
 * Menggunakan anon key publik dan mematuhi Row Level Security (RLS).
 */
export function buatKlienSupabaseBrowser() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const supabaseKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)!;

  return createBrowserClient(supabaseUrl, supabaseKey);
}
