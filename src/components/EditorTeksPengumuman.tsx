"use client";

import { useEffect, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import Placeholder from "@tiptap/extension-placeholder";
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
} from "lucide-react";

interface EditorTeksPengumumanProps {
  nilaiAwal: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

export default function EditorTeksPengumuman({
  nilaiAwal,
  onChange,
  placeholder = "Tulis isi pengumuman, jadwal kajian, atau himbauan di sini...",
}: EditorTeksPengumumanProps) {
  const [arahRtl, setArahRtl] = useState(false);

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
      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),
      Placeholder.configure({
        placeholder,
      }),
    ],
    content: nilaiAwal || "",
    editorProps: {
      attributes: {
        class:
          "prose prose-sm dark:prose-invert max-w-none min-h-[170px] px-4 py-3 focus:outline-none text-slate-900 dark:text-slate-100 leading-relaxed",
      },
    },
    onUpdate: ({ editor: ed }) => {
      onChange(ed.getHTML());
    },
  });

  useEffect(() => {
    if (!editor) return;
    const saatIni = editor.getHTML();
    if (nilaiAwal !== saatIni) {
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
      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg text-xs transition-colors cursor-pointer ${
        aktif
          ? "bg-blue-600 text-white shadow-2xs"
          : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
      }`}
    >
      <Ikon className="h-3.5 w-3.5" />
    </button>
  );

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/15 transition-all">
      {/* Toolbar Ringkas & Ramah Mobile */}
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-200/80 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-800/70 px-2.5 py-1.5">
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

        <span className="mx-1 h-4 w-px bg-slate-200 dark:bg-slate-700" />

        {tombolToolbar(
          editor.isActive("link"),
          toggleLink,
          "Sisipkan Tautan",
          Link2
        )}
        {tombolToolbar(
          arahRtl,
          () => setArahRtl((v) => !v),
          "Mode Teks Arab (RTL)",
          Languages
        )}

        <div className="ml-auto flex items-center gap-0.5">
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

      <div dir={arahRtl ? "rtl" : "ltr"}>
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
