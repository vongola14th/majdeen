-- Menambahkan skema Mini-Game Hafalan Juz 30 (sesi, progres, statistik, laporan teks, & saklar pengaturan)

-- 1. Saklar Mini-Game & Papan Peringkat Juz 30 pada pengaturan_situs
ALTER TABLE public.pengaturan_situs
  ADD COLUMN IF NOT EXISTS aktif_minigame_juz30 boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS leaderboard_juz30_publik boolean NOT NULL DEFAULT false;

-- 2. Sesi sekali pakai anti-cheat (TTL 45 menit, maks 1 sesi aktif per peserta)
CREATE TABLE IF NOT EXISTS public.sesi_juz30 (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  peserta_id uuid NOT NULL REFERENCES public.profil(id) ON DELETE CASCADE,
  nomor_surat smallint NOT NULL CHECK (nomor_surat BETWEEN 78 AND 114),
  nomor_level smallint NOT NULL CHECK (nomor_level >= 1),
  mode text NOT NULL CHECK (mode IN ('menghafal', 'murojaah')),
  total_kata smallint NOT NULL CHECK (total_kata >= 1),
  waktu_mulai timestamptz NOT NULL DEFAULT now(),
  kadaluarsa_pada timestamptz NOT NULL,
  selesai_pada timestamptz,
  dibatalkan boolean NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS idx_sesi_juz30_peserta_aktif
  ON public.sesi_juz30 (peserta_id, selesai_pada, dibatalkan, waktu_mulai DESC);

-- 3. Progres terbaik per (peserta, surat, level, mode)
CREATE TABLE IF NOT EXISTS public.progres_juz30 (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  peserta_id uuid NOT NULL REFERENCES public.profil(id) ON DELETE CASCADE,
  nomor_surat smallint NOT NULL CHECK (nomor_surat BETWEEN 78 AND 114),
  nomor_level smallint NOT NULL CHECK (nomor_level >= 1),
  adalah_full_surat boolean NOT NULL DEFAULT false,
  mode text NOT NULL CHECK (mode IN ('menghafal', 'murojaah')),
  jumlah_kata smallint NOT NULL CHECK (jumlah_kata >= 1),
  bintang smallint NOT NULL DEFAULT 0 CHECK (bintang BETWEEN 0 AND 3),
  xp_terbaik integer NOT NULL DEFAULT 0 CHECK (xp_terbaik >= 0),
  combo_terbaik integer NOT NULL DEFAULT 0 CHECK (combo_terbaik >= 0),
  kesalahan_terkecil integer NOT NULL DEFAULT 0 CHECK (kesalahan_terkecil >= 0),
  jumlah_selesai integer NOT NULL DEFAULT 1 CHECK (jumlah_selesai >= 1),
  terakhir_main timestamptz NOT NULL DEFAULT now(),
  UNIQUE (peserta_id, nomor_surat, nomor_level, mode)
);

CREATE INDEX IF NOT EXISTS idx_progres_juz30_rank
  ON public.progres_juz30 (mode, nomor_surat, bintang DESC, kesalahan_terkecil ASC, xp_terbaik DESC);

CREATE INDEX IF NOT EXISTS idx_progres_juz30_peserta
  ON public.progres_juz30 (peserta_id, nomor_surat);

-- 4. Ringkasan statistik, bobot anti-ganda, preferensi anonim, & ayat rawan per peserta
CREATE TABLE IF NOT EXISTS public.statistik_juz30 (
  peserta_id uuid PRIMARY KEY REFERENCES public.profil(id) ON DELETE CASCADE,
  surat_tuntas_emas smallint NOT NULL DEFAULT 0,
  poin_bobot_emas integer NOT NULL DEFAULT 0,
  surat_tuntas_biru smallint NOT NULL DEFAULT 0,
  poin_bobot_biru integer NOT NULL DEFAULT 0,
  total_xp_terbaik integer NOT NULL DEFAULT 0,
  streak_hari integer NOT NULL DEFAULT 0,
  terakhir_aktif_tanggal date,
  tampil_anonim boolean NOT NULL DEFAULT false,
  ayat_rawan_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_statistik_juz30_rank_emas
  ON public.statistik_juz30 (surat_tuntas_emas DESC, poin_bobot_emas DESC, total_xp_terbaik DESC);

CREATE INDEX IF NOT EXISTS idx_statistik_juz30_rank_biru
  ON public.statistik_juz30 (surat_tuntas_biru DESC, poin_bobot_biru DESC, total_xp_terbaik DESC);

-- 5. Laporan kesalahan teks mushaf (terpisah dari pesan_peserta)
CREATE TABLE IF NOT EXISTS public.laporan_teks_juz30 (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pelapor_id uuid NOT NULL REFERENCES public.profil(id) ON DELETE CASCADE,
  nomor_surat smallint NOT NULL CHECK (nomor_surat BETWEEN 78 AND 114),
  nomor_ayat smallint NOT NULL CHECK (nomor_ayat >= 1),
  kata_indeks smallint,
  catatan text NOT NULL CHECK (char_length(trim(catatan)) BETWEEN 3 AND 500),
  status text NOT NULL DEFAULT 'baru' CHECK (status IN ('baru', 'ditinjau', 'selesai')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_laporan_teks_juz30_status
  ON public.laporan_teks_juz30 (status, created_at DESC);

-- 6. Aktifkan RLS & Kebijakan Akses
ALTER TABLE public.sesi_juz30 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.progres_juz30 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.statistik_juz30 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.laporan_teks_juz30 ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Sesi Juz30: baca milik sendiri atau staf" ON public.sesi_juz30;
CREATE POLICY "Sesi Juz30: baca milik sendiri atau staf"
  ON public.sesi_juz30 FOR SELECT
  USING (peserta_id = auth.uid() OR public.get_my_role() IN ('admin', 'editor_soal', 'demo_admin'));

DROP POLICY IF EXISTS "Sesi Juz30: kelola milik sendiri non-demo" ON public.sesi_juz30;
CREATE POLICY "Sesi Juz30: kelola milik sendiri non-demo"
  ON public.sesi_juz30 FOR ALL
  USING (peserta_id = auth.uid() AND public.get_my_role() <> 'demo_admin')
  WITH CHECK (peserta_id = auth.uid() AND public.get_my_role() <> 'demo_admin');

DROP POLICY IF EXISTS "Progres Juz30: baca milik sendiri atau staf" ON public.progres_juz30;
CREATE POLICY "Progres Juz30: baca milik sendiri atau staf"
  ON public.progres_juz30 FOR SELECT
  USING (peserta_id = auth.uid() OR public.get_my_role() IN ('admin', 'editor_soal', 'demo_admin'));

DROP POLICY IF EXISTS "Progres Juz30: kelola milik sendiri non-demo" ON public.progres_juz30;
CREATE POLICY "Progres Juz30: kelola milik sendiri non-demo"
  ON public.progres_juz30 FOR ALL
  USING (peserta_id = auth.uid() AND public.get_my_role() <> 'demo_admin')
  WITH CHECK (peserta_id = auth.uid() AND public.get_my_role() <> 'demo_admin');

DROP POLICY IF EXISTS "Statistik Juz30: baca milik sendiri atau staf" ON public.statistik_juz30;
CREATE POLICY "Statistik Juz30: baca milik sendiri atau staf"
  ON public.statistik_juz30 FOR SELECT
  USING (peserta_id = auth.uid() OR public.get_my_role() IN ('admin', 'editor_soal', 'demo_admin'));

DROP POLICY IF EXISTS "Statistik Juz30: kelola milik sendiri non-demo" ON public.statistik_juz30;
CREATE POLICY "Statistik Juz30: kelola milik sendiri non-demo"
  ON public.statistik_juz30 FOR ALL
  USING (peserta_id = auth.uid() AND public.get_my_role() <> 'demo_admin')
  WITH CHECK (peserta_id = auth.uid() AND public.get_my_role() <> 'demo_admin');

DROP POLICY IF EXISTS "Laporan Teks Juz30: baca milik sendiri atau staf" ON public.laporan_teks_juz30;
CREATE POLICY "Laporan Teks Juz30: baca milik sendiri atau staf"
  ON public.laporan_teks_juz30 FOR SELECT
  USING (pelapor_id = auth.uid() OR public.get_my_role() IN ('admin', 'editor_soal', 'demo_admin'));

DROP POLICY IF EXISTS "Laporan Teks Juz30: tambah milik sendiri non-demo" ON public.laporan_teks_juz30;
CREATE POLICY "Laporan Teks Juz30: tambah milik sendiri non-demo"
  ON public.laporan_teks_juz30 FOR INSERT
  WITH CHECK (pelapor_id = auth.uid() AND public.get_my_role() <> 'demo_admin');

DROP POLICY IF EXISTS "Laporan Teks Juz30: update oleh admin" ON public.laporan_teks_juz30;
CREATE POLICY "Laporan Teks Juz30: update oleh admin"
  ON public.laporan_teks_juz30 FOR UPDATE
  USING (public.get_my_role() = 'admin')
  WITH CHECK (public.get_my_role() = 'admin');
