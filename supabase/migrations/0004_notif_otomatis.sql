-- Pengaturan lanjutan push notifikasi otomatis (pengingat harian & pembahasan terbuka)

ALTER TABLE public.pengaturan_situs
  ADD COLUMN IF NOT EXISTS notif_pengingat_aktif boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS notif_pengingat_jam integer NOT NULL DEFAULT 8,
  ADD COLUMN IF NOT EXISTS notif_pengingat_interval_hari integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS notif_pengingat_maks_hari integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS notif_pengingat_judul text NOT NULL DEFAULT '⏰ Pengingat: {judul}',
  ADD COLUMN IF NOT EXISTS notif_pengingat_isi text NOT NULL DEFAULT 'Anda belum mengerjakan ujian ini ({jumlah} soal). Yuk kerjakan sebelum ditutup!',
  ADD COLUMN IF NOT EXISTS notif_pembahasan_aktif boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS notif_pembahasan_judul text NOT NULL DEFAULT '📖 Pembahasan Dibuka: {judul}',
  ADD COLUMN IF NOT EXISTS notif_pembahasan_isi text NOT NULL DEFAULT 'Ujian telah ditutup. Cek nilai & pelajari pembahasan lengkapnya sekarang!';

ALTER TABLE public.ujian
  ADD COLUMN IF NOT EXISTS terakhir_pengingat_pada timestamptz,
  ADD COLUMN IF NOT EXISTS jumlah_pengingat_terkirim integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS notif_pembahasan_terkirim boolean NOT NULL DEFAULT false;
