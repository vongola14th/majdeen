-- Migrasi Tambahan: Halaman Member, Grade Arab, Default Maksimal Percobaan
-- Berkas: supabase/migrasi-fase-8.sql

-- 1. Tambah kolom ke tabel pengaturan_situs
ALTER TABLE IF EXISTS public.pengaturan_situs 
ADD COLUMN IF NOT EXISTS maks_percobaan_bawaan integer DEFAULT 1,
ADD COLUMN IF NOT EXISTS grade_mumtaz_min integer DEFAULT 90,
ADD COLUMN IF NOT EXISTS grade_jayyid_jiddan_min integer DEFAULT 75;

-- Update baris id = 1 jika nilainya masih null
UPDATE public.pengaturan_situs
SET 
  maks_percobaan_bawaan = COALESCE(maks_percobaan_bawaan, 1),
  grade_mumtaz_min = COALESCE(grade_mumtaz_min, 90),
  grade_jayyid_jiddan_min = COALESCE(grade_jayyid_jiddan_min, 75)
WHERE id = 1;

-- 2. Tambah kolom grade ke tabel percobaan_ujian
ALTER TABLE IF EXISTS public.percobaan_ujian 
ADD COLUMN IF NOT EXISTS grade text CHECK (grade IS NULL OR grade IN ('mumtaz', 'jayyid_jiddan', 'jayyid'));

-- 3. Pastikan izin schema tetap terbuka untuk PostgREST
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
