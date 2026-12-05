import { createClient } from "@supabase/supabase-js";

/**
 * Klien Supabase dengan hak layanan penuh (service_role).
 * HANYA BOLEH digunakan di sisi server (Route Handler / Server Action / Server Component).
 * JANGAN PERNAH mengimpor berkas ini di Client Component.
 */
export function buatKlienSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      "Variabel lingkungan NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY (atau SUPABASE_SECRET_KEY) wajib diisi."
    );
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
