-- ==============================================================================
-- MIGRASI INSTALLER 1-KLIK, TABEL RAHASIA SISTEM (VAPID), & SCHEMA MIGRATIONS
-- Bersifat idempoten dan aman dijalankan ulang.
-- ==============================================================================

-- 1. Tabel rahasia sistem (HANYA bisa diakses server service_role, terkunci total dari anon/authenticated)
CREATE TABLE IF NOT EXISTS public.rahasia_sistem (
  kunci text PRIMARY KEY,
  nilai text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.rahasia_sistem ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.rahasia_sistem FROM anon, authenticated;
GRANT ALL ON TABLE public.rahasia_sistem TO service_role;

-- 2. Tabel pelacak versi migrasi skema
CREATE TABLE IF NOT EXISTS public.schema_migrations (
  versi text PRIMARY KEY,
  deskripsi text,
  dijalankan_pada timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.schema_migrations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.schema_migrations FROM anon, authenticated;
GRANT ALL ON TABLE public.schema_migrations TO service_role;

-- 3. Kolom status instalasi & VAPID public key pada pengaturan_situs
ALTER TABLE public.pengaturan_situs
  ADD COLUMN IF NOT EXISTS sudah_terinstal boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS status_instalasi text NOT NULL DEFAULT 'belum',
  ADD COLUMN IF NOT EXISTS instalasi_berjalan_sejak timestamptz,
  ADD COLUMN IF NOT EXISTS vapid_public_key text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'pengaturan_situs_status_instalasi_check'
  ) THEN
    ALTER TABLE public.pengaturan_situs
      ADD CONSTRAINT pengaturan_situs_status_instalasi_check
      CHECK (status_instalasi IN ('belum', 'berjalan', 'selesai'));
  END IF;
END;
$$;

-- 4. Backfill instalasi lama yang sudah memiliki admin aktif agar tidak terkena loop /install
UPDATE public.pengaturan_situs
SET
  sudah_terinstal = true,
  status_instalasi = 'selesai'
WHERE id = 1
  AND EXISTS (SELECT 1 FROM public.profil WHERE peran = 'admin');

-- 5. Catat versi skema dasar
INSERT INTO public.schema_migrations (versi, deskripsi)
VALUES ('0001_skema_awal', 'Skema dasar ArkanaCBT + Fase 8, 9, 10 + Installer & Rahasia Sistem')
ON CONFLICT (versi) DO NOTHING;

-- 6. Muat ulang schema cache PostgREST agar tabel & kolom baru langsung dikenali
NOTIFY pgrst, 'reload schema';
