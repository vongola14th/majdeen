"use client";

import { useEffect, useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import Placeholder from "@tiptap/extension-placeholder";
import { TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Heading2,
  List,
  ListOrdered,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Link2,
  Languages,
  Undo2,
  Redo2,
  Palette,
} from "lucide-react";
import type { ArahTeks } from "@/types/database";
import {
  PenandaMenit,
  penandaKeEditor,
  penandaKeSimpan,
} from "@/lib/penanda-menit";

const WARNA_TEKS = [
  { label: "Bawaan", hex: "" },
  { label: "Biru", hex: "#2563eb" },
  { label: "Hijau", hex: "#16a34a" },
  { label: "Merah", hex: "#dc2626" },
  { label: "Oranye", hex: "#ea580c" },
  { label: "Ungu", hex: "#7c3aed" },
];

function bersihkanHtmlKosong(html: string): string {
  const polos = html
    .replace(/<br\s*\/?>/gi, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, "")
    .trim();
  return polos.length === 0 ? "" : html;
}

interface EditorTeksKayaProps {
  nilaiAwal: string;
  onChange: (html: string) => void;
  placeholder?: string;
  arah?: ArahTeks;
  onUbahArah?: (arah: ArahTeks) => void;
  tinggiMinimal?: string;
  /** Toolbar satu baris yang bisa digeser di layar sempit. */
  ringkas?: boolean;
  atas?:
    | React.ReactNode
    | ((sisipkanMenit: (detik: number) => void) => React.ReactNode);
  /** Mengaktifkan penanda menit di dalam teks. */
  onKlikMenit?: (detik: number) => void;
  bawah?: React.ReactNode;
}

export default function EditorTeksKaya({
  nilaiAwal: nilaiAwalMentah,
  onChange,
  placeholder = "Tulis isi konten di sini...",
  arah,
  onUbahArah,
  tinggiMinimal = "min-h-[170px]",
  ringkas = false,
  atas,
  onKlikMenit,
  bawah,
}: EditorTeksKayaProps) {
  const [arahLokalRtl, setArahLokalRtl] = useState(false);
  const [menuWarnaTerbuka, setMenuWarnaTerbuka] = useState(false);

  const arahAktif: ArahTeks = arah ?? (arahLokalRtl ? "rtl" : "ltr");
  const sedangRtl = arahAktif === "rtl";

  const pakaiMenit = Boolean(onKlikMenit);
  const nilaiAwal = pakaiMenit
    ? penandaKeEditor(nilaiAwalMentah)
    : nilaiAwalMentah;
  const onKlikMenitRef = useRef(onKlikMenit);
  useEffect(() => {
    onKlikMenitRef.current = onKlikMenit;
  }, [onKlikMenit]);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: {
          openOnClick: false,
          HTMLAttributes: {
            rel: "noopener noreferrer",
            target: "_blank",
            class: "text-blue-600 dark:text-blue-400 underline",
          },
        },
      }),
      TextStyle,
      Color,
      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),
      Placeholder.configure({
        placeholder,
      }),
      ...(pakaiMenit
        ? [
            PenandaMenit.configure({
              onKlik: (detik) => onKlikMenitRef.current?.(detik),
            }),
          ]
        : []),
    ],
    content: nilaiAwal || "",
    editorProps: {
      attributes: {
        class: `konten-html ${tinggiMinimal} px-4 py-3 focus:outline-none text-slate-900 dark:text-slate-100 leading-relaxed`,
      },
    },
    onUpdate: ({ editor: ed }) => {
      const html = bersihkanHtmlKosong(ed.getHTML());
      onChange(pakaiMenit ? penandaKeSimpan(html) : html);
    },
    onCreate: ({ editor: ed }) => {
      // Tanpa ini penanda pertama masuk di awal tulisan bila kursor belum ditaruh.
      if (pakaiMenit) ed.commands.setTextSelection(ed.state.doc.content.size);
    },
  });

  useEffect(() => {
    if (!editor) return;
    const saatIni = bersihkanHtmlKosong(editor.getHTML());
    const target = bersihkanHtmlKosong(nilaiAwal || "");
    if (target !== saatIni) {
      editor.commands.setContent(nilaiAwal || "", { emitUpdate: false });
    }
  }, [nilaiAwal, editor]);

  if (!editor) {
    return (
      <div className="min-h-[210px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-800/50 p-4 text-xs text-slate-400">
        Memuat editor teks...
      </div>
    );
  }

  const toggleLink = () => {
    const urlSebelumnya = editor.getAttributes("link").href as string | undefined;
    const input = window.prompt(
      "Masukkan tautan URL (mis. https://...):",
      urlSebelumnya || "https://"
    );
    if (input === null) return;
    const bersih = input.trim();
    if (!bersih) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    if (!/^https?:\/\/.+/i.test(bersih) && !bersih.startsWith("/")) {
      return;
    }
    editor
      .chain()
      .focus()
      .extendMarkRange("link")
      .setLink({ href: bersih })
      .run();
  };

  const sisipkanMenit = (detik: number) => {
    const { from, $from } = editor.state.selection;
    const sebelum = $from.parent.textBetween(
      Math.max(0, $from.parentOffset - 1),
      $from.parentOffset,
      undefined,
      "x"
    );
    editor
      .chain()
      .focus()
      .insertContentAt(from, [
        ...(sebelum.trim() ? [{ type: "text", text: " " }] : []),
        { type: "penandaMenit", attrs: { detik: Math.max(0, Math.floor(detik)) } },
        { type: "text", text: " " },
      ])
      .run();
  };

  const tanganiToggleRtl = () => {
    if (onUbahArah) {
      onUbahArah(sedangRtl ? "auto" : "rtl");
    } else {
      setArahLokalRtl((v) => !v);
    }
  };

  const tombolToolbar = (
    aktif: boolean,
    onClick: () => void,
    label: string,
    Ikon: React.ComponentType<{ className?: string }>
  ) => (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs transition-colors cursor-pointer ${
        aktif
          ? "bg-blue-600 text-white shadow-2xs"
          : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
      }`}
    >
      <Ikon className="h-3.5 w-3.5" />
    </button>
  );

  const pilihanWarna = WARNA_TEKS.map((w) => (
    <button
      key={w.label}
      type="button"
      title={w.label}
      aria-label={`Warna ${w.label}`}
      onClick={() => {
        if (w.hex) {
          editor.chain().focus().setColor(w.hex).run();
        } else {
          editor.chain().focus().unsetColor().run();
        }
        setMenuWarnaTerbuka(false);
      }}
      className={`${
        ringkas ? "h-7 w-7" : "h-5 w-5"
      } rounded-full border border-slate-300 dark:border-slate-600 cursor-pointer transition-transform hover:scale-110`}
      style={{ backgroundColor: w.hex || "transparent" }}
    />
  ));

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/15 transition-all">
      {atas && (
        <div className="border-b border-slate-200/80 dark:border-slate-700/80">
          {typeof atas === "function" ? atas(sisipkanMenit) : atas}
        </div>
      )}
      {/* Toolbar Ringkas & Ramah Mobile */}
      <div
        className={`flex items-center gap-1 border-b border-slate-200/80 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-800/70 px-2.5 py-1.5 ${
          ringkas
            ? "overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            : "flex-wrap"
        }`}
      >
        {tombolToolbar(
          editor.isActive("bold"),
          () => editor.chain().focus().toggleBold().run(),
          "Tebal (Bold)",
          Bold
        )}
        {tombolToolbar(
          editor.isActive("italic"),
          () => editor.chain().focus().toggleItalic().run(),
          "Miring (Italic)",
          Italic
        )}
        {tombolToolbar(
          editor.isActive("underline"),
          () => editor.chain().focus().toggleUnderline().run(),
          "Garis Bawah",
          UnderlineIcon
        )}
        {tombolToolbar(
          editor.isActive("heading", { level: 3 }),
          () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
          "Subjudul",
          Heading2
        )}

        {/* Pilihan Warna Teks */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setMenuWarnaTerbuka((v) => !v)}
            title="Warna Teks"
            aria-label="Warna Teks"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <Palette className="h-3.5 w-3.5" />
          </button>
          {menuWarnaTerbuka && !ringkas && (
            <div className="absolute left-0 top-9 z-20 flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-lg">
              {pilihanWarna}
            </div>
          )}
        </div>

        <span className="mx-1 h-4 w-px bg-slate-200 dark:bg-slate-700" />

        {tombolToolbar(
          editor.isActive("bulletList"),
          () => editor.chain().focus().toggleBulletList().run(),
          "Daftar Poin",
          List
        )}
        {tombolToolbar(
          editor.isActive("orderedList"),
          () => editor.chain().focus().toggleOrderedList().run(),
          "Daftar Angka",
          ListOrdered
        )}

        <span className="mx-1 h-4 w-px bg-slate-200 dark:bg-slate-700" />

        <div className={ringkas ? "hidden items-center gap-1 sm:flex" : "contents"}>
        {tombolToolbar(
          editor.isActive({ textAlign: "left" }),
          () => editor.chain().focus().setTextAlign("left").run(),
          "Rata Kiri",
          AlignLeft
        )}
        {tombolToolbar(
          editor.isActive({ textAlign: "center" }),
          () => editor.chain().focus().setTextAlign("center").run(),
          "Rata Tengah",
          AlignCenter
        )}
        {tombolToolbar(
          editor.isActive({ textAlign: "right" }),
          () => editor.chain().focus().setTextAlign("right").run(),
          "Rata Kanan",
          AlignRight
        )}
        </div>

        <span className="mx-1 h-4 w-px bg-slate-200 dark:bg-slate-700" />

        {tombolToolbar(
          editor.isActive("link"),
          toggleLink,
          "Sisipkan Tautan",
          Link2
        )}
        {tombolToolbar(
          sedangRtl,
          tanganiToggleRtl,
          "Mode Teks Arab (RTL)",
          Languages
        )}

        <div className="ml-auto flex shrink-0 items-center gap-0.5">
          {tombolToolbar(
            false,
            () => editor.chain().focus().undo().run(),
            "Urungkan",
            Undo2
          )}
          {tombolToolbar(
            false,
            () => editor.chain().focus().redo().run(),
            "Ulangi",
            Redo2
          )}
        </div>
      </div>

      {menuWarnaTerbuka && ringkas && (
        <div className="flex items-center gap-2.5 border-b border-slate-200/80 dark:border-slate-700/80 px-3 py-2">
          {pilihanWarna}
        </div>
      )}

      <div dir={arahAktif}>
        <EditorContent editor={editor} />
      </div>
      {bawah && (
        <div className="border-t border-slate-200/80 dark:border-slate-700/80">
          {bawah}
        </div>
      )}
    </div>
  );
}
