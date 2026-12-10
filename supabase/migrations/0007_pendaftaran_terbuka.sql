-- Tambah pengaturan buka/tutup pendaftaran akun baru (blokir login akun belum terdaftar)

ALTER TABLE public.pengaturan_situs
  ADD COLUMN IF NOT EXISTS pendaftaran_terbuka boolean NOT NULL DEFAULT true;
