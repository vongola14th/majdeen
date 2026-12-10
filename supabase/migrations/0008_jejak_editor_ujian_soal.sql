-- Tambah kolom diubah_oleh pada tabel ujian dan soal untuk melacak editor terakhir

ALTER TABLE public.ujian
  ADD COLUMN IF NOT EXISTS diubah_oleh uuid REFERENCES public.profil(id) ON DELETE SET NULL;

ALTER TABLE public.soal
  ADD COLUMN IF NOT EXISTS diubah_oleh uuid REFERENCES public.profil(id) ON DELETE SET NULL;
