import { Node } from "@tiptap/react";
import { formatMenit } from "@/lib/format-menit";

/**
 * Penanda menit disimpan sebagai teks "[▶ 03:50]" agar lolos sanitasi HTML
 * tanpa atribut khusus. Tanda ▶ membedakannya dari rujukan ayat seperti [12:34].
 */
const POLA_TERSIMPAN = /\[▶ (?:(\d{1,2}):)?(\d{2}):(\d{2})\]/g;

export function teksPenanda(detik: number): string {
  return `[▶ ${formatMenit(detik)}]`;
}

const keDetik = (jam: string | undefined, mnt: string, dtk: string) =>
  Number(jam || 0) * 3600 + Number(mnt) * 60 + Number(dtk);

export function daftarPenanda(html: string | null): number[] {
  return [...(html || "").matchAll(POLA_TERSIMPAN)].map((m) =>
    keDetik(m[1], m[2], m[3])
  );
}

export function buangPenanda(teks: string): string {
  return teks.replace(POLA_TERSIMPAN, "").replace(/ {2,}/g, " ");
}

/** HTML tersimpan -> HTML yang dikenali editor. */
export function penandaKeEditor(html: string): string {
  return html.replace(
    POLA_TERSIMPAN,
    (teks, jam, mnt, dtk) =>
      `<span data-menit="${keDetik(jam, mnt, dtk)}">${teks}</span>`
  );
}

/** HTML editor -> HTML tersimpan. */
export function penandaKeSimpan(html: string): string {
  return html.replace(/<span data-menit="\d+">(\[▶ [\d:]+\])<\/span>/g, "$1");
}

export const PenandaMenit = Node.create<{ onKlik: (detik: number) => void }>({
  name: "penandaMenit",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,

  addOptions() {
    return { onKlik: () => {} };
  },

  addAttributes() {
    return {
      detik: {
        default: 0,
        parseHTML: (el) => Number(el.getAttribute("data-menit")) || 0,
        renderHTML: (attrs) => ({ "data-menit": attrs.detik }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "span[data-menit]", priority: 100 }];
  },

  renderHTML({ node, HTMLAttributes }) {
    return ["span", HTMLAttributes, teksPenanda(node.attrs.detik)];
  },

  renderText({ node }) {
    return teksPenanda(node.attrs.detik);
  },

  addNodeView() {
    return ({ node }) => {
      const detik = node.attrs.detik as number;
      const dom = document.createElement("button");
      dom.type = "button";
      dom.contentEditable = "false";
      dom.className =
        "mx-0.5 inline-flex h-6 items-center gap-1 rounded-md bg-blue-600 px-1.5 align-middle text-[11px] font-bold leading-none tabular-nums text-white hover:bg-blue-500 cursor-pointer [&.ProseMirror-selectednode]:ring-2 [&.ProseMirror-selectednode]:ring-blue-300";
      dom.title = "Putar dari menit ini";
      dom.setAttribute("aria-label", `Putar dari menit ${formatMenit(detik)}`);
      dom.textContent = `▶\uFE0E ${formatMenit(detik)}`;
      dom.addEventListener("click", (e) => {
        e.preventDefault();
        this.options.onKlik(detik);
      });
      return { dom };
    };
  },
});
