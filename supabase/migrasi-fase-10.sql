-- Migrasi Fase 10: Push Notifikasi Web (VAPID) + Pengaturan Template Notifikasi Terbit
-- Jalankan SQL ini di Supabase SQL Editor.

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profil(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_id
  ON public.push_subscriptions(user_id);

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Pengguna kelola langganan push sendiri" ON public.push_subscriptions;
CREATE POLICY "Pengguna kelola langganan push sendiri"
  ON public.push_subscriptions
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

ALTER TABLE public.pengaturan_situs
  ADD COLUMN IF NOT EXISTS notif_terbit_aktif BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS notif_terbit_judul TEXT NOT NULL DEFAULT '📝 Ujian Baru: {judul}',
  ADD COLUMN IF NOT EXISTS notif_terbit_isi TEXT NOT NULL DEFAULT '{jumlah} soal • {durasi}. Sudah dibuka sekarang, yuk kerjakan sebelum terlambat!';
