"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import ToastNotifikasi from "@/components/ToastNotifikasi";
import {
  Save,
  Plus,
  Trash2,
  Copy,
  Move,
  Type,
  QrCode,
  Eye,
  CheckCircle2,
  AlertCircle,
  Download,
  Settings2,
  Maximize2,
  Users,
  Award,
  RefreshCw,
  Undo2,
  Redo2,
  Pipette,
  X,
  Image as ImageIcon,
  RotateCcw,
} from "lucide-react";
import PemilihWarnaSertifikat from "@/components/PemilihWarnaSertifikat";
import EditorTeksSertifikat from "@/components/EditorTeksSertifikat";
import type {
  ElemenTemplateSertifikat,
  TemplateSertifikat,
} from "@/types/database";
import {
  buatNamaFileSertifikat,
  buatPrefixKodeSertifikat,
  FAKTOR_SKALA_FONT_SERTIFIKAT,
  LATAR_DEFAULT_SERTIFIKAT,
  LEBAR_PDF_SERTIFIKAT,
  parseTeksBergayaSertifikat,
} from "@/lib/sertifikat";

export const DAFTAR_GOOGLE_FONTS = [
  "Inter",
  "Poppins",
  "Montserrat",
  "Archivo Black",
  "Bebas Neue",
  "Oswald",
  "Playfair Display",
  "Merriweather",
  "Cormorant Garamond",
  "Cinzel",
  "Great Vibes",
  "Dancing Script",
  "Allura",
  "Pacifico",
  "Lobster",
];

interface ContohPeserta {
  id: string;
  nama_peserta: string;
  email_peserta: string;
  judul_ujian: string;
  nilai: number;
  tanggal_lulus: string;
}

const DATA_DUMMY_DEFAULT: ContohPeserta = {
  id: "dummy",
  nama_peserta: "Muhammad Fatih Al-Farisi",
  email_peserta: "fatih@contoh.id",
  judul_ujian: "Ujian Akhir Semester Bahasa Arab & Fiqih",
  nilai: 95,
  tanggal_lulus: new Date().toISOString(),
};

export default function DesainerSertifikat({
  templateAwal,
  daftarContohLulus,
  logoUrl,
  namaSitus,
}: {
  templateAwal: TemplateSertifikat;
  daftarContohLulus: ContohPeserta[];
  logoUrl?: string | null;
  namaSitus?: string | null;
}) {
  const [template, setTemplate] = useState<TemplateSertifikat>(templateAwal);
  const [elemenTerpilihId, setElemenTerpilihId] = useState<string | null>(
    templateAwal.elemen_json[0]?.id || null
  );

  // Sumber data pratinjau: dummy atau data peserta lulus asli
  const [sumberData, setSumberData] = useState<"dummy" | string>("dummy");
  const [sedangSimpan, setSedangSimpan] = useState(false);
  const [sedangUnggahLatar, setSedangUnggahLatar] = useState(false);
  const [pesanSukses, setPesanSukses] = useState<string | null>(null);
  const [pesanError, setPesanError] = useState<string | null>(null);

  // Dragging, Resizing, & Undo/Redo state
  const canvasRef = useRef<HTMLDivElement>(null);
  const [sedangDrag, setSedangDrag] = useState(false);
  const [sedangResizeId, setSedangResizeId] = useState<string | null>(null);
  const [modePipetCanvas, setModePipetCanvas] = useState(false);
  const dragIdRef = useRef<string | null>(null);
  const dragSnapshotRef = useRef<ElemenTemplateSertifikat[] | null>(null);
  const resizeRef = useRef<{
    id: string;
    arah:
    | "kiri"
    | "kanan"
    | "sudut-kanan-bawah"
    | "sudut-kiri-bawah"
    | "sudut-kanan-atas"
    | "sudut-kiri-atas";
    startClientX: number;
    startX: number;
    startLebar: number;
    textAlign: "left" | "center" | "right";
    adalahQr: boolean;
  } | null>(null);

  const [riwayatUndo, setRiwayatUndo] = useState<ElemenTemplateSertifikat[][]>([]);
  const [riwayatRedo, setRiwayatRedo] = useState<ElemenTemplateSertifikat[][]>([]);

  const catatRiwayat = useCallback((elemenSebelum: ElemenTemplateSertifikat[]) => {
    setRiwayatUndo((prev) => [...prev.slice(-39), elemenSebelum]);
    setRiwayatRedo([]);
  }, []);

  const tanganiUndo = useCallback(() => {
    setRiwayatUndo((prevUndo) => {
      if (prevUndo.length === 0) return prevUndo;
      const terakhir = prevUndo[prevUndo.length - 1];
      setTemplate((curr) => {
        setRiwayatRedo((prevRedo) => [...prevRedo, curr.elemen_json]);
        return { ...curr, elemen_json: terakhir };
      });
      return prevUndo.slice(0, -1);
    });
  }, []);

  const tanganiRedo = useCallback(() => {
    setRiwayatRedo((prevRedo) => {
      if (prevRedo.length === 0) return prevRedo;
      const berikut = prevRedo[prevRedo.length - 1];
      setTemplate((curr) => {
        setRiwayatUndo((prevUndo) => [...prevUndo.slice(-39), curr.elemen_json]);
        return { ...curr, elemen_json: berikut };
      });
      return prevRedo.slice(0, -1);
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          tanganiRedo();
        } else {
          tanganiUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        tanganiRedo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [tanganiUndo, tanganiRedo]);

  const dataPratinjau: ContohPeserta =
    sumberData === "dummy"
      ? DATA_DUMMY_DEFAULT
      : daftarContohLulus.find((p) => p.id === sumberData) || DATA_DUMMY_DEFAULT;

  const elemenTerpilih =
    template.elemen_json.find((el) => el.id === elemenTerpilihId) || null;

  /* ======================================================================== *
   *  UPDATE ELEMEN                                                           *
   * ======================================================================== */
  const perbaruiElemen = useCallback(
    (
      id: string,
      parsial: Partial<ElemenTemplateSertifikat>,
      simpanRiwayat = true
    ) => {
      setTemplate((prev) => {
        if (simpanRiwayat) {
          catatRiwayat(prev.elemen_json);
        }
        return {
          ...prev,
          elemen_json: prev.elemen_json.map((el) =>
            el.id === id ? { ...el, ...parsial } : el
          ),
        };
      });
    },
    [catatRiwayat]
  );

  const tambahElemenTeks = () => {
    const idBaru = `el-${Date.now().toString(36)}`;
    const elemenBaru: ElemenTemplateSertifikat = {
      id: idBaru,
      jenis: "teks",
      placeholder: "Teks Baru {{nama}}",
      x_persen: 50,
      y_persen: 50,
      lebar_persen: 60,
      font_family: "Poppins",
      font_size_pt: 16,
      font_weight: "normal",
      font_style: "normal",
      warna: "#0f172a",
      text_align: "center",
      word_wrap: true,
    };

    setTemplate((prev) => {
      catatRiwayat(prev.elemen_json);
      return {
        ...prev,
        elemen_json: [...prev.elemen_json, elemenBaru],
      };
    });
    setElemenTerpilihId(idBaru);
  };

  const duplikasiElemen = (el: ElemenTemplateSertifikat) => {
    const idBaru = `el-${Date.now().toString(36)}`;
    const salinan: ElemenTemplateSertifikat = {
      ...el,
      id: idBaru,
      x_persen: Math.min(95, el.x_persen + 3),
      y_persen: Math.min(95, el.y_persen + 3),
    };

    setTemplate((prev) => {
      catatRiwayat(prev.elemen_json);
      return {
        ...prev,
        elemen_json: [...prev.elemen_json, salinan],
      };
    });
    setElemenTerpilihId(idBaru);
  };

  const hapusElemen = (id: string) => {
    setTemplate((prev) => {
      catatRiwayat(prev.elemen_json);
      return {
        ...prev,
        elemen_json: prev.elemen_json.filter((el) => el.id !== id),
      };
    });
    if (elemenTerpilihId === id) {
      setElemenTerpilihId(null);
    }
  };

  /* ======================================================================== *
   *  POINTER DRAG & RESIZE ELEMEN DI CANVAS                                  *
   * ======================================================================== */
  const onPointerDownElemen = (e: React.PointerEvent, id: string) => {
    e.stopPropagation();
    setElemenTerpilihId(id);
    dragIdRef.current = id;
    resizeRef.current = null;
    dragSnapshotRef.current = template.elemen_json;
    setSedangDrag(true);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onPointerDownResize = (
    e: React.PointerEvent,
    el: ElemenTemplateSertifikat,
    arah:
      | "kiri"
      | "kanan"
      | "sudut-kanan-bawah"
      | "sudut-kiri-bawah"
      | "sudut-kanan-atas"
      | "sudut-kiri-atas"
  ) => {
    e.stopPropagation();
    setElemenTerpilihId(el.id);
    dragIdRef.current = null;
    setSedangDrag(false);
    dragSnapshotRef.current = template.elemen_json;
    resizeRef.current = {
      id: el.id,
      arah,
      startClientX: e.clientX,
      startX: el.x_persen,
      startLebar: el.lebar_persen,
      textAlign:
        el.text_align === "left" || el.text_align === "right"
          ? el.text_align
          : "center",
      adalahQr: el.jenis === "qr_code",
    };
    setSedangResizeId(el.id);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onPointerMoveCanvas = (e: React.PointerEvent) => {
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();

    // Mode Resize (Tarik sisi teks / sudut QR)
    if (resizeRef.current) {
      const r = resizeRef.current;
      const deltaXPct = ((e.clientX - r.startClientX) / rect.width) * 100;

      if (r.adalahQr) {
        const sisiKanan =
          r.arah === "sudut-kanan-bawah" || r.arah === "sudut-kanan-atas";
        const arahTanda = sisiKanan ? 1 : -1;
        const pengali = r.textAlign === "center" ? 2 : 1;
        const lebarBaru = Math.max(
          6,
          Math.min(30, Math.round(r.startLebar + arahTanda * deltaXPct * pengali))
        );
        perbaruiElemen(r.id, { lebar_persen: lebarBaru }, false);
        return;
      }

      if (r.textAlign === "center") {
        const arahTanda = r.arah === "kanan" ? 1 : -1;
        const lebarBaru = Math.max(
          10,
          Math.min(100, Math.round(r.startLebar + arahTanda * deltaXPct * 2))
        );
        perbaruiElemen(r.id, { lebar_persen: lebarBaru }, false);
      } else if (r.textAlign === "left") {
        if (r.arah === "kanan") {
          const lebarBaru = Math.max(
            10,
            Math.min(100, Math.round(r.startLebar + deltaXPct))
          );
          perbaruiElemen(r.id, { lebar_persen: lebarBaru }, false);
        } else {
          const lebarBaru = Math.max(
            10,
            Math.min(100, Math.round(r.startLebar - deltaXPct))
          );
          const selisih = r.startLebar - lebarBaru;
          const xBaru = Math.max(0, Math.min(100, Math.round(r.startX + selisih)));
          perbaruiElemen(r.id, { lebar_persen: lebarBaru, x_persen: xBaru }, false);
        }
      } else {
        // right align
        if (r.arah === "kiri") {
          const lebarBaru = Math.max(
            10,
            Math.min(100, Math.round(r.startLebar - deltaXPct))
          );
          perbaruiElemen(r.id, { lebar_persen: lebarBaru }, false);
        } else {
          const lebarBaru = Math.max(
            10,
            Math.min(100, Math.round(r.startLebar + deltaXPct))
          );
          const selisih = lebarBaru - r.startLebar;
          const xBaru = Math.max(0, Math.min(100, Math.round(r.startX + selisih)));
          perbaruiElemen(r.id, { lebar_persen: lebarBaru, x_persen: xBaru }, false);
        }
      }
      return;
    }

    // Mode Drag Posisi
    if (!sedangDrag || !dragIdRef.current) return;

    const xPixel = e.clientX - rect.left;
    const yPixel = e.clientY - rect.top;

    let xPersen = Math.round((xPixel / rect.width) * 100);
    let yPersen = Math.round((yPixel / rect.height) * 100);

    xPersen = Math.max(0, Math.min(100, xPersen));
    yPersen = Math.max(0, Math.min(100, yPersen));

    perbaruiElemen(dragIdRef.current, { x_persen: xPersen, y_persen: yPersen }, false);
  };

  const onPointerUpCanvas = () => {
    if (resizeRef.current) {
      if (dragSnapshotRef.current) {
        catatRiwayat(dragSnapshotRef.current);
        dragSnapshotRef.current = null;
      }
      resizeRef.current = null;
      setSedangResizeId(null);
      return;
    }
    if (sedangDrag) {
      if (dragSnapshotRef.current) {
        catatRiwayat(dragSnapshotRef.current);
        dragSnapshotRef.current = null;
      }
      setSedangDrag(false);
      dragIdRef.current = null;
    }
  };

  /* ======================================================================== *
   *  SIMPAN TEMPLATE KE DATABASE                                             *
   * ======================================================================== */
  const tanganiSimpan = async () => {
    setSedangSimpan(true);
    setPesanSukses(null);
    setPesanError(null);

    try {
      const res = await fetch("/api/admin/template-sertifikat", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: template.id,
          nama: template.nama,
          latar_path: template.latar_path,
          lebar_asli: template.lebar_asli,
          tinggi_asli: template.tinggi_asli,
          elemen_json: template.elemen_json,
        }),
      });

      const rawText = await res.text();
      let json: { error?: string; template?: TemplateSertifikat } = {};
      if (rawText) {
        try {
          json = JSON.parse(rawText);
        } catch {
          throw new Error(
            `Respons server tidak valid (${res.status} ${res.statusText}).`
          );
        }
      }

      if (!res.ok) {
        throw new Error(
          json.error || `Gagal menyimpan desain template (HTTP ${res.status}).`
        );
      }

      if (json.template) {
        setTemplate(json.template);
      }

      setPesanSukses("Tata letak template sertifikat berhasil disimpan.");
      setTimeout(() => setPesanSukses(null), 4000);
    } catch (err: unknown) {
      setPesanError(
        err instanceof Error ? err.message : "Terjadi kesalahan saat menyimpan."
      );
    } finally {
      setSedangSimpan(false);
    }
  };

  const prefixKodePratinjau = buatPrefixKodeSertifikat(namaSitus || "ArkanaCBT");
  const namaPenyelenggaraPratinjau = (namaSitus || "ArkanaCBT").trim() || "ArkanaCBT";

  const substitusiPlaceholderPratinjau = (teks: string) =>
    teks
      .replace(/\{\{nama\}\}/gi, dataPratinjau.nama_peserta)
      .replace(/\{\{judul_ujian\}\}/gi, dataPratinjau.judul_ujian)
      .replace(/\{\{nilai\}\}/gi, String(dataPratinjau.nilai))
      .replace(/\{\{grade\}\}/gi, "Mumtaz (ممتاز)")
      .replace(
        /\{\{tanggal\}\}/gi,
        new Date(dataPratinjau.tanggal_lulus).toLocaleDateString("id-ID", {
          day: "numeric",
          month: "long",
          year: "numeric",
        })
      )
      .replace(/\{\{kode\}\}/gi, `${prefixKodePratinjau}-2026-DEMO`)
      .replace(/\{\{penyelenggara\}\}/gi, namaPenyelenggaraPratinjau);

  const aktifkanPipetCanvas = () => {
    setPesanError(null);
    setModePipetCanvas(true);
    setTimeout(() => {
      canvasRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 60);
  };

  const tanganiUnggahLatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setPesanError(null);
    setPesanSukses(null);

    if (!file.type.startsWith("image/")) {
      setPesanError("Berkas harus berupa gambar (PNG, JPG, atau WebP).");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setPesanError("Ukuran file terlalu besar (maksimal 10 MB sebelum optimasi).");
      return;
    }

    setSedangUnggahLatar(true);
    try {
      const objectUrl = URL.createObjectURL(file);
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () =>
          reject(new Error("File gambar rusak atau formatnya tidak didukung browser."));
        el.src = objectUrl;
      }).finally(() => {
        URL.revokeObjectURL(objectUrl);
      });

      const wAsli = img.naturalWidth || img.width;
      const hAsli = img.naturalHeight || img.height;

      if (wAsli < 800 || hAsli < 500) {
        throw new Error(
          `Resolusi gambar terlalu kecil (${wAsli}×${hAsli} px). Minimal 800×500 px (rekomendasi A4 Landscape 1754×1240 px) agar hasil cetak tidak buram.`
        );
      }

      if (hAsli > wAsli) {
        throw new Error(
          `Gambar berorientasi Portrait (${wAsli}×${hAsli} px). Desain sertifikat wajib Landscape (mendatar, rekomendasi 1754×1240 px).`
        );
      }

      // Normalkan ke canvas A4 Landscape 1754×1240 (cover center-crop + latar putih untuk PNG transparan)
      // agar 100% WYSIWYG antara canvas editor & hasil cetak PDF, serta kompatibel dengan pdf-lib embedJpg.
      const TARGET_W = 1754;
      const TARGET_H = 1240;
      const offscreen = document.createElement("canvas");
      offscreen.width = TARGET_W;
      offscreen.height = TARGET_H;
      const ctx = offscreen.getContext("2d");
      if (!ctx) throw new Error("Browser tidak mendukung pemrosesan canvas gambar.");

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, TARGET_W, TARGET_H);

      const rasioTarget = TARGET_W / TARGET_H;
      const rasioAsli = wAsli / hAsli;
      let sx = 0,
        sy = 0,
        sw = wAsli,
        sh = hAsli;
      if (rasioAsli > rasioTarget) {
        sw = hAsli * rasioTarget;
        sx = (wAsli - sw) / 2;
      } else {
        sh = wAsli / rasioTarget;
        sy = (hAsli - sh) / 2;
      }
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, TARGET_W, TARGET_H);

      let blobHasil = await new Promise<Blob | null>((resolve) =>
        offscreen.toBlob((b) => resolve(b), "image/jpeg", 0.9)
      );
      if (blobHasil && blobHasil.size > 1.8 * 1024 * 1024) {
        blobHasil = await new Promise<Blob | null>((resolve) =>
          offscreen.toBlob((b) => resolve(b), "image/jpeg", 0.8)
        );
      }
      if (!blobHasil) {
        throw new Error("Gagal mengonversi gambar desain sertifikat.");
      }

      const fd = new FormData();
      fd.append(
        "file",
        new File([blobHasil], "desain-sertifikat-a4.jpg", { type: "image/jpeg" })
      );

      const res = await fetch("/api/admin/template-sertifikat/latar", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal mengunggah desain latar.");
      }

      setTemplate((prev) => ({
        ...prev,
        latar_path: json.url,
        lebar_asli: TARGET_W,
        tinggi_asli: TARGET_H,
      }));
      const selisihRasio = Math.abs(rasioAsli - rasioTarget) / rasioTarget;
      setPesanSukses(
        selisihRasio > 0.12
          ? `Latar terpasang & otomatis disesuaikan ke A4 Landscape (${json.ukuran_kb} KB). Klik "Simpan Desain" untuk menerapkannya.`
          : `Desain latar berhasil diunggah (${json.ukuran_kb} KB). Klik "Simpan Desain" untuk menerapkannya.`
      );
    } catch (err: unknown) {
      setPesanError(
        err instanceof Error ? err.message : "Gagal memproses desain latar."
      );
    } finally {
      setSedangUnggahLatar(false);
    }
  };

  const tanganiResetLatarBawaan = () => {
    setTemplate((prev) => ({
      ...prev,
      latar_path: LATAR_DEFAULT_SERTIFIKAT,
      lebar_asli: 1754,
      tinggi_asli: 1240,
    }));
    setPesanSukses(
      'Latar dikembalikan ke desain bawaan. Klik "Simpan Desain" untuk menyimpan perubahan.'
    );
  };

  const tanganiTapPipetCanvas = async (
    e: React.MouseEvent<HTMLDivElement>
  ) => {
    if (!modePipetCanvas || !canvasRef.current || !elemenTerpilihId) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const rasioX = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const rasioY = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));

    const sumber = (template.latar_path || LATAR_DEFAULT_SERTIFIKAT).trim();
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.crossOrigin = "anonymous";
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = sumber;
      });

      const off = document.createElement("canvas");
      off.width = img.naturalWidth || 1754;
      off.height = img.naturalHeight || 1240;
      const ctx = off.getContext("2d");
      if (!ctx) throw new Error("Canvas tidak tersedia");

      const targetAspect = rect.width / rect.height;
      const imgAspect = off.width / off.height;
      let sx = 0,
        sy = 0,
        sw = off.width,
        sh = off.height;
      if (imgAspect > targetAspect) {
        sw = off.height * targetAspect;
        sx = (off.width - sw) / 2;
      } else {
        sh = off.width / targetAspect;
        sy = (off.height - sh) / 2;
      }

      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, off.width, off.height);
      const px = Math.min(off.width - 1, Math.max(0, Math.floor(rasioX * off.width)));
      const py = Math.min(off.height - 1, Math.max(0, Math.floor(rasioY * off.height)));
      const pixel = ctx.getImageData(px, py, 1, 1).data;
      const hex = `#${[pixel[0], pixel[1], pixel[2]]
        .map((n) => n.toString(16).padStart(2, "0"))
        .join("")
        .toUpperCase()}`;

      perbaruiElemen(elemenTerpilihId, { warna: hex });
      setModePipetCanvas(false);
    } catch {
      setModePipetCanvas(false);
      setPesanError(
        "Tidak dapat mengambil warna dari gambar latar ini karena kebijakan CORS. Gunakan area spektrum warna."
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Floating Toast Notifikasi */}
      <ToastNotifikasi
        pesanSukses={pesanSukses}
        pesanError={pesanError}
        judulSukses="Template Disimpan"
        onTutup={() => {
          setPesanSukses(null);
          setPesanError(null);
        }}
      />

      {/* Bar Aksi Toolbar Desainer SaaS 2026 */}
      <div className="glass-card rounded-2xl p-4 sm:p-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Pilih Sumber Data Contoh */}
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Pratinjau:
            </span>
            <select
              value={sumberData}
              onChange={(e) => setSumberData(e.target.value)}
              className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800/90 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white focus:border-[#2563eb] focus:outline-none"
            >
              <option value="dummy">Data Contoh (Fatih Al-Farisi)</option>
              {daftarContohLulus.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nama_peserta} ({p.nilai})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={tambahElemenTeks}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-800/90 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-all cursor-pointer"
          >
            <Plus className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <span>Tambah Teks</span>
          </button>

          {/* Ganti / Reset Latar Desain Sendiri */}
          <label
            title="Unggah desain latar sendiri (PNG/JPG/WebP, Landscape A4)"
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-800/90 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-all cursor-pointer ${sedangUnggahLatar ? "opacity-60 pointer-events-none" : ""
              }`}
          >
            {sedangUnggahLatar ? (
              <RefreshCw className="h-4 w-4 animate-spin text-blue-600 dark:text-blue-400" />
            ) : (
              <ImageIcon className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            )}
            <span>{sedangUnggahLatar ? "Mengunggah..." : "Ganti Latar"}</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={sedangUnggahLatar}
              onChange={tanganiUnggahLatar}
              className="hidden"
            />
          </label>

          {template.latar_path &&
            template.latar_path !== LATAR_DEFAULT_SERTIFIKAT &&
            template.latar_path !== "/sertifikat-dummy.png" && (
            <button
              type="button"
              onClick={tanganiResetLatarBawaan}
              title="Kembalikan ke latar sertifikat bawaan"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/80 dark:bg-amber-950/40 px-3 py-2 text-xs font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50 transition-all cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Reset Latar</span>
            </button>
          )}

          {/* Tombol Undo & Redo */}
          <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 p-0.5">
            <button
              type="button"
              onClick={tanganiUndo}
              disabled={riwayatUndo.length === 0}
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <Undo2 className="h-4 w-4" />
              <span className="hidden sm:inline">Undo</span>
            </button>
            <div className="h-5 w-px bg-slate-200 dark:bg-slate-700" />
            <button
              type="button"
              onClick={tanganiRedo}
              disabled={riwayatRedo.length === 0}
              title="Redo (Ctrl+Y)"
              aria-label="Redo"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <Redo2 className="h-4 w-4" />
              <span className="hidden sm:inline">Redo</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {dataPratinjau.id !== "dummy" && (
            <button
              type="button"
              onClick={async () => {
                const res = await fetch(
                  `/api/sertifikat/unduh?percobaan_id=${dataPratinjau.id}&format=pdf`
                );
                if (!res.ok) return;
                const blob = await res.blob();
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = buatNamaFileSertifikat(
                  dataPratinjau.nama_peserta,
                  dataPratinjau.judul_ujian,
                  "pdf"
                );
                document.body.appendChild(a);
                a.click();
                a.remove();
                URL.revokeObjectURL(url);
              }}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/50 px-4 py-2 text-xs font-bold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>Uji PDF Real</span>
            </button>
          )}

          <button
            type="button"
            onClick={tanganiSimpan}
            disabled={sedangSimpan}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2 text-xs sm:text-sm font-bold text-white shadow-md shadow-blue-600/25 transition-all hover:from-blue-500 hover:to-indigo-500 disabled:opacity-50 cursor-pointer"
          >
            {sedangSimpan ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                <span>Menyimpan...</span>
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                <span>Simpan Desain</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* ==================================================================== *
       *  LAYOUT UTAMA: CANVAS PRATINJAU + PANEL INSPEKTOR                    *
       * ==================================================================== */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* KOLOM KIRI: CANVAS PRATINJAU INTERAKTIF (8 Kolom) */}
        <div className="lg:col-span-8 space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Workspace Canvas (A4 Landscape 1754 x 1240) • Tarik elemen untuk memindahkan
            </span>
            <span className="text-xs text-[#2563eb] font-bold">
              {template.elemen_json.length} Elemen Aktif
            </span>
          </div>

          {/* Wrapper Rasio Canvas */}
          <div className="rounded-3xl border border-slate-200/80 p-3 sm:p-5 bg-slate-900/5 shadow-inner space-y-2.5">
            {modePipetCanvas && (
              <div className="flex items-center justify-between gap-2 rounded-2xl bg-blue-600 text-white px-3.5 py-2 text-xs font-bold shadow-md">
                <div className="flex items-center gap-2 min-w-0">
                  <Pipette className="h-4 w-4 shrink-0 animate-bounce" />
                  <span className="truncate">
                    Mode Pipet Aktif — Tap titik warna pada gambar sertifikat
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setModePipetCanvas(false)}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/20 hover:bg-white/30 px-2.5 py-1 text-[11px] font-bold shrink-0 cursor-pointer"
                >
                  <X className="h-3 w-3" />
                  Batal
                </button>
              </div>
            )}

            <div
              ref={canvasRef}
              onPointerMove={onPointerMoveCanvas}
              onPointerUp={onPointerUpCanvas}
              className={`relative w-full aspect-[1754/1240] [container-type:inline-size] rounded-2xl bg-white shadow-2xl overflow-hidden touch-none select-none border ${modePipetCanvas
                  ? "border-blue-500 ring-2 ring-blue-500/40"
                  : "border-slate-200"
                }`}
              style={{
                backgroundImage: template.latar_path
                  ? `url('${template.latar_path}')`
                  : undefined,
                backgroundSize: "cover",
                backgroundPosition: "center",
              }}
            >
              {/* Lapisan Tap Pipet Khusus Mode Pipet Canvas (Mobile / Safari / Firefox) */}
              {modePipetCanvas && (
                <div
                  onClick={tanganiTapPipetCanvas}
                  className="absolute inset-0 z-30 cursor-crosshair bg-blue-500/5"
                  title="Tap untuk ambil warna di titik ini"
                />
              )}
              {/* Elemen-elemen di Canvas */}
              {template.elemen_json.map((el) => {
                const terpilih = el.id === elemenTerpilihId;
                const baseWeightNum =
                  el.font_weight === "bold"
                    ? 700
                    : el.font_weight === "normal"
                      ? 400
                      : parseInt(el.font_weight, 10) || 400;
                const baseBold = baseWeightNum >= 600;
                const baseItalic = (el.font_style || "normal").toLowerCase() === "italic";
                const paragrafTampil =
                  el.jenis === "qr_code"
                    ? []
                    : parseTeksBergayaSertifikat(
                      el.teks_kustom || el.placeholder || "",
                      baseBold,
                      baseItalic
                    ).map((par) =>
                      par.map((seg) => ({
                        ...seg,
                        teks: substitusiPlaceholderPratinjau(seg.teks),
                      }))
                    );

                return (
                  <div
                    key={el.id}
                    onPointerDown={(e) => onPointerDownElemen(e, el.id)}
                    className={`
                      absolute cursor-move transition-shadow
                      ${terpilih
                        ? "ring-2 ring-[#2563eb] ring-offset-2 bg-[#2563eb]/10 rounded-xl shadow-lg z-20"
                        : "hover:ring-1 hover:ring-blue-300 z-10"
                      }
                    `}
                    style={{
                      left: `${el.x_persen}%`,
                      top: `${el.y_persen}%`,
                      transform:
                        el.text_align === "center"
                          ? "translate(-50%, -50%)"
                          : el.text_align === "right"
                            ? "translate(-100%, -50%)"
                            : "translate(0, -50%)",
                      width: `${el.lebar_persen}%`,
                      textAlign: el.text_align,
                    }}
                  >
                    {/* Badge Lebar Live saat menarik resize handle */}
                    {sedangResizeId === el.id && (
                      <div className="pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#2563eb] px-2.5 py-0.5 text-[10px] font-bold text-white shadow-md z-30">
                        {el.jenis === "qr_code" ? "Ukuran QR" : "Batas Lebar"}: {el.lebar_persen}%
                      </div>
                    )}

                    {/* Resize Handles saat elemen aktif */}
                    {terpilih && el.jenis === "qr_code" && (
                      <>
                        <div
                          onPointerDown={(e) => onPointerDownResize(e, el, "sudut-kiri-atas")}
                          title="Tarik untuk mengubah ukuran QR"
                          className="absolute -top-2 -left-2 z-30 h-4 w-4 rounded-full border-2 border-[#2563eb] bg-white shadow-md cursor-nwse-resize hover:scale-125 transition-transform"
                        />
                        <div
                          onPointerDown={(e) => onPointerDownResize(e, el, "sudut-kanan-atas")}
                          title="Tarik untuk mengubah ukuran QR"
                          className="absolute -top-2 -right-2 z-30 h-4 w-4 rounded-full border-2 border-[#2563eb] bg-white shadow-md cursor-nesw-resize hover:scale-125 transition-transform"
                        />
                        <div
                          onPointerDown={(e) => onPointerDownResize(e, el, "sudut-kiri-bawah")}
                          title="Tarik untuk mengubah ukuran QR"
                          className="absolute -bottom-2 -left-2 z-30 h-4 w-4 rounded-full border-2 border-[#2563eb] bg-white shadow-md cursor-nesw-resize hover:scale-125 transition-transform"
                        />
                        <div
                          onPointerDown={(e) => onPointerDownResize(e, el, "sudut-kanan-bawah")}
                          title="Tarik untuk mengubah ukuran QR"
                          className="absolute -bottom-2 -right-2 z-30 h-4 w-4 rounded-full border-2 border-[#2563eb] bg-white shadow-md cursor-nwse-resize hover:scale-125 transition-transform"
                        />
                      </>
                    )}

                    {terpilih && el.jenis !== "qr_code" && (
                      <>
                        <div
                          onPointerDown={(e) => onPointerDownResize(e, el, "kiri")}
                          title="Tarik kiri/kanan untuk mengatur batas word-wrap"
                          className="absolute -left-2 top-1/2 -translate-y-1/2 z-30 h-7 w-2.5 rounded-full border-2 border-[#2563eb] bg-white shadow-md cursor-ew-resize hover:scale-110 transition-transform"
                        />
                        <div
                          onPointerDown={(e) => onPointerDownResize(e, el, "kanan")}
                          title="Tarik kiri/kanan untuk mengatur batas word-wrap"
                          className="absolute -right-2 top-1/2 -translate-y-1/2 z-30 h-7 w-2.5 rounded-full border-2 border-[#2563eb] bg-white shadow-md cursor-ew-resize hover:scale-110 transition-transform"
                        />
                      </>
                    )}

                    {el.jenis === "qr_code" ? (
                      <div className="relative w-full aspect-square flex items-center justify-center p-[8%] bg-white/95 rounded-xl border border-slate-200 shadow-sm">
                        <QrCode className="w-full h-full text-slate-900" />
                        <span className="pointer-events-none absolute flex h-[24%] w-[24%] items-center justify-center rounded-md bg-white p-[3%] shadow-xs ring-1 ring-slate-200">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={logoUrl?.trim() || "/pwa-icon/192"}
                            alt="Ikon Situs"
                            className="h-full w-full rounded-sm object-cover"
                          />
                        </span>
                      </div>
                    ) : (
                      <div
                        style={{
                          fontFamily: el.font_family,
                          fontSize: `${(
                            ((el.font_size_pt * FAKTOR_SKALA_FONT_SERTIFIKAT) /
                              LEBAR_PDF_SERTIFIKAT) *
                            100
                          ).toFixed(4)}cqw`,
                          fontWeight: baseWeightNum,
                          fontStyle: el.font_style,
                          color: el.warna,
                          whiteSpace: el.word_wrap ? "normal" : "nowrap",
                          lineHeight: 1.25,
                        }}
                      >
                        {paragrafTampil.map((par, idxPar) => (
                          <div key={idxPar}>
                            {par.length === 0
                              ? "\u00A0"
                              : par.map((seg, idxSeg) => (
                                <span
                                  key={idxSeg}
                                  style={{
                                    fontWeight: seg.bold
                                      ? Math.max(700, baseWeightNum)
                                      : 400,
                                    fontStyle: seg.italic ? "italic" : "normal",
                                    color: seg.warna || el.warna,
                                  }}
                                >
                                  {seg.teks}
                                </span>
                              ))}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* KOLOM KANAN: INSPEKTOR PENGATURAN ELEMEN (4 Kolom) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="glass-card rounded-3xl p-5 sm:p-6 shadow-xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 pb-3.5">
              <div className="flex items-center gap-2">
                <Settings2 className="h-4 w-4 text-[#2563eb] dark:text-blue-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Inspektor Elemen
                </h3>
              </div>

              {elemenTerpilih && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => duplikasiElemen(elemenTerpilih)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:text-blue-600 transition-colors"
                    title="Duplikasi Elemen"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => hapusElemen(elemenTerpilih.id)}
                    className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                    title="Hapus Elemen"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>

            {elemenTerpilih ? (
              <div className="space-y-4 text-xs">
                {elemenTerpilih.jenis === "qr_code" ? (
                  <div className="rounded-2xl border border-blue-200/80 dark:border-blue-800/60 bg-blue-50/50 dark:bg-blue-950/30 p-3.5 space-y-3">
                    <div className="flex items-center gap-2 text-blue-800 dark:text-blue-300 font-bold">
                      <QrCode className="h-4 w-4 shrink-0" />
                      <span>QR Code Verifikasi Terenkripsi</span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                      Tarik sudut kotak QR langsung di canvas atau geser slider di bawah untuk mengubah ukurannya.
                    </p>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-slate-700 dark:text-slate-300">
                          Ukuran QR (% Canvas)
                        </span>
                        <span className="font-bold text-blue-600 dark:text-blue-400">
                          {elemenTerpilih.lebar_persen}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={6}
                        max={30}
                        value={elemenTerpilih.lebar_persen}
                        onChange={(e) =>
                          perbaruiElemen(elemenTerpilih.id, {
                            lebar_persen: Number(e.target.value),
                          })
                        }
                        className="w-full accent-[#2563eb] cursor-pointer"
                      />
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Editor Teks WYSIWYG (Bold, Italic, & Warna Inline tanpa kode mentah) */}
                    <EditorTeksSertifikat
                      key={elemenTerpilih.id}
                      nilai={elemenTerpilih.teks_kustom ?? elemenTerpilih.placeholder}
                      warnaGlobal={elemenTerpilih.warna}
                      onChange={(markupBaru) =>
                        perbaruiElemen(elemenTerpilih.id, {
                          teks_kustom: markupBaru,
                        })
                      }
                    />

                    {/* Font Family (15 Curated Google Fonts) */}
                    <div>
                      <label className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider block mb-1.5">
                        Font Family (15 Google Fonts)
                      </label>
                      <select
                        value={elemenTerpilih.font_family}
                        onChange={(e) =>
                          perbaruiElemen(elemenTerpilih.id, {
                            font_family: e.target.value,
                          })
                        }
                        className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white px-3 py-2 text-xs font-semibold focus:border-[#2563eb] focus:outline-none"
                      >
                        {DAFTAR_GOOGLE_FONTS.map((font) => (
                          <option key={font} value={font} style={{ fontFamily: font }}>
                            {font}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Ukuran Font & Warna */}
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider block mb-1.5">
                          Ukuran (pt)
                        </label>
                        <input
                          type="number"
                          min={8}
                          max={72}
                          value={elemenTerpilih.font_size_pt}
                          onChange={(e) =>
                            perbaruiElemen(elemenTerpilih.id, {
                              font_size_pt: Number(e.target.value),
                            })
                          }
                          className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white px-3 py-2 text-xs font-bold focus:border-[#2563eb] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider block mb-1.5">
                          Warna Teks
                        </label>
                        <PemilihWarnaSertifikat
                          nilai={elemenTerpilih.warna}
                          onChange={(hexBaru) =>
                            perbaruiElemen(elemenTerpilih.id, { warna: hexBaru })
                          }
                          onAktifkanPipetCanvas={aktifkanPipetCanvas}
                        />
                      </div>
                    </div>

                    {/* Gaya & Ketebalan Font */}
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider block mb-1.5">
                          Ketebalan
                        </label>
                        <select
                          value={elemenTerpilih.font_weight}
                          onChange={(e) =>
                            perbaruiElemen(elemenTerpilih.id, {
                              font_weight: e.target.value as any,
                            })
                          }
                          className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white px-3 py-2 text-xs font-semibold"
                        >
                          <option value="normal">Normal (400)</option>
                          <option value="600">Semi Bold (600)</option>
                          <option value="bold">Bold (700)</option>
                          <option value="800">Extra Bold (800)</option>
                        </select>
                      </div>

                      <div>
                        <label className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider block mb-1.5">
                          Gaya Font
                        </label>
                        <select
                          value={elemenTerpilih.font_style}
                          onChange={(e) =>
                            perbaruiElemen(elemenTerpilih.id, {
                              font_style: e.target.value as any,
                            })
                          }
                          className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white px-3 py-2 text-xs font-semibold"
                        >
                          <option value="normal">Normal</option>
                          <option value="italic">Italic (Miring)</option>
                        </select>
                      </div>
                    </div>

                    {/* Perataan Teks & Word Wrap */}
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider block mb-1.5">
                          Rata Teks
                        </label>
                        <select
                          value={elemenTerpilih.text_align}
                          onChange={(e) =>
                            perbaruiElemen(elemenTerpilih.id, {
                              text_align: e.target.value as any,
                            })
                          }
                          className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white px-3 py-2 text-xs font-semibold"
                        >
                          <option value="center">Tengah (Center)</option>
                          <option value="left">Kiri (Left)</option>
                          <option value="right">Kanan (Right)</option>
                        </select>
                      </div>

                      <div className="flex flex-col justify-end">
                        <label className="flex items-center gap-2 cursor-pointer pb-2.5">
                          <input
                            type="checkbox"
                            checked={elemenTerpilih.word_wrap}
                            onChange={(e) =>
                              perbaruiElemen(elemenTerpilih.id, {
                                word_wrap: e.target.checked,
                              })
                            }
                            className="h-4 w-4 rounded accent-[#2563eb]"
                          />
                          <span className="font-bold text-slate-800 dark:text-slate-200">
                            Word Wrap
                          </span>
                        </label>
                      </div>
                    </div>
                  </>
                )}

                {/* Posisi Koordinat Persen & Lebar */}
                <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 p-3.5 space-y-2">
                  <span className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider block">
                    Koordinat & Ukuran (% Canvas)
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 font-bold">X:</span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={elemenTerpilih.x_persen}
                        onChange={(e) =>
                          perbaruiElemen(elemenTerpilih.id, {
                            x_persen: Number(e.target.value),
                          })
                        }
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white p-1.5 text-center font-bold"
                      />
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 font-bold">Y:</span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={elemenTerpilih.y_persen}
                        onChange={(e) =>
                          perbaruiElemen(elemenTerpilih.id, {
                            y_persen: Number(e.target.value),
                          })
                        }
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white p-1.5 text-center font-bold"
                      />
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 font-bold">Lebar:</span>
                      <input
                        type="number"
                        min={5}
                        max={100}
                        value={elemenTerpilih.lebar_persen}
                        onChange={(e) =>
                          perbaruiElemen(elemenTerpilih.id, {
                            lebar_persen: Number(e.target.value),
                          })
                        }
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white p-1.5 text-center font-bold"
                      />
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-8 text-center text-xs text-slate-400">
                Pilih atau klik salah satu elemen di canvas untuk mengatur properti teks dan posisinya.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
