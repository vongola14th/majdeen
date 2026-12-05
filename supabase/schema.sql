-- ==============================================================================
-- SKEMA BASIS DATA ARKANACBT (SUPABASE POSTGRESQL + RLS)
-- Tempelkan seluruh isi berkas ini di Supabase Dashboard -> SQL Editor -> Run.
-- ==============================================================================

-- Ekstensi UUID
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==============================================================================
-- 1. TABEL PENGGUNA, PERAN, DAN PENUGASAN EMAIL
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.profil (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text UNIQUE NOT NULL,
  nama_lengkap text,
  nomor_whatsapp text,
  peran text NOT NULL DEFAULT 'peserta' CHECK (peran IN ('admin', 'editor_soal', 'peserta')),
  profil_lengkap boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.penugasan_peran_email (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE NOT NULL,
  peran text NOT NULL CHECK (peran IN ('admin', 'editor_soal')),
  nama_awal text,
  ditugaskan_oleh uuid REFERENCES public.profil(id) ON DELETE SET NULL,
  sudah_terpakai boolean NOT NULL DEFAULT false,
  terpakai_pada timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.log_perubahan_peran (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pengubah_id uuid REFERENCES public.profil(id) ON DELETE SET NULL,
  target_id uuid REFERENCES public.profil(id) ON DELETE SET NULL,
  target_email text NOT NULL,
  peran_lama text,
  peran_baru text NOT NULL,
  keterangan text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ==============================================================================
-- 2. TABEL PENGATURAN SITUS DAN LANDING PAGE BAWAAN
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.pengaturan_situs (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  nama_situs text NOT NULL DEFAULT 'ArkanaCBT',
  logo_url text,
  teks_sambutan text DEFAULT 'Selamat datang di sistem ulangan online ArkanaCBT.',
  nilai_kelulusan_bawaan integer NOT NULL DEFAULT 70 CHECK (nilai_kelulusan_bawaan BETWEEN 0 AND 100),
  batas_pelanggaran_bawaan integer NOT NULL DEFAULT 3 CHECK (batas_pelanggaran_bawaan >= 1),
  maks_percobaan_bawaan integer DEFAULT 1,
  grade_mumtaz_min integer DEFAULT 90,
  grade_jayyid_jiddan_min integer DEFAULT 75,
  grade_jayyid_min integer DEFAULT 60,
  leaderboard_publik boolean NOT NULL DEFAULT false,
  mode_beranda text NOT NULL DEFAULT 'landing_page' CHECK (mode_beranda IN ('landing_page', 'langsung_login')),
  sumber_landing text NOT NULL DEFAULT 'bawaan' CHECK (sumber_landing IN ('bawaan', 'folder_khusus')),
  hero_judul text NOT NULL DEFAULT 'Ujian Online Modern, Jelas, dan Mudah Diakses',
  hero_deskripsi text NOT NULL DEFAULT 'Kerjakan latihan dan ulangan pilihan ganda secara online dengan nyaman dari handphone maupun laptop.',
  hero_teks_tombol text NOT NULL DEFAULT 'Mulai Sekarang',
  hero_gambar_url text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.pengaturan_situs (id) VALUES (1)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.landing_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kode text UNIQUE NOT NULL,
  judul text NOT NULL,
  deskripsi text,
  konten_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  gambar_url text,
  urutan integer NOT NULL DEFAULT 0,
  aktif boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.landing_sections (kode, judul, deskripsi, konten_json, urutan, aktif)
VALUES
  (
    'fitur',
    'Keunggulan Sistem',
    'Dirancang khusus agar nyaman dikerjakan melalui handphone maupun komputer.',
    '{"items":[{"judul":"Nyaman di Handphone","deskripsi":"Tampilan kartu jawaban besar dan mudah diketuk tanpa perlu zoom."},{"judul":"Penilaian Otomatis & Cepat","deskripsi":"Nilai dan status kelulusan langsung tampil setelah ujian selesai."},{"judul":"Sertifikat Digital Resmi","deskripsi":"Unduh sertifikat PDF & PNG lengkap dengan kode QR verifikasi."}]}'::jsonb,
    1,
    true
  ),
  (
    'cara_ikut',
    'Cara Mengikuti Ujian',
    'Ikuti tiga langkah mudah berikut untuk mulai mengerjakan.',
    '{"items":[{"langkah":"1","judul":"Masuk atau Daftar","deskripsi":"Gunakan email & kata sandi atau akun Google Anda."},{"langkah":"2","judul":"Lengkapi Profil","deskripsi":"Isi nama lengkap dan nomor WhatsApp aktif Anda."},{"langkah":"3","judul":"Kerjakan Ujian","deskripsi":"Baca petunjuk, setujui aturan, dan kerjakan soal sebelum waktu habis."}]}'::jsonb,
    2,
    true
  ),
  (
    'daftar_ujian',
    'Daftar Ujian Tersedia',
    'Ujian yang sedang dibuka dan dapat diikuti peserta.',
    '{}'::jsonb,
    3,
    true
  ),
  (
    'leaderboard',
    'Papan Peringkat',
    'Peringkat peserta terbaik berdasarkan nilai percobaan terakhir dan rata-rata.',
    '{}'::jsonb,
    4,
    true
  ),
  (
    'faq',
    'Pertanyaan Umum',
    'Jawaban untuk hal-hal yang sering ditanyakan peserta.',
    '{"items":[{"tanya":"Apakah bisa mengerjakan lewat HP?","jawab":"Ya. Seluruh halaman peserta dirancang khusus agar nyaman dibuka dan diketuk di layar handphone."},{"tanya":"Bagaimana jika koneksi terputus sebentar?","jawab":"Jawaban Anda tersimpan otomatis setiap kali memilih opsi. Anda dapat melanjutkan selama waktu ujian masih tersisa."}]}'::jsonb,
    5,
    true
  ),
  (
    'footer',
    'Footer Situs',
    'Hak cipta dan informasi penyelenggara.',
    '{"teks":"Sistem Ulangan Online Terpadu"}'::jsonb,
    6,
    true
  )
ON CONFLICT (kode) DO NOTHING;

-- ==============================================================================
-- 3. TABEL UJIAN, BANK SOAL, PERCOBAAN, JAWABAN, DAN PELANGGARAN
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.ujian (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  judul text NOT NULL,
  deskripsi text,
  petunjuk text,
  jumlah_soal_tampil integer NOT NULL DEFAULT 20 CHECK (jumlah_soal_tampil BETWEEN 1 AND 200),
  timer_aktif boolean NOT NULL DEFAULT true,
  durasi_menit integer NOT NULL DEFAULT 60 CHECK (durasi_menit >= 1),
  nilai_kelulusan integer NOT NULL DEFAULT 70 CHECK (nilai_kelulusan BETWEEN 0 AND 100),
  acak_soal boolean NOT NULL DEFAULT true,
  acak_pilihan boolean NOT NULL DEFAULT true,
  maks_percobaan integer CHECK (maks_percobaan IS NULL OR maks_percobaan >= 1),
  mode_jadwal text NOT NULL DEFAULT 'dadakan' CHECK (mode_jadwal IN ('dadakan', 'terjadwal', 'berulang')),
  jadwal_mulai timestamptz,
  jadwal_selesai timestamptz,
  tampilkan_pembahasan text NOT NULL DEFAULT 'setelah_ditutup' CHECK (tampilkan_pembahasan IN ('tidak_pernah', 'setelah_ditutup', 'langsung')),
  batas_pelanggaran integer NOT NULL DEFAULT 3 CHECK (batas_pelanggaran >= 1),
  status text NOT NULL DEFAULT 'draf' CHECK (status IN ('draf', 'terbit', 'ditutup', 'arsip')),
  dibuat_oleh uuid REFERENCES public.profil(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.soal (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ujian_id uuid NOT NULL REFERENCES public.ujian(id) ON DELETE CASCADE,
  kategori text,
  status text NOT NULL DEFAULT 'aktif' CHECK (status IN ('draf', 'aktif', 'arsip')),
  pertanyaan_html text NOT NULL DEFAULT '',
  pertanyaan_dir text NOT NULL DEFAULT 'ltr' CHECK (pertanyaan_dir IN ('ltr', 'rtl', 'auto')),
  gambar_soal_url text,
  youtube_video_id text,
  pilihan_a_html text NOT NULL DEFAULT '',
  pilihan_a_dir text NOT NULL DEFAULT 'ltr' CHECK (pilihan_a_dir IN ('ltr', 'rtl', 'auto')),
  pilihan_a_gambar_url text,
  pilihan_b_html text NOT NULL DEFAULT '',
  pilihan_b_dir text NOT NULL DEFAULT 'ltr' CHECK (pilihan_b_dir IN ('ltr', 'rtl', 'auto')),
  pilihan_b_gambar_url text,
  pilihan_c_html text NOT NULL DEFAULT '',
  pilihan_c_dir text NOT NULL DEFAULT 'ltr' CHECK (pilihan_c_dir IN ('ltr', 'rtl', 'auto')),
  pilihan_c_gambar_url text,
  pilihan_d_html text NOT NULL DEFAULT '',
  pilihan_d_dir text NOT NULL DEFAULT 'ltr' CHECK (pilihan_d_dir IN ('ltr', 'rtl', 'auto')),
  pilihan_d_gambar_url text,
  kunci_jawaban text NOT NULL CHECK (kunci_jawaban IN ('A', 'B', 'C', 'D')),
  pembahasan_html text,
  pembahasan_dir text NOT NULL DEFAULT 'ltr' CHECK (pembahasan_dir IN ('ltr', 'rtl', 'auto')),
  pembahasan_gambar_url text,
  dihapus boolean NOT NULL DEFAULT false,
  dibuat_oleh uuid REFERENCES public.profil(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_soal_ujian_status ON public.soal(ujian_id, status, dihapus);

CREATE TABLE IF NOT EXISTS public.percobaan_ujian (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ujian_id uuid NOT NULL REFERENCES public.ujian(id) ON DELETE CASCADE,
  peserta_id uuid NOT NULL REFERENCES public.profil(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'berlangsung' CHECK (status IN ('berlangsung', 'selesai', 'auto_submit_waktu', 'auto_submit_pelanggaran', 'dianulir')),
  urutan_soal_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  waktu_mulai timestamptz NOT NULL DEFAULT now(),
  batas_waktu timestamptz,
  waktu_selesai timestamptz,
  durasi_detik integer,
  jumlah_benar integer DEFAULT 0,
  total_soal integer DEFAULT 0,
  nilai numeric(5,2) DEFAULT 0,
  lulus boolean DEFAULT false,
  grade text CHECK (grade IS NULL OR grade IN ('mumtaz', 'jayyid_jiddan', 'jayyid')),
  jumlah_pelanggaran integer NOT NULL DEFAULT 0,
  alasan_anulir text,
  dianulir_oleh uuid REFERENCES public.profil(id) ON DELETE SET NULL,
  dianulir_pada timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_percobaan_peserta_ujian ON public.percobaan_ujian(peserta_id, ujian_id);
CREATE INDEX IF NOT EXISTS idx_percobaan_waktu_selesai ON public.percobaan_ujian(waktu_selesai DESC);

CREATE TABLE IF NOT EXISTS public.jawaban_peserta (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  percobaan_id uuid NOT NULL REFERENCES public.percobaan_ujian(id) ON DELETE CASCADE,
  soal_id uuid NOT NULL REFERENCES public.soal(id) ON DELETE CASCADE,
  jawaban_dipilih text CHECK (jawaban_dipilih IN ('A', 'B', 'C', 'D')),
  ragu_ragu boolean NOT NULL DEFAULT false,
  benar boolean,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(percobaan_id, soal_id)
);

CREATE TABLE IF NOT EXISTS public.log_pelanggaran (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  percobaan_id uuid NOT NULL REFERENCES public.percobaan_ujian(id) ON DELETE CASCADE,
  jenis text NOT NULL,
  keterangan text,
  terjadi_pada timestamptz NOT NULL DEFAULT now()
);

-- ==============================================================================
-- 4. TABEL SERTIFIKAT, TEMPLATE CANVAS, DAN FONT KUSTOM
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.template_sertifikat (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nama text NOT NULL,
  adalah_bawaan boolean NOT NULL DEFAULT false,
  aktif boolean NOT NULL DEFAULT false,
  latar_path text,
  lebar_asli integer NOT NULL DEFAULT 2480,
  tinggi_asli integer NOT NULL DEFAULT 1754,
  elemen_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.font_template_sertifikat (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id uuid NOT NULL REFERENCES public.template_sertifikat(id) ON DELETE CASCADE,
  nama_tampilan text NOT NULL,
  family text NOT NULL,
  gaya text NOT NULL DEFAULT 'normal',
  berat text NOT NULL DEFAULT '400',
  format text NOT NULL CHECK (format IN ('ttf', 'otf', 'woff2')),
  ukuran_byte integer NOT NULL CHECK (ukuran_byte > 0 AND ukuran_byte <= 2097152),
  storage_path text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.sertifikat (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kode_verifikasi text UNIQUE NOT NULL,
  percobaan_id uuid UNIQUE NOT NULL REFERENCES public.percobaan_ujian(id) ON DELETE CASCADE,
  peserta_id uuid NOT NULL REFERENCES public.profil(id) ON DELETE CASCADE,
  ujian_id uuid NOT NULL REFERENCES public.ujian(id) ON DELETE CASCADE,
  template_id uuid REFERENCES public.template_sertifikat(id) ON DELETE SET NULL,
  snapshot_data_json jsonb NOT NULL,
  snapshot_template_json jsonb NOT NULL,
  status text NOT NULL DEFAULT 'valid' CHECK (status IN ('valid', 'dibatalkan')),
  terbit_pada timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.log_kesalahan_render (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sertifikat_id uuid REFERENCES public.sertifikat(id) ON DELETE SET NULL,
  percobaan_id uuid REFERENCES public.percobaan_ujian(id) ON DELETE SET NULL,
  pesan text NOT NULL,
  detail text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ==============================================================================
-- 5. FUNGSI PEMBANTU & TRIGGER
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT peran FROM public.profil WHERE id = auth.uid();
$$;

-- Trigger updated_at
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['profil', 'pengaturan_situs', 'landing_sections', 'ujian', 'soal', 'jawaban_peserta', 'template_sertifikat']
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%s_updated_at ON public.%s;', t, t);
    EXECUTE format('CREATE TRIGGER trg_%s_updated_at BEFORE UPDATE ON public.%s FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();', t, t);
  END LOOP;
END;
$$;

-- ==============================================================================
-- 6. ROW LEVEL SECURITY (RLS)
-- ==============================================================================

ALTER TABLE public.profil ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.penugasan_peran_email ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.log_perubahan_peran ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pengaturan_situs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.landing_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ujian ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.soal ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.percobaan_ujian ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jawaban_peserta ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.log_pelanggaran ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.template_sertifikat ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.font_template_sertifikat ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sertifikat ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.log_kesalahan_render ENABLE ROW LEVEL SECURITY;

-- PROFIL
DROP POLICY IF EXISTS "Profil: baca milik sendiri atau admin" ON public.profil;
CREATE POLICY "Profil: baca milik sendiri atau admin"
  ON public.profil FOR SELECT
  USING (id = auth.uid() OR public.get_my_role() = 'admin');

DROP POLICY IF EXISTS "Profil: update nama dan whatsapp milik sendiri" ON public.profil;
CREATE POLICY "Profil: update nama dan whatsapp milik sendiri"
  ON public.profil FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid() AND peran = (SELECT peran FROM public.profil WHERE id = auth.uid()));

-- PENUGASAN PERAN & LOG PERUBAHAN PERAN (Hanya Admin)
DROP POLICY IF EXISTS "Penugasan peran: hanya admin" ON public.penugasan_peran_email;
CREATE POLICY "Penugasan peran: hanya admin"
  ON public.penugasan_peran_email FOR ALL
  USING (public.get_my_role() = 'admin')
  WITH CHECK (public.get_my_role() = 'admin');

DROP POLICY IF EXISTS "Log perubahan peran: hanya admin" ON public.log_perubahan_peran;
CREATE POLICY "Log perubahan peran: hanya admin"
  ON public.log_perubahan_peran FOR SELECT
  USING (public.get_my_role() = 'admin');

-- PENGATURAN SITUS & LANDING SECTIONS (Publik baca, hanya Admin ubah)
DROP POLICY IF EXISTS "Pengaturan situs: baca publik" ON public.pengaturan_situs;
CREATE POLICY "Pengaturan situs: baca publik"
  ON public.pengaturan_situs FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Pengaturan situs: ubah hanya admin" ON public.pengaturan_situs;
CREATE POLICY "Pengaturan situs: ubah hanya admin"
  ON public.pengaturan_situs FOR ALL
  USING (public.get_my_role() = 'admin')
  WITH CHECK (public.get_my_role() = 'admin');

DROP POLICY IF EXISTS "Landing sections: baca publik" ON public.landing_sections;
CREATE POLICY "Landing sections: baca publik"
  ON public.landing_sections FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Landing sections: ubah hanya admin" ON public.landing_sections;
CREATE POLICY "Landing sections: ubah hanya admin"
  ON public.landing_sections FOR ALL
  USING (public.get_my_role() = 'admin')
  WITH CHECK (public.get_my_role() = 'admin');

-- UJIAN (Admin & Editor Soal kelola; Peserta baca ujian terbit)
DROP POLICY IF EXISTS "Ujian: admin dan editor kelola" ON public.ujian;
CREATE POLICY "Ujian: admin dan editor kelola"
  ON public.ujian FOR ALL
  USING (public.get_my_role() IN ('admin', 'editor_soal'))
  WITH CHECK (public.get_my_role() IN ('admin', 'editor_soal'));

DROP POLICY IF EXISTS "Ujian: peserta baca ujian terbit" ON public.ujian;
CREATE POLICY "Ujian: peserta baca ujian terbit"
  ON public.ujian FOR SELECT
  USING (status = 'terbit');

-- SOAL (KHUSUS Admin & Editor Soal; Peserta DILARANG akses langsung agar kunci_jawaban aman)
DROP POLICY IF EXISTS "Soal: hanya admin dan editor_soal" ON public.soal;
CREATE POLICY "Soal: hanya admin dan editor_soal"
  ON public.soal FOR ALL
  USING (public.get_my_role() IN ('admin', 'editor_soal'))
  WITH CHECK (public.get_my_role() IN ('admin', 'editor_soal'));

-- PERCOBAAN UJIAN (Peserta baca milik sendiri; Admin baca semua)
DROP POLICY IF EXISTS "Percobaan: peserta baca milik sendiri atau admin" ON public.percobaan_ujian;
CREATE POLICY "Percobaan: peserta baca milik sendiri atau admin"
  ON public.percobaan_ujian FOR SELECT
  USING (peserta_id = auth.uid() OR public.get_my_role() = 'admin');

-- JAWABAN PESERTA (Peserta baca milik sendiri; Admin baca semua)
DROP POLICY IF EXISTS "Jawaban: peserta baca milik sendiri atau admin" ON public.jawaban_peserta;
CREATE POLICY "Jawaban: peserta baca milik sendiri atau admin"
  ON public.jawaban_peserta FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.percobaan_ujian p
      WHERE p.id = percobaan_id AND (p.peserta_id = auth.uid() OR public.get_my_role() = 'admin')
    )
  );

-- LOG PELANGGARAN (Hanya Admin baca; tulis lewat server service_role)
DROP POLICY IF EXISTS "Log pelanggaran: hanya admin baca" ON public.log_pelanggaran;
CREATE POLICY "Log pelanggaran: hanya admin baca"
  ON public.log_pelanggaran FOR SELECT
  USING (public.get_my_role() = 'admin');

-- TEMPLATE SERTIFIKAT & FONT (Hanya Admin)
DROP POLICY IF EXISTS "Template sertifikat: hanya admin" ON public.template_sertifikat;
CREATE POLICY "Template sertifikat: hanya admin"
  ON public.template_sertifikat FOR ALL
  USING (public.get_my_role() = 'admin')
  WITH CHECK (public.get_my_role() = 'admin');

DROP POLICY IF EXISTS "Font template sertifikat: hanya admin" ON public.font_template_sertifikat;
CREATE POLICY "Font template sertifikat: hanya admin"
  ON public.font_template_sertifikat FOR ALL
  USING (public.get_my_role() = 'admin')
  WITH CHECK (public.get_my_role() = 'admin');

-- SERTIFIKAT (Peserta baca miliknya, Admin baca semua; verifikasi publik lewat server)
DROP POLICY IF EXISTS "Sertifikat: peserta baca milik sendiri atau admin" ON public.sertifikat;
CREATE POLICY "Sertifikat: peserta baca milik sendiri atau admin"
  ON public.sertifikat FOR SELECT
  USING (peserta_id = auth.uid() OR public.get_my_role() = 'admin');

-- LOG KESALAHAN RENDER (Hanya Admin)
DROP POLICY IF EXISTS "Log kesalahan render: hanya admin" ON public.log_kesalahan_render;
CREATE POLICY "Log kesalahan render: hanya admin"
  ON public.log_kesalahan_render FOR SELECT
  USING (public.get_my_role() = 'admin');

-- ==============================================================================
-- 7. STORAGE BUCKETS
-- ==============================================================================

INSERT INTO storage.buckets (id, name, public)
VALUES
  ('media-soal', 'media-soal', true),
  ('aset-situs', 'aset-situs', true),
  ('template-sertifikat', 'template-sertifikat', false)
ON CONFLICT (id) DO NOTHING;

-- Kebijakan Storage: media-soal & aset-situs publik untuk baca, staf untuk unggah
DROP POLICY IF EXISTS "Media soal: baca publik" ON storage.objects;
CREATE POLICY "Media soal: baca publik"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'media-soal');

DROP POLICY IF EXISTS "Media soal: staf kelola" ON storage.objects;
CREATE POLICY "Media soal: staf kelola"
  ON storage.objects FOR ALL
  USING (bucket_id = 'media-soal' AND public.get_my_role() IN ('admin', 'editor_soal'))
  WITH CHECK (bucket_id = 'media-soal' AND public.get_my_role() IN ('admin', 'editor_soal'));

DROP POLICY IF EXISTS "Aset situs: baca publik" ON storage.objects;
CREATE POLICY "Aset situs: baca publik"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'aset-situs');

DROP POLICY IF EXISTS "Aset situs: admin kelola" ON storage.objects;
CREATE POLICY "Aset situs: admin kelola"
  ON storage.objects FOR ALL
  USING (bucket_id = 'aset-situs' AND public.get_my_role() = 'admin')
  WITH CHECK (bucket_id = 'aset-situs' AND public.get_my_role() = 'admin');

-- Bucket template-sertifikat TIDAK publik: hanya admin / server (service_role)
DROP POLICY IF EXISTS "Template sertifikat storage: hanya admin" ON storage.objects;
CREATE POLICY "Template sertifikat storage: hanya admin"
  ON storage.objects FOR ALL
  USING (bucket_id = 'template-sertifikat' AND public.get_my_role() = 'admin')
  WITH CHECK (bucket_id = 'template-sertifikat' AND public.get_my_role() = 'admin');

-- ==============================================================================
-- 6. HAK AKSES PERAN POSTGREST (Wajib agar API Supabase dapat membaca tabel)
-- ==============================================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO anon, authenticated, service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON ROUTINES TO anon, authenticated, service_role;

