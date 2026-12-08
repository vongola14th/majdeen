"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import Placeholder from "@tiptap/extension-placeholder";
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  List,
  ListOrdered,
  Paintbrush,
  Languages,
  Eye,
  EyeOff,
  Copy,
  Save,
  Undo2,
  Redo2,
  CheckCircle2,
  Circle,
  CheckSquare,
  Square,
} from "lucide-react";
import { parseDaftarJawaban } from "@/lib/jawaban";

/* ========================================================================== *
 *  TIPE                                                                       *
 * ========================================================================== */

/** Opsi jawaban A–D */
export type OpsiJawaban = "A" | "B" | "C" | "D";

/** Satu soal lengkap */
export interface DataSoal {
  id?: string;
  pertanyaan: string;
  opsi_a: string;
  opsi_b: string;
  opsi_c: string;
  opsi_d: string;
  jawaban_benar: string | null;
  penjelasan?: string;
  font_arab: "amiri" | "noto-naskh";
  arah_teks: "ltr" | "rtl";
}

const SOAL_KOSONG: DataSoal = {
  pertanyaan: "",
  opsi_a: "",
  opsi_b: "",
  opsi_c: "",
  opsi_d: "",
  jawaban_benar: null,
  penjelasan: "",
  font_arab: "amiri",
  arah_teks: "ltr",
};

/** Props untuk EditorSoal */
export interface EditorSoalProps {
  /** Data awal (edit mode) */
  dataSoalAwal?: Partial<DataSoal>;
  /** Callback ketika data berubah */
  onUbah?: (data: DataSoal) => void;
  /** Callback simpan */
  onSimpan?: (data: DataSoal) => Promise<void> | void;
  /** Callback duplikat */
  onDuplikat?: (data: DataSoal) => void;
  /** Kunci localStorage untuk auto-save draft */
  kunciDraft?: string;
}

/* ========================================================================== *
 *  WARNA                                                                      *
 * ========================================================================== */
const DAFTAR_WARNA = [
  "#0f172a", "#dc2626", "#ea580c", "#15803d",
  "#2563eb", "#7c3aed", "#db2777", "#0d9488",
];

/* ========================================================================== *
 *  TOOLBAR BUTTON                                                             *
 * ========================================================================== */
function TombolToolbar({
  onClick,
  aktif = false,
  disabled = false,
  judul,
  children,
}: {
  onClick: () => void;
  aktif?: boolean;
  disabled?: boolean;
  judul: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={judul}
      className={`
        min-w-[36px] min-h-[36px] p-1.5 rounded-md transition-colors
        flex items-center justify-center
        md:min-w-[32px] md:min-h-[32px]
        ${aktif
          ? "bg-biru-utama text-white shadow-sm"
          : "text-teks-sekunder hover:bg-biru-sangat-muda hover:text-biru-utama"
        }
        ${disabled ? "opacity-40 cursor-not-allowed" : "cursor-pointer"}
      `}
    >
      {children}
    </button>
  );
}

/* ========================================================================== *
 *  TOOLBAR                                                                    *
 * ========================================================================== */
function Toolbar({ editor }: { editor: Editor | null }) {
  const [warnaAktif, setWarnaAktif] = useState("#0f172a");
  const [bukaWarna, setBukaWarna] = useState(false);

  if (!editor) return null;

  return (
    <div className="flex flex-wrap items-center gap-0.5 p-2 border-b border-garis-kartu bg-biru-sangat-muda/50 rounded-t-xl">
      {/* Undo / Redo */}
      <TombolToolbar
        judul="Undo"
        onClick={() => editor.chain().focus().undo().run()}
        disabled={!editor.can().undo()}
      >
        <Undo2 size={16} />
      </TombolToolbar>
      <TombolToolbar
        judul="Redo"
        onClick={() => editor.chain().focus().redo().run()}
        disabled={!editor.can().redo()}
      >
        <Redo2 size={16} />
      </TombolToolbar>

      <span className="w-px h-5 bg-garis-kartu mx-1" />

      {/* Format teks */}
      <TombolToolbar
        judul="Tebal"
        aktif={editor.isActive("bold")}
        onClick={() => editor.chain().focus().toggleBold().run()}
      >
        <Bold size={16} />
      </TombolToolbar>
      <TombolToolbar
        judul="Miring"
        aktif={editor.isActive("italic")}
        onClick={() => editor.chain().focus().toggleItalic().run()}
      >
        <Italic size={16} />
      </TombolToolbar>
      <TombolToolbar
        judul="Garis Bawah"
        aktif={editor.isActive("underline")}
        onClick={() => editor.chain().focus().toggleUnderline().run()}
      >
        <UnderlineIcon size={16} />
      </TombolToolbar>
      <TombolToolbar
        judul="Coret"
        aktif={editor.isActive("strike")}
        onClick={() => editor.chain().focus().toggleStrike().run()}
      >
        <Strikethrough size={16} />
      </TombolToolbar>

      {/* Warna teks */}
      <div className="relative">
        <TombolToolbar
          judul="Warna Teks"
          aktif={bukaWarna}
          onClick={() => setBukaWarna(!bukaWarna)}
        >
          <Paintbrush size={16} />
        </TombolToolbar>
        {bukaWarna && (
          <div className="absolute top-full left-0 mt-1 p-2 bg-white dark:bg-slate-900 border border-garis-kartu dark:border-slate-700 rounded-xl shadow-xl z-50 grid grid-cols-4 gap-1">
            {DAFTAR_WARNA.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => {
                  editor.chain().focus().setColor(w).run();
                  setWarnaAktif(w);
                  setBukaWarna(false);
                }}
                className={`w-6 h-6 rounded-full border-2 transition-transform hover:scale-110 ${
                  warnaAktif === w ? "border-biru-utama ring-2 ring-biru-muda" : "border-garis-kartu dark:border-slate-600"
                }`}
                style={{ backgroundColor: w }}
                title={w}
              />
            ))}
          </div>
        )}
      </div>

      <span className="w-px h-5 bg-garis-kartu mx-1" />

      {/* Alignment */}
      <TombolToolbar
        judul="Rata Kiri"
        aktif={editor.isActive({ textAlign: "left" })}
        onClick={() => editor.chain().focus().setTextAlign("left").run()}
      >
        <AlignLeft size={16} />
      </TombolToolbar>
      <TombolToolbar
        judul="Rata Tengah"
        aktif={editor.isActive({ textAlign: "center" })}
        onClick={() => editor.chain().focus().setTextAlign("center").run()}
      >
        <AlignCenter size={16} />
      </TombolToolbar>
      <TombolToolbar
        judul="Rata Kanan"
        aktif={editor.isActive({ textAlign: "right" })}
        onClick={() => editor.chain().focus().setTextAlign("right").run()}
      >
        <AlignRight size={16} />
      </TombolToolbar>

      <span className="w-px h-5 bg-garis-kartu mx-1" />

      {/* List */}
      <TombolToolbar
        judul="Daftar Poin"
        aktif={editor.isActive("bulletList")}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
      >
        <List size={16} />
      </TombolToolbar>
      <TombolToolbar
        judul="Daftar Angka"
        aktif={editor.isActive("orderedList")}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
      >
        <ListOrdered size={16} />
      </TombolToolbar>
    </div>
  );
}

/* ========================================================================== *
 *  PREVIEW SOAL (KARTU SISWA)                                                *
 * ========================================================================== */
function PreviewSoal({
  data,
  fontClass,
}: {
  data: DataSoal;
  fontClass: string;
}) {
  const opsiLabel: OpsiJawaban[] = ["A", "B", "C", "D"];
  const opsiKey: (keyof DataSoal)[] = ["opsi_a", "opsi_b", "opsi_c", "opsi_d"];

  return (
    <div
      className={`rounded-2xl border border-garis-kartu dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm ${fontClass}`}
      dir={data.arah_teks}
    >
      <p className="text-xs font-semibold text-teks-sekunder dark:text-slate-400 mb-2 uppercase tracking-wider">
        Pratinjau Kartu Siswa
      </p>

      {/* Soal */}
      <div
        className="prose prose-sm dark:prose-invert max-w-none mb-4 leading-relaxed text-slate-900 dark:text-slate-100"
        dangerouslySetInnerHTML={{ __html: data.pertanyaan || '<span class="text-gray-400">Ketik soal di atas…</span>' }}
      />

      {/* Opsi */}
      {parseDaftarJawaban(data.jawaban_benar).length > 1 && (
        <div className="mb-2.5 inline-flex items-center gap-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/60 px-2.5 py-1 text-xs font-bold text-blue-700 dark:text-blue-300">
          <CheckSquare size={14} />
          <span>
            Pilih {parseDaftarJawaban(data.jawaban_benar).length} jawaban benar
          </span>
        </div>
      )}
      <div className="space-y-2">
        {opsiLabel.map((label, i) => {
          const isi = data[opsiKey[i]] as string;
          const daftarBenar = parseDaftarJawaban(data.jawaban_benar);
          const benar = daftarBenar.includes(label);
          const adalahMulti = daftarBenar.length > 1;
          return (
            <div
              key={label}
              className={`
                flex items-start gap-3 rounded-xl border px-3 py-2.5
                min-h-[48px] transition-colors
                ${benar
                  ? "border-hijau-sukses bg-hijau-latar dark:bg-emerald-950/40 dark:border-emerald-700"
                  : "border-garis-kartu dark:border-slate-800 bg-white dark:bg-slate-900/80 text-slate-800 dark:text-slate-200"
                }
              `}
            >
              <span
                className={`
                  flex-shrink-0 w-7 h-7 ${adalahMulti ? "rounded-lg" : "rounded-full"} flex items-center justify-center
                  text-sm font-bold mt-0.5
                  ${benar
                    ? "bg-hijau-sukses text-white"
                    : "bg-biru-muda text-biru-utama"
                  }
                `}
              >
                {label}
              </span>
              <span
                className="flex-1 text-sm leading-relaxed pt-0.5"
                dangerouslySetInnerHTML={{ __html: isi || '<span class="text-gray-300">—</span>' }}
              />
            </div>
          );
        })}
      </div>

      {/* Penjelasan */}
      {data.penjelasan && (
        <div className="mt-4 p-3 bg-biru-sangat-muda rounded-lg text-sm text-teks-sekunder">
          <span className="font-semibold text-biru-utama">Penjelasan:</span>{" "}
          <span dangerouslySetInnerHTML={{ __html: data.penjelasan }} />
        </div>
      )}
    </div>
  );
}

/* ========================================================================== *
 *  MINI EDITOR (DIPISAH KE LUAR AGAR TIDAK RE-MOUNT TIAP KETIK 1 HURUF)     *
 * ========================================================================== */
function MiniEditor({
  bidang,
  placeholder,
  konten,
  arahTeks,
  fontClass,
  onUbahKonten,
  onFokus,
}: {
  bidang: "opsi_a" | "opsi_b" | "opsi_c" | "opsi_d" | "penjelasan";
  placeholder: string;
  konten: string;
  arahTeks: "ltr" | "rtl";
  fontClass: string;
  onUbahKonten: (bidang: "opsi_a" | "opsi_b" | "opsi_c" | "opsi_d" | "penjelasan", html: string) => void;
  onFokus: (bidang: "opsi_a" | "opsi_b" | "opsi_c" | "opsi_d" | "penjelasan") => void;
}) {
  const miniEditor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: false }),
      TextStyle,
      Color,
      Placeholder.configure({ placeholder }),
    ],
    content: konten,
    onUpdate({ editor }) {
      onUbahKonten(bidang, editor.getHTML());
    },
    onFocus() {
      onFokus(bidang);
    },
    editorProps: {
      attributes: {
        class: `prose prose-sm dark:prose-invert max-w-none focus:outline-none min-h-[44px] p-2.5 text-slate-900 dark:text-slate-100 ${fontClass}`,
        dir: arahTeks,
      },
    },
  });

  useEffect(() => {
    if (miniEditor) {
      miniEditor.setOptions({
        editorProps: {
          attributes: {
            class: `prose prose-sm dark:prose-invert max-w-none focus:outline-none min-h-[44px] p-2.5 text-slate-900 dark:text-slate-100 ${fontClass}`,
            dir: arahTeks,
          },
        },
      });
    }
  }, [miniEditor, arahTeks, fontClass]);

  useEffect(() => {
    if (miniEditor && !miniEditor.isFocused && konten !== miniEditor.getHTML()) {
      miniEditor.commands.setContent(konten || "", { emitUpdate: false });
    }
  }, [miniEditor, konten]);

  return <EditorContent editor={miniEditor} />;
}

/* ========================================================================== *
 *  KOMPONEN UTAMA: EditorSoal                                                *
 * ========================================================================== */
export default function EditorSoal({
  dataSoalAwal,
  onUbah,
  onSimpan,
  onDuplikat,
  kunciDraft = "arkana_draft_soal",
}: EditorSoalProps) {
  /* ---- State ---- */
  const [data, setData] = useState<DataSoal>(() => {
    // Coba muat draft dari localStorage
    if (typeof window !== "undefined") {
      try {
        const draft = localStorage.getItem(kunciDraft);
        if (draft && !dataSoalAwal) return JSON.parse(draft) as DataSoal;
      } catch { /* abaikan */ }
    }
    return { ...SOAL_KOSONG, ...dataSoalAwal };
  });

  const [multiJawaban, setMultiJawaban] = useState<boolean>(
    () => parseDaftarJawaban(data.jawaban_benar).length > 1
  );
  const [tampilPreview, setTampilPreview] = useState(false);
  const [sedangSimpan, setSedangSimpan] = useState(false);
  const [pesanSimpan, setPesanSimpan] = useState<string | null>(null);
  const [editorAktif, setEditorAktif] = useState<
    "pertanyaan" | "opsi_a" | "opsi_b" | "opsi_c" | "opsi_d" | "penjelasan"
  >("pertanyaan");

  /* ---- Font class ---- */
  const fontClass = useMemo(
    () =>
      data.font_arab === "amiri"
        ? "font-[Amiri]"
        : "font-[Noto_Naskh_Arabic]",
    [data.font_arab]
  );

  /* ---- Perbarui data & panggil onUbah ---- */
  const perbarui = useCallback(
    (parsial: Partial<DataSoal>) => {
      setData((prev) => {
        const baru = { ...prev, ...parsial };
        onUbah?.(baru);
        return baru;
      });
    },
    [onUbah]
  );

  /* ---- Auto-save ke localStorage (debounce 800ms) ---- */
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(kunciDraft, JSON.stringify(data));
      } catch { /* penuh? abaikan */ }
    }, 800);
    return () => clearTimeout(timer);
  }, [data, kunciDraft]);

  /* ---- Tiptap Editor (Pertanyaan — utama) ---- */
  const editorPertanyaan = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit,
      TextStyle,
      Color,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Placeholder.configure({ placeholder: "Tulis pertanyaan soal di sini…" }),
    ],
    content: data.pertanyaan,
    onUpdate({ editor }) {
      perbarui({ pertanyaan: editor.getHTML() });
    },
    editorProps: {
      attributes: {
        class: `prose prose-sm dark:prose-invert max-w-none focus:outline-none min-h-[100px] p-3 text-slate-900 dark:text-slate-100 ${fontClass}`,
        dir: data.arah_teks,
      },
    },
  });

  const tanganiUbahMini = useCallback(
    (
      bidang: "opsi_a" | "opsi_b" | "opsi_c" | "opsi_d" | "penjelasan",
      html: string
    ) => {
      perbarui({ [bidang]: html });
    },
    [perbarui]
  );

  /* ---- Sinkronisasi direction untuk editor utama ---- */
  useEffect(() => {
    if (editorPertanyaan) {
      editorPertanyaan.setOptions({
        editorProps: {
          attributes: {
            class: `prose prose-sm dark:prose-invert max-w-none focus:outline-none min-h-[100px] p-3 text-slate-900 dark:text-slate-100 ${fontClass}`,
            dir: data.arah_teks,
          },
        },
      });
    }
  }, [editorPertanyaan, data.arah_teks, fontClass]);

  /* ---- Simpan ---- */
  const tanganiSimpan = async () => {
    if (!onSimpan) return;
    setSedangSimpan(true);
    setPesanSimpan(null);
    try {
      await onSimpan(data);
      setPesanSimpan("Tersimpan!");
      // Hapus draft setelah berhasil simpan
      try { localStorage.removeItem(kunciDraft); } catch { /* abaikan */ }
      setTimeout(() => setPesanSimpan(null), 2500);
    } catch (err: unknown) {
      const pesan = err instanceof Error ? err.message : "Gagal menyimpan";
      setPesanSimpan(pesan);
    } finally {
      setSedangSimpan(false);
    }
  };

  /* ---- Duplikat ---- */
  const tanganiDuplikat = () => {
    const salinan: DataSoal = { ...data, id: undefined };
    onDuplikat?.(salinan);
  };

  /* ---- Label opsi ---- */
  const opsiConfig: {
    label: OpsiJawaban;
    bidang: "opsi_a" | "opsi_b" | "opsi_c" | "opsi_d";
    placeholder: string;
  }[] = [
    { label: "A", bidang: "opsi_a", placeholder: "Opsi A…" },
    { label: "B", bidang: "opsi_b", placeholder: "Opsi B…" },
    { label: "C", bidang: "opsi_c", placeholder: "Opsi C…" },
    { label: "D", bidang: "opsi_d", placeholder: "Opsi D…" },
  ];

  /* ======================================================================== *
   *  RENDER                                                                   *
   * ======================================================================== */
  return (
    <div className="space-y-4">
      {/* ---- Bar Atas: RTL/LTR, Font, Preview ---- */}
      <div className="flex flex-wrap items-center gap-2">
        {/* RTL / LTR */}
        <button
          type="button"
          onClick={() =>
            perbarui({ arah_teks: data.arah_teks === "ltr" ? "rtl" : "ltr" })
          }
          className={`
            inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium
            rounded-lg border transition-colors min-h-[36px]
            ${data.arah_teks === "rtl"
              ? "border-biru-utama bg-biru-muda text-biru-utama"
              : "border-garis-kartu dark:border-slate-700 bg-white dark:bg-slate-900 text-teks-sekunder dark:text-slate-300 hover:bg-biru-sangat-muda dark:hover:bg-slate-800"
            }
          `}
        >
          <Languages size={14} />
          {data.arah_teks === "rtl" ? "RTL (Arab)" : "LTR (Latin)"}
        </button>

        {/* Font Arab */}
        <select
          value={data.font_arab}
          onChange={(e) =>
            perbarui({ font_arab: e.target.value as "amiri" | "noto-naskh" })
          }
          className="text-xs border border-garis-kartu dark:border-slate-700 rounded-lg px-2 py-1.5 bg-white dark:bg-slate-900 dark:text-white min-h-[36px]
                     focus:ring-2 focus:ring-biru-muda focus:border-biru-utama"
        >
          <option value="amiri">Amiri</option>
          <option value="noto-naskh">Noto Naskh Arabic</option>
        </select>

        <div className="flex-1" />

        {/* Toggle Preview */}
        <button
          type="button"
          onClick={() => setTampilPreview(!tampilPreview)}
          className={`
            inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium
            rounded-lg border transition-colors min-h-[36px]
            ${tampilPreview
              ? "border-biru-utama bg-biru-muda text-biru-utama"
              : "border-garis-kartu dark:border-slate-700 bg-white dark:bg-slate-900 text-teks-sekunder dark:text-slate-300 hover:bg-biru-sangat-muda dark:hover:bg-slate-800"
            }
          `}
        >
          {tampilPreview ? <EyeOff size={14} /> : <Eye size={14} />}
          {tampilPreview ? "Tutup Preview" : "Preview"}
        </button>
      </div>

      {/* ---- Layout Editor + Preview ---- */}
      <div className={`grid gap-4 ${tampilPreview ? "lg:grid-cols-2" : "grid-cols-1"}`}>
        {/* == Kolom Kiri: Editor == */}
        <div className="space-y-4">
          {/* Pertanyaan */}
          <div className="rounded-xl border border-garis-kartu dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
            <Toolbar editor={editorPertanyaan} />
            <div onClick={() => { setEditorAktif("pertanyaan"); editorPertanyaan?.commands.focus(); }}>
              <EditorContent editor={editorPertanyaan} />
            </div>
          </div>

          {/* Opsi A–D */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-teks-sekunder dark:text-slate-400 uppercase tracking-wider">
                {multiJawaban
                  ? `Opsi Jawaban — centang 2 atau lebih jawaban benar (${parseDaftarJawaban(data.jawaban_benar).length} dipilih)`
                  : "Opsi Jawaban — klik lingkaran untuk menandai jawaban benar"}
              </p>

              {/* 1 Saklar Kecil Multi-Jawaban (default OFF) */}
              <button
                type="button"
                role="switch"
                aria-checked={multiJawaban}
                onClick={() => {
                  const aktifBaru = !multiJawaban;
                  setMultiJawaban(aktifBaru);
                  if (!aktifBaru) {
                    const daftar = parseDaftarJawaban(data.jawaban_benar);
                    if (daftar.length > 1) {
                      perbarui({ jawaban_benar: daftar[0] });
                    }
                  }
                }}
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:border-blue-400 transition-colors cursor-pointer"
                title="Aktifkan jika soal ini memiliki lebih dari 1 jawaban benar"
              >
                <span>Multi-Jawaban</span>
                <span
                  className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                    multiJawaban
                      ? "bg-blue-600"
                      : "bg-slate-300 dark:bg-slate-600"
                  }`}
                >
                  <span
                    className={`inline-block h-3 w-3 transform rounded-full bg-white shadow-xs transition-transform ${
                      multiJawaban ? "translate-x-3.5" : "translate-x-0.5"
                    }`}
                  />
                </span>
              </button>
            </div>

            {opsiConfig.map(({ label, bidang, placeholder }) => {
              const daftarBenar = parseDaftarJawaban(data.jawaban_benar);
              const benar = daftarBenar.includes(label);
              return (
                <div
                  key={label}
                  className={`
                    flex items-start gap-2 rounded-xl border p-2 transition-colors
                    ${benar
                      ? "border-hijau-sukses bg-hijau-latar dark:bg-emerald-950/40 dark:border-emerald-700"
                      : "border-garis-kartu dark:border-slate-800 bg-white dark:bg-slate-900"
                    }
                  `}
                >
                  {/* Tombol pilih jawaban benar */}
                  <button
                    type="button"
                    onClick={() => {
                      if (!multiJawaban) {
                        perbarui({
                          jawaban_benar: benar ? null : label,
                        });
                      } else {
                        const baru = benar
                          ? daftarBenar.filter((h) => h !== label)
                          : [...daftarBenar, label];
                        const terurut = parseDaftarJawaban(baru);
                        perbarui({
                          jawaban_benar:
                            terurut.length > 0 ? terurut.join(",") : null,
                        });
                      }
                    }}
                    className="flex-shrink-0 mt-1.5 min-w-[48px] min-h-[48px] flex items-center justify-center rounded-full transition-all cursor-pointer"
                    title={benar ? `Hapus ${label} sebagai jawaban benar` : `Tandai ${label} sebagai jawaban benar`}
                  >
                    {multiJawaban ? (
                      benar ? (
                        <CheckSquare size={26} className="text-hijau-sukses" />
                      ) : (
                        <Square size={26} className="text-garis-kartu dark:text-slate-600 hover:text-biru-utama transition-colors" />
                      )
                    ) : benar ? (
                      <CheckCircle2 size={28} className="text-hijau-sukses" />
                    ) : (
                      <Circle size={28} className="text-garis-kartu dark:text-slate-600 hover:text-biru-utama transition-colors" />
                    )}
                  </button>

                  <div className="flex-1 min-w-0">
                    <span className="text-xs font-bold text-teks-sekunder dark:text-slate-300">
                      {label}
                    </span>
                    <div className="rounded-lg border border-garis-kartu dark:border-slate-700 overflow-hidden mt-1">
                      <MiniEditor
                        bidang={bidang}
                        placeholder={placeholder}
                        konten={data[bidang]}
                        arahTeks={data.arah_teks}
                        fontClass={fontClass}
                        onUbahKonten={tanganiUbahMini}
                        onFokus={setEditorAktif}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Penjelasan */}
          <div className="rounded-xl border border-garis-kartu dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
            <div className="px-3 py-2 bg-biru-sangat-muda/50 dark:bg-slate-800/60 border-b border-garis-kartu dark:border-slate-800">
              <span className="text-xs font-semibold text-teks-sekunder dark:text-slate-300 uppercase tracking-wider">
                Penjelasan (Opsional)
              </span>
            </div>
            <MiniEditor
              bidang="penjelasan"
              placeholder="Tulis penjelasan jawaban benar (opsional)…"
              konten={data.penjelasan || ""}
              arahTeks={data.arah_teks}
              fontClass={fontClass}
              onUbahKonten={tanganiUbahMini}
              onFokus={setEditorAktif}
            />
          </div>

          {/* Tombol aksi */}
          <div className="flex flex-wrap items-center gap-2">
            {onSimpan && (
              <button
                type="button"
                onClick={tanganiSimpan}
                disabled={sedangSimpan}
                className={`
                  inline-flex items-center gap-2 px-4 py-2.5 rounded-xl
                  text-sm font-semibold transition-colors min-h-[48px]
                  ${sedangSimpan
                    ? "bg-gray-200 dark:bg-slate-800 text-gray-400 cursor-not-allowed"
                    : "bg-biru-utama text-white hover:bg-biru-hover active:bg-biru-tua shadow-sm"
                  }
                `}
              >
                <Save size={16} />
                {sedangSimpan ? "Menyimpan…" : "Simpan Soal"}
              </button>
            )}

            {onDuplikat && (
              <button
                type="button"
                onClick={tanganiDuplikat}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl
                           text-sm font-semibold border border-garis-kartu dark:border-slate-700 bg-white dark:bg-slate-900
                           text-teks-sekunder dark:text-slate-200 hover:bg-biru-sangat-muda dark:hover:bg-slate-800 hover:text-biru-utama
                           transition-colors min-h-[48px]"
              >
                <Copy size={16} />
                Duplikat Soal
              </button>
            )}

            {pesanSimpan && (
              <span
                className={`text-sm font-medium ${
                  pesanSimpan === "Tersimpan!" ? "text-hijau-sukses" : "text-merah-error"
                }`}
              >
                {pesanSimpan}
              </span>
            )}

            <span className="text-xs text-gray-400 ml-auto">
              Draft otomatis tersimpan
            </span>
          </div>
        </div>

        {/* == Kolom Kanan: Preview == */}
        {tampilPreview && (
          <div className="lg:sticky lg:top-4 self-start">
            <PreviewSoal data={data} fontClass={fontClass} />
          </div>
        )}
      </div>
    </div>
  );
}