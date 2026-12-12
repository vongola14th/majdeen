-- Menambahkan saklar aktif_sertifikat (ON/OFF) per paket ujian
-- Ujian lama yang sudah ada tetap ON (true), sedangkan ujian baru bawaannya OFF (false).

ALTER TABLE public.ujian
  ADD COLUMN IF NOT EXISTS aktif_sertifikat boolean NOT NULL DEFAULT true;

ALTER TABLE public.ujian
  ALTER COLUMN aktif_sertifikat SET DEFAULT false;
