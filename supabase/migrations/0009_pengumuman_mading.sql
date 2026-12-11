-- Tambah tabel pengumuman untuk Mading, Slideshow, Popup Carousel, dan Pengingat Kegiatan H-n

CREATE TABLE IF NOT EXISTS public.pengumuman (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tipe text NOT NULL DEFAULT 'biasa'
    CHECK (tipe IN ('biasa', 'kegiatan')),
  kategori text NOT NULL DEFAULT 'himbauan'
    CHECK (kategori IN ('kajian', 'himbauan', 'berita', 'penting')),
  judul text NOT NULL,
  isi_html text NOT NULL,
  isi_ringkas text NOT NULL DEFAULT '',
  gambar_url text,
  gambar_path text,
  tautan_label text,
  tautan_url text,
  waktu_kegiatan timestamptz,
  lokasi_kegiatan text,
  pengingat_aktif boolean NOT NULL DEFAULT false,
  pengingat_hari_sebelum integer[] NOT NULL DEFAULT '{}'::integer[],
  terakhir_pengingat_tanggal date,
  disematkan boolean NOT NULL DEFAULT false,
  tampilkan_popup boolean NOT NULL DEFAULT false,
  frekuensi_popup text NOT NULL DEFAULT 'sekali'
    CHECK (frekuensi_popup IN ('sekali', 'harian', 'selalu')),
  aktif boolean NOT NULL DEFAULT true,
  mulai_tayang timestamptz NOT NULL DEFAULT now(),
  berakhir_pada timestamptz,
  dibuat_oleh uuid REFERENCES public.profil(id) ON DELETE SET NULL,
  diubah_oleh uuid REFERENCES public.profil(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pengumuman_aktif_tayang
  ON public.pengumuman (aktif, disematkan DESC, mulai_tayang DESC);

CREATE INDEX IF NOT EXISTS idx_pengumuman_cron_kegiatan
  ON public.pengumuman (aktif, tipe, pengingat_aktif, waktu_kegiatan)
  WHERE aktif = true AND tipe = 'kegiatan' AND pengingat_aktif = true;

ALTER TABLE public.pengumuman ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.pengumuman FROM anon, authenticated;
GRANT ALL ON TABLE public.pengumuman TO service_role;
