-- Bagian 2D: Saklar Tanya Ustadz per materi + Catatan gaya Notes dengan penanda menit opsional dan format HTML

ALTER TABLE public.materi
  ADD COLUMN IF NOT EXISTS tanya_ustadz_aktif boolean NOT NULL DEFAULT false;

ALTER TABLE public.catatan_materi
  ALTER COLUMN detik DROP NOT NULL,
  ALTER COLUMN detik DROP DEFAULT;

ALTER TABLE public.catatan_materi
  ADD COLUMN IF NOT EXISTS format text NOT NULL DEFAULT 'teks'
  CHECK (format IN ('teks', 'html'));

ALTER TABLE public.catatan_materi
  DROP CONSTRAINT IF EXISTS catatan_materi_isi_valid_check;

ALTER TABLE public.catatan_materi
  ADD CONSTRAINT catatan_materi_isi_valid_check CHECK (
    (jenis = 'bookmark' AND (isi IS NULL OR char_length(trim(isi)) BETWEEN 1 AND 200)) OR
    (jenis = 'catatan' AND isi IS NOT NULL AND char_length(trim(isi)) BETWEEN 1 AND 20000)
  );
