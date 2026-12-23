/**
 * Sanitasi HTML WYSIWYG (TipTap) sisi server berbasis `sanitize-html` agar bebas XSS,
 * serta utilitas ekstraksi teks ringkas dan validasi tautan aman.
 */

import sanitizeHtml from "sanitize-html";

const TAG_DIIZINKAN = [
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "strike",
  "ul",
  "ol",
  "li",
  "h2",
  "h3",
  "h4",
  "blockquote",
  "a",
  "span",
  "div",
];

export function validasiTautanAman(urlMentah: unknown): string | null {
  if (typeof urlMentah !== "string") return null;
  const bersih = urlMentah.trim();
  if (!bersih || bersih.length > 1000) return null;

  if (bersih.startsWith("/") && !bersih.startsWith("//") && !bersih.startsWith("/\\")) {
    return bersih;
  }

  try {
    const parsed = new URL(bersih);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Membersihkan HTML hasil editor TipTap (pengumuman, ringkasan materi, dll.)
 * agar hanya menyisakan tag, atribut, dan style aman sesuai PRD.
 */
export function sanitasiHtml(htmlMentah: string): string {
  const masukan = (htmlMentah || "").trim();
  if (!masukan) return "";

  const hasil = sanitizeHtml(masukan, {
    allowedTags: TAG_DIIZINKAN,
    allowedAttributes: {
      "*": ["dir", "style"],
      a: ["href", "target", "rel"],
    },
    allowedSchemes: ["http", "https"],
    allowProtocolRelative: false,
    allowedStyles: {
      "*": {
        color: [
          /^#[0-9a-fA-F]{3,6}$/,
          /^rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)$/,
        ],
        "text-align": [/^(left|right|center|justify)$/],
      },
    },
    transformTags: {
      a: (tagName, attribs) => {
        const hrefAman = validasiTautanAman(attribs.href);
        if (!hrefAman) {
          const rest = { ...attribs };
          delete rest.href;
          delete rest.target;
          delete rest.rel;
          return { tagName, attribs: rest };
        }
        const nextAttribs: Record<string, string> = {
          href: hrefAman,
        };
        if (attribs.dir && /^(ltr|rtl|auto)$/i.test(attribs.dir)) {
          nextAttribs.dir = attribs.dir.toLowerCase();
        }
        if (attribs.style) {
          nextAttribs.style = attribs.style;
        }
        if (hrefAman.startsWith("http")) {
          nextAttribs.target = "_blank";
          nextAttribs.rel = "noopener noreferrer";
        }
        return { tagName, attribs: nextAttribs };
      },
      "*": (tagName, attribs) => {
        const nextAttribs = { ...attribs };
        if (nextAttribs.dir && !/^(ltr|rtl|auto)$/i.test(nextAttribs.dir)) {
          delete nextAttribs.dir;
        } else if (nextAttribs.dir) {
          nextAttribs.dir = nextAttribs.dir.toLowerCase();
        }
        return { tagName, attribs: nextAttribs };
      },
    },
  });

  return hasil.trim();
}

/** Alias kompatibilitas untuk pengumuman & mading */
export function sanitasiHtmlPengumuman(htmlMentah: string): string {
  return sanitasiHtml(htmlMentah);
}

/** Alias untuk ringkasan materi */
export function sanitasiHtmlMateri(htmlMentah: string): string {
  return sanitasiHtml(htmlMentah);
}

/**
 * Mengubah HTML menjadi teks polos ringkas untuk teaser slideshow & isi push notifikasi.
 */
export function ekstrakTeksRingkas(html: string, maksPanjang = 220): string {
  const tanpaTag = (html || "")
    .replace(/<\/(p|div|li|h[1-6]|blockquote)>/gi, " ")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();

  if (tanpaTag.length <= maksPanjang) return tanpaTag;
  return `${tanpaTag.slice(0, Math.max(10, maksPanjang - 1)).trim()}…`;
}
