"use client";

import { useEffect, useRef, useState } from "react";
import { useEditor, EditorContent, type JSONContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import Placeholder from "@tiptap/extension-placeholder";
import { Bold, Italic } from "lucide-react";
import PemilihWarnaSertifikat from "@/components/PemilihWarnaSertifikat";
import { parseTeksBergayaSertifikat } from "@/lib/sertifikat";

interface EditorTeksSertifikatProps {
  nilai: string;
  warnaGlobal: string;
  onChange: (markupBaru: string) => void;
  onAktifkanPipetCanvas?: () => void;
}

const DAFTAR_TAG_PLACEHOLDER = [
  "{{nama}}",
  "{{judul_ujian}}",
  "{{nilai}}",
  "{{grade}}",
  "{{tanggal}}",
  "{{kode}}",
  "{{penyelenggara}}",
];

function escapeHtml(teks: string): string {
  return (teks || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function normalisasiWarnaKeHex(warna?: string | null): string | undefined {
  if (!warna) return undefined;
  const bersih = warna.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(bersih)) return bersih.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(bersih)) {
    return `#${bersih[1]}${bersih[1]}${bersih[2]}${bersih[2]}${bersih[3]}${bersih[3]}`.toUpperCase();
  }
  const matchRgb = bersih.match(
    /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i
  );
  if (matchRgb) {
    const toHex = (n: string) =>
      Math.max(0, Math.min(255, parseInt(n, 10) || 0))
        .toString(16)
        .padStart(2, "0")
        .toUpperCase();
    return `#${toHex(matchRgb[1])}${toHex(matchRgb[2])}${toHex(matchRgb[3])}`;
  }
  return undefined;
}

/**
 * Mengonversi markup ringan sertifikat (`**bold**`, `*italic*`, `[color=#HEX]...[/color]`, `\n`)
 * menjadi HTML visual untuk ditampilkan secara WYSIWYG di editor TipTap.
 */
function markupKeHtmlTipTap(markup: string): string {
  const paragrafList = parseTeksBergayaSertifikat(markup || "", false, false);
  if (paragrafList.length === 0) return "<p></p>";

  return paragrafList
    .map((segmenList) => {
      if (segmenList.length === 0) return "<p></p>";
      const isi = segmenList
        .map((seg) => {
          let html = escapeHtml(seg.teks);
          if (seg.italic) html = `<em>${html}</em>`;
          if (seg.bold) html = `<strong>${html}</strong>`;
          if (seg.warna) {
            html = `<span style="color: ${escapeHtml(seg.warna)}">${html}</span>`;
          }
          return html;
        })
        .join("");
      return `<p>${isi}</p>`;
    })
    .join("");
}

/**
 * Menserialisasi dokumen JSON TipTap kembali ke markup ringan sertifikat
 * sehingga 100% kompatibel dengan Canvas Preview, PDF (`pdf-lib`), dan SVG.
 */
function jsonTipTapKeMarkup(doc: JSONContent): string {
  const paragraphs = doc.content || [];
  const hasilParagraf: string[] = [];

  for (const node of paragraphs) {
    const anak = node.content || [];
    interface RunTeks {
      teks: string;
      bold: boolean;
      italic: boolean;
      warna?: string;
      adalahBreak?: boolean;
    }

    const runs: RunTeks[] = [];
    for (const child of anak) {
      if (child.type === "hardBreak") {
        runs.push({ teks: "\n", bold: false, italic: false, adalahBreak: true });
        continue;
      }
      if (child.type !== "text" || !child.text) continue;

      let bold = false;
      let italic = false;
      let warna: string | undefined;

      for (const mark of child.marks || []) {
        if (mark.type === "bold") bold = true;
        if (mark.type === "italic") italic = true;
        if (mark.type === "textStyle" && mark.attrs?.color) {
          warna = normalisasiWarnaKeHex(String(mark.attrs.color));
        }
      }

      const terakhir = runs[runs.length - 1];
      if (
        terakhir &&
        !terakhir.adalahBreak &&
        terakhir.bold === bold &&
        terakhir.italic === italic &&
        terakhir.warna === warna
      ) {
        terakhir.teks += child.text;
      } else {
        runs.push({ teks: child.text, bold, italic, warna });
      }
    }

    const baris = runs
      .map((r) => {
        if (r.adalahBreak) return "\n";
        let out = r.teks;
        if (r.italic) out = `*${out}*`;
        if (r.bold) out = `**${out}**`;
        if (r.warna) out = `[color=${r.warna}]${out}[/color]`;
        return out;
      })
      .join("");

    hasilParagraf.push(baris);
  }

  return hasilParagraf.join("\n");
}

export default function EditorTeksSertifikat({
  nilai,
  warnaGlobal,
  onChange,
  onAktifkanPipetCanvas,
}: EditorTeksSertifikatProps) {
  const nilaiTerakhirRef = useRef<string>(nilai);
  const sedangSyncEksternalRef = useRef(false);
  const seleksiTerakhirRef = useRef<{ from: number; to: number }>({ from: 0, to: 0 });
  const [statusToolbar, setStatusToolbar] = useState<{
    bold: boolean;
    italic: boolean;
    warna?: string;
  }>({ bold: false, italic: false, warna: undefined });

  const sinkronkanStatusToolbar = (ed: {
    isActive: (name: string) => boolean;
    getAttributes: (name: string) => Record<string, unknown>;
  }) => {
    const bold = ed.isActive("bold");
    const italic = ed.isActive("italic");
    const warna = normalisasiWarnaKeHex(
      ed.getAttributes("textStyle")?.color as string | undefined
    );
    setStatusToolbar((prev) =>
      prev.bold === bold && prev.italic === italic && prev.warna === warna
        ? prev
        : { bold, italic, warna }
    );
  };

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: false,
        bulletList: false,
        orderedList: false,
        blockquote: false,
        codeBlock: false,
        code: false,
        horizontalRule: false,
        strike: false,
      }),
      TextStyle,
      Color,
      Placeholder.configure({
        placeholder: "Ketik teks sertifikat atau sisipkan tag di bawah...",
      }),
    ],
    content: markupKeHtmlTipTap(nilai),
    editorProps: {
      attributes: {
        class:
          "min-h-[96px] max-h-[220px] overflow-y-auto w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2.5 text-xs leading-relaxed text-slate-900 dark:text-white focus:border-[#2563eb] focus:outline-none [&>p]:m-0 [&>p+p]:mt-1",
      },
    },
    onCreate({ editor: ed }) {
      sinkronkanStatusToolbar(ed);
    },
    onSelectionUpdate({ editor: ed }) {
      const { from, to } = ed.state.selection;
      if (to > from) {
        seleksiTerakhirRef.current = { from, to };
      }
      sinkronkanStatusToolbar(ed);
    },
    onUpdate({ editor: ed }) {
      sinkronkanStatusToolbar(ed);
      if (sedangSyncEksternalRef.current) return;
      const markupBaru = jsonTipTapKeMarkup(ed.getJSON());
      if (markupBaru !== nilaiTerakhirRef.current) {
        nilaiTerakhirRef.current = markupBaru;
        onChange(markupBaru);
      }
    },
  });

  // Sinkronkan konten jika elemen lain dipilih atau ada Undo/Redo dari luar
  useEffect(() => {
    if (!editor) return;
    if (nilai === nilaiTerakhirRef.current) return;
    nilaiTerakhirRef.current = nilai;
    sedangSyncEksternalRef.current = true;
    editor.commands.setContent(markupKeHtmlTipTap(nilai), { emitUpdate: false });
    sedangSyncEksternalRef.current = false;
  }, [nilai, editor]);

  const boldAktif = statusToolbar.bold;
  const italicAktif = statusToolbar.italic;
  const warnaInlineSaatIni = statusToolbar.warna;

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
          Teks
        </span>

        {/* Mini Toolbar Gaya MS Word (Bold, Italic, & PemilihWarnaSertifikat In-App) */}
        <div className="inline-flex items-center gap-0.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/80 p-0.5">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().toggleBold().run()}
            title="Tebal (Bold) pada kata terpilih"
            className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors cursor-pointer ${
              boldAktif
                ? "bg-blue-600 text-white shadow-xs"
                : "text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 hover:text-blue-600"
            }`}
          >
            <Bold className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().toggleItalic().run()}
            title="Miring (Italic) pada kata terpilih"
            className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors cursor-pointer ${
              italicAktif
                ? "bg-blue-600 text-white shadow-xs"
                : "text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 hover:text-blue-600"
            }`}
          >
            <Italic className="h-3.5 w-3.5" />
          </button>

          <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-0.5" />

          <PemilihWarnaSertifikat
            kompak
            nilai={warnaInlineSaatIni || warnaGlobal || "#0F172A"}
            onChange={(hexBaru) => {
              if (!editor) return;
              const { from, to } = editor.state.selection;
              if (
                from === to &&
                seleksiTerakhirRef.current.to > seleksiTerakhirRef.current.from
              ) {
                editor
                  .chain()
                  .setTextSelection(seleksiTerakhirRef.current)
                  .setColor(hexBaru)
                  .run();
              } else {
                editor.chain().setColor(hexBaru).run();
              }
            }}
            onResetWarna={() => {
              if (!editor) return;
              const { from, to } = editor.state.selection;
              if (
                from === to &&
                seleksiTerakhirRef.current.to > seleksiTerakhirRef.current.from
              ) {
                editor
                  .chain()
                  .setTextSelection(seleksiTerakhirRef.current)
                  .unsetColor()
                  .run();
              } else {
                editor.chain().focus().unsetColor().run();
              }
            }}
            onAktifkanPipetCanvas={onAktifkanPipetCanvas}
          />
        </div>
      </div>

      {/* Kotak Editor WYSIWYG (Langsung tampil bold, italic, & warna tanpa kode markup) */}
      <EditorContent editor={editor} />

      <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
        Blok kata/tag lalu klik <strong>B</strong>, <em>I</em>, atau <strong>Warna</strong> untuk menimpa gaya global. Tekan Enter untuk baris baru.
      </p>

      {/* Tombol Sisipkan Tag Placeholder di Posisi Kursor */}
      <div className="flex flex-wrap gap-1 mt-2">
        {DAFTAR_TAG_PLACEHOLDER.map((tag) => (
          <button
            key={tag}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().insertContent(tag).run()}
            title={`Sisipkan ${tag} di posisi kursor`}
            className={`rounded-lg px-2 py-0.5 text-[10px] font-bold transition-colors cursor-pointer ${
              tag === "{{grade}}"
                ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100"
                : "bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/40"
            }`}
          >
            + {tag}
          </button>
        ))}
      </div>
    </div>
  );
}
