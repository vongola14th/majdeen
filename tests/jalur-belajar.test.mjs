import test from "node:test";
import assert from "node:assert/strict";
import {
  hitungJalurBelajarKelas,
  clampDetikRemedial,
  hitungStatusJedaUlang,
  validasiPathLanjut,
  ekstrakYoutubeVideoId,
} from "../src/lib/jalur-belajar.ts";
import { rapikanTranskrip } from "../src/lib/transkrip.ts";

test("Jalur bertingkat: materi 2 terkunci sebelum materi 1 selesai disimak", () => {
  const hasil = hitungJalurBelajarKelas({
    mode_alur: "bertingkat",
    materi: [
      { id: "m1", judul: "Materi 1", urutan: 1, created_at: "2026-01-01T00:00:00Z", status: "terbit", jadwal_rilis: null },
      { id: "m2", judul: "Materi 2", urutan: 2, created_at: "2026-01-02T00:00:00Z", status: "terbit", jadwal_rilis: null },
    ],
    progres: [{ materi_id: "m1", persen_simak: 40, selesai: false }],
    relasiUjian: [],
    percobaan: [],
  });

  assert.equal(hasil.peta["m1"].terbuka, true);
  assert.equal(hasil.peta["m2"].terbuka, false);
  assert.equal(hasil.peta["m2"].alasan_kunci, "materi_sebelumnya_belum_selesai");
});

test("Jalur bertingkat + gerbang KKM: gagal KKM tetap kunci m2, lulus membuka m2, dianulir mengunci ulang", () => {
  const base = {
    mode_alur: "bertingkat",
    materi: [
      { id: "m1", judul: "Materi 1", urutan: 1, created_at: "2026-01-01T00:00:00Z", status: "terbit", jadwal_rilis: null },
      { id: "m2", judul: "Materi 2", urutan: 2, created_at: "2026-01-02T00:00:00Z", status: "terbit", jadwal_rilis: null },
    ],
    progres: [{ materi_id: "m1", persen_simak: 100, selesai: true }],
    relasiUjian: [
      { ujian_id: "u1", materi_id: "m1", wajib: true, gerbang: true, jeda_ulang_menit: 30, status_ujian: "terbit", judul_ujian: "Kuis 1" },
    ],
  };

  const gagal = hitungJalurBelajarKelas({
    ...base,
    percobaan: [{ ujian_id: "u1", status: "selesai", lulus: false, waktu_selesai: "2026-01-02T00:00:00Z" }],
  });
  assert.equal(gagal.peta["m2"].terbuka, false);
  assert.equal(gagal.peta["m2"].alasan_kunci, "gerbang_sebelumnya_belum_lulus");

  const lulus = hitungJalurBelajarKelas({
    ...base,
    percobaan: [{ ujian_id: "u1", status: "selesai", lulus: true, waktu_selesai: "2026-01-02T01:00:00Z" }],
  });
  assert.equal(lulus.peta["m2"].terbuka, true);

  const anulir = hitungJalurBelajarKelas({
    ...base,
    percobaan: [{ ujian_id: "u1", status: "dianulir", lulus: true, waktu_selesai: "2026-01-02T01:00:00Z" }],
  });
  assert.equal(anulir.peta["m2"].terbuka, false);
});

test("Jeda ulang gerbang KKM & clamp remedial timestamp", () => {
  const sekarang = Date.parse("2026-01-02T00:10:00Z");
  const jeda = hitungStatusJedaUlang(
    [{ ujian_id: "u1", status: "selesai", lulus: false, waktu_selesai: "2026-01-02T00:00:00Z" }],
    30,
    sekarang
  );
  assert.equal(jeda.sisaJedaDetik, 20 * 60);

  assert.equal(clampDetikRemedial(500, 120), 117);
  assert.equal(clampDetikRemedial(45, 120), 45);
  assert.equal(clampDetikRemedial(-10, 120), 0);
});

test("validasiPathLanjut menolak open-redirect & /admin untuk peserta", () => {
  assert.equal(validasiPathLanjut("/\\evil.example", "peserta"), null);
  assert.equal(validasiPathLanjut("//evil.example", "peserta"), null);
  assert.equal(validasiPathLanjut("https://evil.example", "peserta"), null);
  assert.equal(validasiPathLanjut("/admin/materi", "peserta"), null);
  assert.equal(validasiPathLanjut("/admin/materi", "admin"), "/admin/materi");
  assert.equal(validasiPathLanjut("/materi?kode=K7M9P2XQ", "peserta"), "/materi?kode=K7M9P2XQ");
});

test("ekstrakYoutubeVideoId mengenali berbagai format URL YouTube", () => {
  assert.equal(ekstrakYoutubeVideoId("dQw4w9WgXcQ"), "dQw4w9WgXcQ");
  assert.equal(ekstrakYoutubeVideoId("https://youtu.be/dQw4w9WgXcQ?t=10"), "dQw4w9WgXcQ");
  assert.equal(ekstrakYoutubeVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ"), "dQw4w9WgXcQ");
  assert.equal(ekstrakYoutubeVideoId("https://youtube.com/shorts/dQw4w9WgXcQ"), "dQw4w9WgXcQ");
  assert.equal(ekstrakYoutubeVideoId("https://example.com/video"), null);
});

test("A4: Dua gerbang di satu materi — lulus satu saja masih terkunci, lulus keduanya baru terbuka", () => {
  const base = {
    mode_alur: "bertingkat",
    materi: [
      { id: "m1", judul: "Materi 1", urutan: 1, created_at: "2026-01-01T00:00:00Z", status: "terbit", jadwal_rilis: null },
      { id: "m2", judul: "Materi 2", urutan: 2, created_at: "2026-01-02T00:00:00Z", status: "terbit", jadwal_rilis: null },
    ],
    progres: [{ materi_id: "m1", persen_simak: 100, selesai: true }],
    relasiUjian: [
      { ujian_id: "u1", materi_id: "m1", wajib: true, gerbang: true, jeda_ulang_menit: 30, status_ujian: "terbit", judul_ujian: "Kuis 1A" },
      { ujian_id: "u2", materi_id: "m1", wajib: true, gerbang: true, jeda_ulang_menit: 30, status_ujian: "terbit", judul_ujian: "Kuis 1B" },
    ],
  };

  const lulusSatu = hitungJalurBelajarKelas({
    ...base,
    percobaan: [{ ujian_id: "u1", status: "selesai", lulus: true, waktu_selesai: "2026-01-02T01:00:00Z" }],
  });
  assert.equal(lulusSatu.peta["m2"].terbuka, false);
  assert.equal(lulusSatu.peta["m1"].gerbang?.ujian_id, "u2");

  const lulusSemua = hitungJalurBelajarKelas({
    ...base,
    percobaan: [
      { ujian_id: "u1", status: "selesai", lulus: true, waktu_selesai: "2026-01-02T01:00:00Z" },
      { ujian_id: "u2", status: "auto_submit_waktu", lulus: true, waktu_selesai: "2026-01-02T01:10:00Z" },
    ],
  });
  assert.equal(lulusSemua.peta["m2"].terbuka, true);
});

test("A5: Percobaan auto_submit_pelanggaran dengan lulus=true tidak dianggap sah", () => {
  const hasil = hitungJalurBelajarKelas({
    mode_alur: "bertingkat",
    materi: [
      { id: "m1", judul: "Materi 1", urutan: 1, created_at: "2026-01-01T00:00:00Z", status: "terbit", jadwal_rilis: null },
      { id: "m2", judul: "Materi 2", urutan: 2, created_at: "2026-01-02T00:00:00Z", status: "terbit", jadwal_rilis: null },
    ],
    progres: [{ materi_id: "m1", persen_simak: 100, selesai: true }],
    relasiUjian: [
      { ujian_id: "u1", materi_id: "m1", wajib: true, gerbang: true, jeda_ulang_menit: 30, status_ujian: "terbit", judul_ujian: "Kuis 1" },
    ],
    percobaan: [
      { ujian_id: "u1", status: "auto_submit_pelanggaran", lulus: true, waktu_selesai: "2026-01-02T01:00:00Z" },
    ],
  });
  assert.equal(hasil.peta["m2"].terbuka, false);
  assert.equal(hasil.peta["m1"].gerbang?.lulus, false);
});

test("E2: rapikanTranskrip merapikan tempelan YouTube (ID/EN, jam, inline) dan idempoten", () => {
  const tempelan = [
    "0:05",
    "5 detik",
    "Bismillahirrahmanirrahim",
    "1:05",
    "1 minute, 5 seconds",
    "Pembahasan pertama tentang tauhid",
    "12:30 Penjelasan lanjutan di tengah baris",
    "1:02:05",
    "1 hour, 2 minutes, 5 seconds",
    "Penutup kajian",
    "Catatan tanpa timestamp tetap utuh",
  ].join("\n");

  const hasil1 = rapikanTranskrip(tempelan);
  assert.equal(
    hasil1,
    [
      "[00:05] Bismillahirrahmanirrahim",
      "[01:05] Pembahasan pertama tentang tauhid",
      "[12:30] Penjelasan lanjutan di tengah baris",
      "[1:02:05] Penutup kajian",
      "Catatan tanpa timestamp tetap utuh",
    ].join("\n")
  );

  // Menekan Rapikan dua kali tidak mengubah hasil pertama
  const hasil2 = rapikanTranskrip(hasil1);
  assert.equal(hasil2, hasil1);
});
