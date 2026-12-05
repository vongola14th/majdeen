import Link from "next/link";
import type { LandingCustomProps } from "@/types/database";

/**
 * KERANGKA LANDING CUSTOM - BOLEH DIGANTI
 * Komponen ini adalah contoh kerangka untuk Sumber Landing Page "Folder Khusus".
 * Anda dapat mengganti seluruh tampilan di berkas ini selama tetap mengekspor
 * komponen default bernama `LandingCustom` dan mematuhi kontrak `LandingCustomProps`.
 */
export default function LandingCustom({
  namaSitus,
  teksSambutan,
  sudahLogin,
  urlLogin,
  urlUjian,
  urlLeaderboard,
  ujianPublik,
}: LandingCustomProps) {
  const tujuanUtama = sudahLogin ? urlUjian : urlLogin;
  const labelTombol = sudahLogin ? "Buka Daftar Ujian" : "Masuk / Daftar Sekarang";

  return (
    <div className="min-h-dvh bg-[#f4f7fb] text-[#0f172a]">
      <header className="bg-[#1e3a8a] text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <span className="text-lg font-bold tracking-tight">{namaSitus}</span>
          <div className="flex items-center gap-3">
            {urlLeaderboard && (
              <Link
                href={urlLeaderboard}
                className="rounded-lg px-3 py-2 text-sm font-medium text-blue-100 hover:bg-blue-800"
              >
                Papan Peringkat
              </Link>
            )}
            <Link
              href={tujuanUtama}
              className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-[#1e3a8a] hover:bg-blue-50"
            >
              {sudahLogin ? "Dasbor Ujian" : "Masuk"}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 space-y-8">
        <div className="rounded-xl border border-blue-200 bg-[#eff6ff] px-4 py-3 text-sm font-semibold text-[#1e3a8a]">
          KERANGKA LANDING CUSTOM — BOLEH DIGANTI (berkas: src/landing-custom/index.tsx)
        </div>

        <section className="kartu-putih p-6 sm:p-10">
          <h1 className="text-2xl font-bold text-[#0f172a] sm:text-4xl">
            Selamat Datang di {namaSitus}
          </h1>
          <p className="mt-3 max-w-2xl text-base text-[#334155]">
            {teksSambutan ||
              "Sistem ulangan online pilihan ganda yang dirancang nyaman untuk handphone dan komputer."}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href={tujuanUtama} className="tombol-utama">
              {labelTombol}
            </Link>
            {urlLeaderboard && (
              <Link href={urlLeaderboard} className="tombol-sekunder">
                Lihat Papan Peringkat
              </Link>
            )}
          </div>
        </section>

        <section className="kartu-putih p-6">
          <h2 className="text-xl font-bold text-[#0f172a]">
            Ujian yang Sedang Dibuka ({ujianPublik.length})
          </h2>
          {ujianPublik.length === 0 ? (
            <p className="mt-2 text-sm text-[#475569]">
              Belum ada ujian yang diterbitkan saat ini.
            </p>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {ujianPublik.map((u) => (
                <div
                  key={u.id}
                  className="rounded-xl border border-[#e2e8f0] bg-white p-4"
                >
                  <h3 className="font-semibold text-[#0f172a]">{u.judul}</h3>
                  {u.deskripsi && (
                    <p className="mt-1 text-sm text-[#475569]">{u.deskripsi}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
