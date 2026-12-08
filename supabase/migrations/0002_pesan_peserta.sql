-- Tambah fitur pesan peserta pasca-ujian, mode anonim, balasan admin, dan tombol Tanya Ustadz

ALTER TABLE public.ujian
  ADD COLUMN IF NOT EXISTS aktif_pesan_peserta boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS prompt_pesan_peserta text;

ALTER TABLE public.percobaan_ujian
  ADD COLUMN IF NOT EXISTS pesan_dilewati boolean NOT NULL DEFAULT false;

ALTER TABLE public.pengaturan_situs
  ADD COLUMN IF NOT EXISTS tanya_ustadz_aktif boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.pesan_peserta (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ujian_id uuid REFERENCES public.ujian(id) ON DELETE SET NULL,
  percobaan_id uuid REFERENCES public.percobaan_ujian(id) ON DELETE SET NULL,
  peserta_id uuid REFERENCES public.profil(id) ON DELETE SET NULL,
  sumber text NOT NULL DEFAULT 'pasca_ujian' CHECK (sumber IN ('pasca_ujian', 'tanya_ustadz')),
  kategori text NOT NULL CHECK (kategori IN ('pertanyaan', 'kritik_saran')),
  isi text NOT NULL CHECK (char_length(trim(isi)) BETWEEN 1 AND 1000),
  anonim boolean NOT NULL DEFAULT false,
  status_baca text NOT NULL DEFAULT 'belum_dibaca' CHECK (status_baca IN ('belum_dibaca', 'sudah_dibaca', 'selesai')),
  balasan text CHECK (balasan IS NULL OR char_length(trim(balasan)) BETWEEN 1 AND 2000),
  dibalas_oleh uuid REFERENCES public.profil(id) ON DELETE SET NULL,
  dibalas_pada timestamptz,
  judul_ujian_snapshot text,
  nama_peserta_snapshot text,
  nilai_snapshot numeric(5,2),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pesan_peserta_percobaan_kategori_uniq UNIQUE (percobaan_id, kategori)
);

CREATE INDEX IF NOT EXISTS idx_pesan_peserta_status_baca
  ON public.pesan_peserta (status_baca, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_pesan_peserta_percobaan
  ON public.pesan_peserta (percobaan_id);

CREATE INDEX IF NOT EXISTS idx_pesan_peserta_peserta
  ON public.pesan_peserta (peserta_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_pesan_peserta_sumber
  ON public.pesan_peserta (sumber, created_at DESC);

ALTER TABLE public.pesan_peserta ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.pesan_peserta FROM anon, authenticated;
GRANT ALL ON TABLE public.pesan_peserta TO service_role;
