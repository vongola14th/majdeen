-- Dukung soal multi-jawaban (pilihan ganda kompleks A-D dengan penilaian All-or-Nothing)

DO $$
DECLARE
  r RECORD;
BEGIN
  -- Hapus constraint CHECK lama pada public.soal.kunci_jawaban (apapun namanya)
  FOR r IN
    SELECT con.conname
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
    WHERE nsp.nspname = 'public'
      AND rel.relname = 'soal'
      AND con.contype = 'c'
      AND pg_get_constraintdef(con.oid) ILIKE '%kunci_jawaban%'
  LOOP
    EXECUTE format('ALTER TABLE public.soal DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;

  -- Hapus constraint CHECK lama pada public.jawaban_peserta.jawaban_dipilih (apapun namanya)
  FOR r IN
    SELECT con.conname
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
    WHERE nsp.nspname = 'public'
      AND rel.relname = 'jawaban_peserta'
      AND con.contype = 'c'
      AND pg_get_constraintdef(con.oid) ILIKE '%jawaban_dipilih%'
  LOOP
    EXECUTE format('ALTER TABLE public.jawaban_peserta DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;
END $$;

ALTER TABLE public.soal
  ADD CONSTRAINT soal_kunci_jawaban_check
  CHECK (kunci_jawaban ~ '^[ABCD](,[ABCD])*$');

ALTER TABLE public.jawaban_peserta
  ADD CONSTRAINT jawaban_peserta_jawaban_dipilih_check
  CHECK (jawaban_dipilih IS NULL OR jawaban_dipilih ~ '^[ABCD](,[ABCD])*$');
