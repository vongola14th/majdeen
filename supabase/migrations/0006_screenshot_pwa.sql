-- Tambah kolom screenshot pratinjau Richer PWA Install UI (Mobile & Desktop) opsional

ALTER TABLE public.pengaturan_situs
  ADD COLUMN IF NOT EXISTS pwa_screenshot_mobile_url text,
  ADD COLUMN IF NOT EXISTS pwa_screenshot_desktop_url text;
