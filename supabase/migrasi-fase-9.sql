-- ==============================================================================
-- MIGRASI FASE 9: PENGATURAN AMBANG NILAI JAYYID & PENYEMPURNAAN GRADE
-- ==============================================================================

-- 1. Tambah kolom grade_jayyid_min pada tabel pengaturan_situs jika belum ada
ALTER TABLE public.pengaturan_situs
ADD COLUMN IF NOT EXISTS grade_jayyid_min integer DEFAULT 60;

-- 2. Berikan nilai default jika ada baris yang bernilai NULL
UPDATE public.pengaturan_situs
SET grade_jayyid_min = 60
WHERE grade_jayyid_min IS NULL;

-- 3. Pastikan izin akses tabel sinkron
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
