-- Tambah pengaturan pengingat sebelum ujian terjadwal dimulai & pelacakan ping cron 5 menit

ALTER TABLE public.pengaturan_situs
  ADD COLUMN IF NOT EXISTS notif_sebelum_mulai_aktif boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS notif_sebelum_mulai_menit integer NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS cron_terakhir_ping timestamptz;

ALTER TABLE public.ujian
  ADD COLUMN IF NOT EXISTS notif_sebelum_mulai_terkirim boolean NOT NULL DEFAULT false;
