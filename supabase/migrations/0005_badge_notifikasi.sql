-- Tambah kolom badge_url opsional untuk ikon kecil (badge) Push Notifikasi Android

ALTER TABLE public.pengaturan_situs
  ADD COLUMN IF NOT EXISTS badge_url text;
