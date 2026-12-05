import { rakitAtribusiProduk } from "@/lib/atribusi";

interface KreditArkanaProps {
  varian?: "adaptif" | "gelap";
  ukuran?: "sm" | "xs";
  jarakAtas?: "none" | "xs" | "sm";
  rataTengah?: boolean;
}

export default function KreditArkana({
  varian = "adaptif",
  ukuran = "sm",
  jarakAtas = "none",
  rataTengah = false,
}: KreditArkanaProps) {
  const { awalan, namaPembuat, tautan, labelTautan } = rakitAtribusiProduk();

  const warnaTeks =
    varian === "gelap"
      ? "text-slate-400"
      : "text-slate-500 dark:text-slate-400";

  const warnaLink =
    varian === "gelap"
      ? "text-slate-200 hover:text-white"
      : "text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400";

  const kelasUkuran = ukuran === "xs" ? "text-[10px]" : "text-[11px]";
  const kelasJarak =
    jarakAtas === "sm" ? "pt-2" : jarakAtas === "xs" ? "pt-0.5" : "";

  return (
    <p
      className={[
        "leading-relaxed tracking-normal select-none",
        kelasUkuran,
        kelasJarak,
        rataTengah ? "text-center" : "",
        warnaTeks,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {awalan}{" "}
      <a
        href={tautan}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={labelTautan}
        className={`font-medium underline decoration-current/30 underline-offset-2 transition-colors ${warnaLink}`}
      >
        {namaPembuat}
      </a>
    </p>
  );
}
