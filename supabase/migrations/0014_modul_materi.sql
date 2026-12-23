-- Tambah modul materi, kelas tertutup, jalur bertingkat, progres atomik anti-fraud, catatan, dan isolasi ujian_materi

-- 1. Kelas
CREATE TABLE IF NOT EXISTS public.kelas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  judul text NOT NULL CHECK (char_length(trim(judul)) BETWEEN 1 AND 200),
  deskripsi text,
  sampul_url text,
  urutan integer NOT NULL DEFAULT 0,
  mode_akses text NOT NULL DEFAULT 'publik' CHECK (mode_akses IN ('publik', 'tertutup')),
  kode_gabung text UNIQUE CHECK (kode_gabung IS NULL OR kode_gabung ~ '^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$'),
  mode_alur text NOT NULL DEFAULT 'bebas' CHECK (mode_alur IN ('bebas', 'bertingkat')),
  cek_hadir_menit integer CHECK (cek_hadir_menit IS NULL OR cek_hadir_menit BETWEEN 3 AND 60),
  status text NOT NULL DEFAULT 'draf' CHECK (status IN ('draf', 'terbit', 'arsip')),
  dibuat_oleh uuid REFERENCES public.profil(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT kelas_kode_publik_null_check CHECK (mode_akses = 'tertutup' OR kode_gabung IS NULL)
);

-- 2. Anggota Kelas Tertutup & Log Anti Brute-Force
CREATE TABLE IF NOT EXISTS public.anggota_kelas (
  kelas_id uuid NOT NULL REFERENCES public.kelas(id) ON DELETE CASCADE,
  peserta_id uuid NOT NULL REFERENCES public.profil(id) ON DELETE CASCADE,
  sumber text NOT NULL DEFAULT 'kode' CHECK (sumber IN ('kode', 'admin')),
  bergabung_pada timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (kelas_id, peserta_id)
);

CREATE TABLE IF NOT EXISTS public.log_percobaan_gabung (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  peserta_id uuid NOT NULL REFERENCES public.profil(id) ON DELETE CASCADE,
  berhasil boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Materi (kelas_id NOT NULL RESTRICT + lampiran_pdf_path UNIQUE & tervalidasi regex UUID)
CREATE TABLE IF NOT EXISTS public.materi (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kelas_id uuid NOT NULL REFERENCES public.kelas(id) ON DELETE RESTRICT,
  judul text NOT NULL CHECK (char_length(trim(judul)) BETWEEN 1 AND 200),
  urutan integer NOT NULL DEFAULT 0,
  jenis_media text NOT NULL DEFAULT 'video' CHECK (jenis_media IN ('video', 'audio', 'teks')),
  youtube_video_id text CHECK (youtube_video_id IS NULL OR youtube_video_id ~ '^[A-Za-z0-9_-]{11}$'),
  audio_path text UNIQUE CHECK (
    audio_path IS NULL OR
    audio_path ~ '^audio/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(mp3|m4a)$'
  ),
  transkrip text CHECK (transkrip IS NULL OR char_length(transkrip) <= 200000),
  durasi_detik integer CHECK (durasi_detik IS NULL OR durasi_detik >= 1),
  ambang_selesai_persen integer NOT NULL DEFAULT 90 CHECK (ambang_selesai_persen BETWEEN 50 AND 100),
  bab_json jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(bab_json) = 'array'),
  ringkasan_html text,
  ringkasan_dir text NOT NULL DEFAULT 'auto' CHECK (ringkasan_dir IN ('ltr', 'rtl', 'auto')),
  lampiran_pdf_path text UNIQUE CHECK (
    lampiran_pdf_path IS NULL OR
    lampiran_pdf_path ~ '^pdf/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$'
  ),
  lampiran_nama text,
  jadwal_rilis timestamptz,
  notif_rilis_terkirim boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'draf' CHECK (status IN ('draf', 'terbit', 'arsip')),
  dibuat_oleh uuid REFERENCES public.profil(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT materi_media_wajib_check CHECK (
    (jenis_media = 'video' AND youtube_video_id IS NOT NULL AND durasi_detik IS NOT NULL) OR
    (jenis_media = 'audio' AND audio_path IS NOT NULL AND durasi_detik IS NOT NULL) OR
    (jenis_media = 'teks')
  )
);

-- 4. Progres Menyimak Peserta
CREATE TABLE IF NOT EXISTS public.progres_materi (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  materi_id uuid NOT NULL REFERENCES public.materi(id) ON DELETE CASCADE,
  peserta_id uuid NOT NULL REFERENCES public.profil(id) ON DELETE CASCADE,
  posisi_detik integer NOT NULL DEFAULT 0 CHECK (posisi_detik >= 0),
  detik_ditonton integer NOT NULL DEFAULT 0 CHECK (detik_ditonton >= 0),
  persen_simak integer NOT NULL DEFAULT 0 CHECK (persen_simak BETWEEN 0 AND 100),
  selesai boolean NOT NULL DEFAULT false,
  selesai_pada timestamptz,
  detak_tonton_terakhir timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (materi_id, peserta_id)
);

-- 5. Catatan Pribadi & Bookmark Bertimestamp (Kuota Maks 50/Materi dengan Advisory Lock Eksklusif)
CREATE TABLE IF NOT EXISTS public.catatan_materi (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  materi_id uuid NOT NULL REFERENCES public.materi(id) ON DELETE CASCADE,
  peserta_id uuid NOT NULL REFERENCES public.profil(id) ON DELETE CASCADE,
  detik integer NOT NULL DEFAULT 0 CHECK (detik >= 0),
  jenis text NOT NULL DEFAULT 'catatan' CHECK (jenis IN ('catatan', 'bookmark')),
  isi text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT catatan_materi_isi_valid_check CHECK (
    (jenis = 'bookmark' AND (isi IS NULL OR char_length(trim(isi)) BETWEEN 1 AND 200)) OR
    (jenis = 'catatan' AND isi IS NOT NULL AND char_length(trim(isi)) BETWEEN 1 AND 1000)
  )
);

CREATE OR REPLACE FUNCTION public.cek_kuota_catatan_materi()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_jumlah integer;
BEGIN
  PERFORM pg_advisory_xact_lock(
    hashtextextended(NEW.peserta_id::text || ':' || NEW.materi_id::text, 0)
  );

  SELECT COUNT(*) INTO v_jumlah
    FROM public.catatan_materi
   WHERE peserta_id = NEW.peserta_id AND materi_id = NEW.materi_id;

  IF v_jumlah >= 50 THEN
    RAISE EXCEPTION 'Batas maksimal 50 catatan/bookmark untuk materi ini telah tercapai.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_kuota_catatan_materi ON public.catatan_materi;
CREATE TRIGGER trg_kuota_catatan_materi
  BEFORE INSERT ON public.catatan_materi
  FOR EACH ROW EXECUTE FUNCTION public.cek_kuota_catatan_materi();

-- 6. Relasi Ujian <-> Kelas & Materi + Trigger Konsistensi Kelas
ALTER TABLE public.ujian
  ADD COLUMN IF NOT EXISTS kelas_id uuid REFERENCES public.kelas(id) ON DELETE RESTRICT;

CREATE TABLE IF NOT EXISTS public.ujian_materi (
  ujian_id uuid NOT NULL REFERENCES public.ujian(id) ON DELETE CASCADE,
  materi_id uuid NOT NULL REFERENCES public.materi(id) ON DELETE RESTRICT,
  wajib boolean NOT NULL DEFAULT false,
  gerbang boolean NOT NULL DEFAULT false,
  jeda_ulang_menit integer NOT NULL DEFAULT 30 CHECK (jeda_ulang_menit BETWEEN 0 AND 1440),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (ujian_id, materi_id),
  CONSTRAINT ujian_materi_gerbang_wajib_check CHECK (NOT gerbang OR wajib)
);

-- Satu ujian hanya boleh menjadi gerbang bagi satu materi
CREATE UNIQUE INDEX IF NOT EXISTS uq_ujian_materi_gerbang
  ON public.ujian_materi (ujian_id) WHERE gerbang;

-- Tutup pembacaan langsung ujian milik Kelas lewat anon key (jalur 11)
DROP POLICY IF EXISTS "Ujian: peserta baca ujian terbit" ON public.ujian;
CREATE POLICY "Ujian: peserta baca ujian terbit"
  ON public.ujian FOR SELECT
  USING (status = 'terbit' AND kelas_id IS NULL);

CREATE OR REPLACE FUNCTION public.validasi_konsistensi_kelas_ujian_materi()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_kelas_ujian uuid;
  v_kelas uuid;
BEGIN
  IF TG_TABLE_NAME = 'ujian_materi' THEN
    SELECT kelas_id INTO v_kelas_ujian FROM public.ujian WHERE id = NEW.ujian_id;
    SELECT kelas_id INTO v_kelas FROM public.materi WHERE id = NEW.materi_id;
    IF v_kelas_ujian IS NULL OR v_kelas_ujian IS DISTINCT FROM v_kelas THEN
      RAISE EXCEPTION 'Ujian dan materi yang dihubungkan wajib berada dalam Kelas yang sama.';
    END IF;
    RETURN NEW;
  ELSIF TG_TABLE_NAME = 'ujian' THEN
    IF NEW.kelas_id IS DISTINCT FROM OLD.kelas_id THEN
      IF EXISTS (
        SELECT 1
          FROM public.ujian_materi um
          JOIN public.materi m ON m.id = um.materi_id
         WHERE um.ujian_id = NEW.id
           AND (NEW.kelas_id IS NULL OR m.kelas_id IS DISTINCT FROM NEW.kelas_id)
      ) THEN
        RAISE EXCEPTION 'Lepaskan tautan materi pada ujian ini terlebih dahulu sebelum mengubah Kelas.';
      END IF;
    END IF;
    RETURN NEW;
  ELSIF TG_TABLE_NAME = 'materi' THEN
    IF NEW.kelas_id IS DISTINCT FROM OLD.kelas_id THEN
      IF EXISTS (SELECT 1 FROM public.ujian_materi WHERE materi_id = NEW.id) THEN
        RAISE EXCEPTION 'Materi yang sudah terhubung ke ujian tidak dapat dipindahkan ke Kelas lain.';
      END IF;
    END IF;
    RETURN NEW;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validasi_ujian_materi_kelas ON public.ujian_materi;
CREATE TRIGGER trg_validasi_ujian_materi_kelas
  BEFORE INSERT OR UPDATE ON public.ujian_materi
  FOR EACH ROW EXECUTE FUNCTION public.validasi_konsistensi_kelas_ujian_materi();

DROP TRIGGER IF EXISTS trg_validasi_ujian_ubah_kelas ON public.ujian;
CREATE TRIGGER trg_validasi_ujian_ubah_kelas
  BEFORE UPDATE OF kelas_id ON public.ujian
  FOR EACH ROW EXECUTE FUNCTION public.validasi_konsistensi_kelas_ujian_materi();

DROP TRIGGER IF EXISTS trg_validasi_materi_ubah_kelas ON public.materi;
CREATE TRIGGER trg_validasi_materi_ubah_kelas
  BEFORE UPDATE OF kelas_id ON public.materi
  FOR EACH ROW EXECUTE FUNCTION public.validasi_konsistensi_kelas_ujian_materi();

-- 7. Kolom Opsional pada Soal, Pesan Peserta & Pengaturan Situs
ALTER TABLE public.soal
  ADD COLUMN IF NOT EXISTS materi_id uuid REFERENCES public.materi(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS timestamp_detik integer CHECK (timestamp_detik IS NULL OR timestamp_detik >= 0);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'soal_timestamp_butuh_materi_check'
  ) THEN
    ALTER TABLE public.soal
      ADD CONSTRAINT soal_timestamp_butuh_materi_check
      CHECK (timestamp_detik IS NULL OR materi_id IS NOT NULL);
  END IF;
END $$;

ALTER TABLE public.pesan_peserta
  ADD COLUMN IF NOT EXISTS materi_id uuid REFERENCES public.materi(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS timestamp_detik integer CHECK (timestamp_detik IS NULL OR timestamp_detik >= 0),
  ADD COLUMN IF NOT EXISTS judul_materi_snapshot text;

ALTER TABLE public.pengaturan_situs
  ADD COLUMN IF NOT EXISTS notif_materi_aktif boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS notif_materi_judul text NOT NULL DEFAULT '🎬 Materi Baru: {judul}',
  ADD COLUMN IF NOT EXISTS notif_materi_isi text NOT NULL DEFAULT 'Rekaman materi terbaru sudah tersedia. Yuk simak sekarang!';

-- 8. Bucket Storage Privat Materi (Maks 50 MB, Hanya PDF & Audio di Level Bucket)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('materi-aset', 'materi-aset', false, 52428800, ARRAY['application/pdf', 'audio/mpeg', 'audio/mp4', 'audio/x-m4a'])
ON CONFLICT (id) DO UPDATE
  SET public = false,
      file_size_limit = 52428800,
      allowed_mime_types = ARRAY['application/pdf', 'audio/mpeg', 'audio/mp4', 'audio/x-m4a'];

-- 9. Fungsi RPC Atomik Pencatat Progres Materi (SECURITY INVOKER + Margin Proporsional 1.7x)
CREATE OR REPLACE FUNCTION public.catat_progres_materi(
  p_materi_id uuid,
  p_peserta_id uuid,
  p_posisi_detik integer,
  p_delta_tonton integer,
  p_tandai_selesai_teks boolean DEFAULT false
)
RETURNS public.progres_materi
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_jenis text;
  v_durasi integer;
  v_ambang integer;
  v_lama public.progres_materi;
  v_hasil public.progres_materi;
  v_sekarang timestamptz := now();
  v_selisih numeric;
  v_batas integer;
  v_delta_sah integer := 0;
  v_ditonton_baru integer;
  v_persen_baru integer;
  v_selesai_baru boolean;
  v_detak_baru timestamptz;
BEGIN
  SELECT jenis_media, durasi_detik, ambang_selesai_persen
    INTO v_jenis, v_durasi, v_ambang
    FROM public.materi
   WHERE id = p_materi_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Materi tidak ditemukan';
  END IF;

  INSERT INTO public.progres_materi (materi_id, peserta_id, posisi_detik)
  VALUES (p_materi_id, p_peserta_id, 0)
  ON CONFLICT (materi_id, peserta_id) DO NOTHING;

  SELECT * INTO v_lama
    FROM public.progres_materi
   WHERE materi_id = p_materi_id AND peserta_id = p_peserta_id
   FOR UPDATE;

  IF v_jenis = 'teks' THEN
    v_selesai_baru := v_lama.selesai OR COALESCE(p_tandai_selesai_teks, false);
    v_persen_baru := CASE WHEN v_selesai_baru THEN 100 ELSE v_lama.persen_simak END;

    UPDATE public.progres_materi
       SET posisi_detik = LEAST(100000, GREATEST(0, COALESCE(p_posisi_detik, v_lama.posisi_detik))),
           persen_simak = v_persen_baru,
           selesai = v_selesai_baru,
           selesai_pada = CASE WHEN v_selesai_baru AND v_lama.selesai_pada IS NULL THEN v_sekarang ELSE v_lama.selesai_pada END
     WHERE id = v_lama.id
     RETURNING * INTO v_hasil;

    RETURN v_hasil;
  END IF;

  -- Materi bermedia (video / audio)
  v_detak_baru := v_lama.detak_tonton_terakhir;

  IF COALESCE(p_delta_tonton, 0) <= 0 THEN
    -- Mulai sesi putar: waktu menganggur sebelumnya tidak bisa diklaim
    v_detak_baru := v_sekarang;
  ELSE
    IF v_lama.detak_tonton_terakhir IS NULL THEN
      -- Tanpa init sebelumnya: batasi ketat maks 5 detik (cegah first-heartbeat exploit)
      v_delta_sah := 5;
      v_detak_baru := v_sekarang;
    ELSE
      v_selisih := EXTRACT(EPOCH FROM (v_sekarang - v_lama.detak_tonton_terakhir));
      IF v_selisih < 3 THEN
        -- Abaikan ping terlalu rapat tanpa mereset detak terakhir
        v_delta_sah := 0;
      ELSE
        -- Margin proporsional 1.7x tanpa bonus per request; tanpa plafon agar kiriman susulan diterima
        v_batas := CEIL(v_selisih * 1.7)::integer;
        v_delta_sah := v_batas;  -- jarak maju maksimal yang sah
        v_detak_baru := v_sekarang;
      END IF;
    END IF;
  END IF;

  -- detik_ditonton = posisi terjauh yang sah: lompatan dan putar ulang tidak menambah progres
  v_ditonton_baru := LEAST(
    GREATEST(1, v_durasi),
    GREATEST(v_lama.detik_ditonton, LEAST(COALESCE(p_posisi_detik, 0), v_lama.detik_ditonton + v_delta_sah))
  );
  v_persen_baru := LEAST(100, ROUND((v_ditonton_baru::numeric / GREATEST(1, v_durasi)) * 100)::integer);
  v_selesai_baru := v_lama.selesai OR (v_persen_baru >= v_ambang);

  UPDATE public.progres_materi
     SET posisi_detik = LEAST(
           CASE WHEN v_selesai_baru THEN GREATEST(1, v_durasi) ELSE v_ditonton_baru END,
           GREATEST(0, COALESCE(p_posisi_detik, v_lama.posisi_detik))
         ),
         detik_ditonton = v_ditonton_baru,
         persen_simak = v_persen_baru,
         selesai = v_selesai_baru,
         selesai_pada = CASE WHEN v_selesai_baru AND v_lama.selesai_pada IS NULL THEN v_sekarang ELSE v_lama.selesai_pada END,
         detak_tonton_terakhir = v_detak_baru
   WHERE id = v_lama.id
   RETURNING * INTO v_hasil;

  RETURN v_hasil;
END;
$$;

-- 10. Indeks
CREATE INDEX IF NOT EXISTS idx_kelas_status_urutan ON public.kelas (status, urutan);
CREATE INDEX IF NOT EXISTS idx_anggota_kelas_peserta ON public.anggota_kelas (peserta_id, bergabung_pada DESC);
CREATE INDEX IF NOT EXISTS idx_log_gabung_peserta_waktu ON public.log_percobaan_gabung (peserta_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_materi_kelas_urutan ON public.materi (kelas_id, urutan, created_at);
CREATE INDEX IF NOT EXISTS idx_materi_status_rilis ON public.materi (status, jadwal_rilis);
CREATE INDEX IF NOT EXISTS idx_progres_materi_peserta ON public.progres_materi (peserta_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_catatan_materi_peserta ON public.catatan_materi (peserta_id, materi_id, detik);
CREATE INDEX IF NOT EXISTS idx_ujian_kelas ON public.ujian (kelas_id) WHERE kelas_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_ujian_materi_materi ON public.ujian_materi (materi_id);
CREATE INDEX IF NOT EXISTS idx_soal_materi ON public.soal (materi_id) WHERE materi_id IS NOT NULL;

-- 11. Trigger updated_at
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['kelas', 'materi', 'progres_materi', 'catatan_materi']
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%s_updated_at ON public.%I;', t, t);
    EXECUTE format(
      'CREATE TRIGGER trg_%s_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      t, t
    );
  END LOOP;
END $$;

-- 12. RLS & Pencabutan Hak Akses (Wajib di paling bawah setelah semua tabel & fungsi dibuat)
ALTER TABLE public.kelas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.anggota_kelas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.log_percobaan_gabung ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.materi ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.progres_materi ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.catatan_materi ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ujian_materi ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
  public.kelas,
  public.anggota_kelas,
  public.log_percobaan_gabung,
  public.materi,
  public.progres_materi,
  public.catatan_materi,
  public.ujian_materi
FROM anon, authenticated;

GRANT ALL ON TABLE
  public.kelas,
  public.anggota_kelas,
  public.log_percobaan_gabung,
  public.materi,
  public.progres_materi,
  public.catatan_materi,
  public.ujian_materi
TO service_role;

REVOKE ALL ON FUNCTION public.catat_progres_materi(uuid, uuid, integer, integer, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cek_kuota_catatan_materi() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.validasi_konsistensi_kelas_ujian_materi() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.catat_progres_materi(uuid, uuid, integer, integer, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.cek_kuota_catatan_materi() TO service_role;
GRANT EXECUTE ON FUNCTION public.validasi_konsistensi_kelas_ujian_materi() TO service_role;
