/**
 * Sanitasi HTML WYSIWYG (TipTap) sisi server agar bebas XSS,
 * serta utilitas ekstraksi teks ringkas dan validasi tautan aman.
 */

const TAG_DIIZINKAN = new Set([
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
]);

const TAG_HAPUS_BERSAMA_ISINYA =
  /<(script|style|iframe|object|embed|svg|math|form|input|textarea|button)[^>]*>[\s\S]*?<\/\1>/gi;

const TAG_SELF_CLOSING_BERBAHAYA =
  /<(script|style|iframe|object|embed|meta|link|base|form|input)[^>]*\/?>/gi;

export function validasiTautanAman(urlMentah: unknown): string | null {
  if (typeof urlMentah !== "string") return null;
  const bersih = urlMentah.trim();
  if (!bersih || bersih.length > 1000) return null;

  if (bersih.startsWith("/") && !bersih.startsWith("//")) {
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

function bersihkanAtributTag(namaTag: string, atributMentah: string): string {
  if (!atributMentah.trim()) return "";
  const hasil: string[] = [];

  // Izinkan dir="ltr|rtl|auto" untuk dukungan teks Arab
  const matchDir = atributMentah.match(/\bdir\s*=\s*(?:"(ltr|rtl|auto)"|'(ltr|rtl|auto)')/i);
  if (matchDir) {
    const dir = (matchDir[1] || matchDir[2] || "").toLowerCase();
    if (dir) hasil.push(`dir="${dir}"`);
  }

  // Izinkan style text-align dari TipTap TextAlign
  const matchStyle = atributMentah.match(/\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
  if (matchStyle) {
    const styleIsi = matchStyle[1] ?? matchStyle[2] ?? "";
    const matchAlign = styleIsi.match(/text-align\s*:\s*(left|center|right|justify)/i);
    if (matchAlign) {
      hasil.push(`style="text-align: ${matchAlign[1].toLowerCase()}"`);
    }
  }

  // Untuk tag <a>, wajib validasi href aman & tambahkan rel/target
  if (namaTag === "a") {
    const matchHref = atributMentah.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    const hrefAman = validasiTautanAman(matchHref?.[1] ?? matchHref?.[2] ?? "");
    if (hrefAman) {
      const escaped = hrefAman.replace(/"/g, "&quot;");
      hasil.push(`href="${escaped}"`);
      if (hrefAman.startsWith("http")) {
        hasil.push(`target="_blank"`);
        hasil.push(`rel="noopener noreferrer"`);
      }
    }
  }

  return hasil.length > 0 ? " " + hasil.join(" ") : "";
}

/**
 * Membersihkan HTML hasil editor TipTap agar hanya menyisakan tag & atribut aman.
 */
export function sanitasiHtmlPengumuman(htmlMentah: string): string {
  let bersih = (htmlMentah || "").trim();
  if (!bersih) return "";

  bersih = bersih
    .replace(TAG_HAPUS_BERSAMA_ISINYA, "")
    .replace(TAG_SELF_CLOSING_BERBAHAYA, "")
    .replace(/<!--[\s\S]*?-->/g, "");

  bersih = bersih.replace(
    /<\s*(\/?)\s*([a-zA-Z0-9-]+)([^>]*)>/g,
    (_full, slash: string, rawTag: string, rawAttrs: string) => {
      const tag = rawTag.toLowerCase();
      if (!TAG_DIIZINKAN.has(tag)) {
        return "";
      }
      if (slash) {
        return tag === "br" ? "" : `</${tag}>`;
      }
      if (tag === "br") {
        return "<br />";
      }
      const attrs = bersihkanAtributTag(tag, rawAttrs || "");
      return `<${tag}${attrs}>`;
    }
  );

  return bersih.trim();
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
