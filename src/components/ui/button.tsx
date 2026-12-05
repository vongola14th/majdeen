import React from "react";
import Link from "next/link";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: React.ReactElement<{ className?: string }>;
  title: string;
  subtitle?: string;
  href?: string;
  prefetch?: boolean;
  size?: "compact" | "sm" | "md" | "lg";
  gradientLight?: { from: string; via: string; to: string };
  gradientDark?: { from: string; via: string; to: string };
}

export const Component: React.FC<ButtonProps> = ({
  icon,
  title,
  subtitle,
  href,
  prefetch = true,
  size = "compact",
  gradientLight = {
    from: "from-blue-600",
    via: "via-blue-500",
    to: "to-blue-600",
  },
  gradientDark = {
    from: "from-blue-600",
    via: "via-blue-500",
    to: "to-blue-700",
  },
  className = "",
  ...props
}) => {
  const sizes = {
    compact: "min-h-[40px] px-4 py-2 rounded-xl",
    sm: "p-3 rounded-xl",
    md: "p-4 rounded-2xl",
    lg: "p-6 rounded-3xl",
  };

  const kelasUtama = `group relative inline-flex items-center justify-center overflow-hidden border cursor-pointer transition-all duration-300 ease-out
    shadow-md shadow-blue-600/25 hover:shadow-lg hover:shadow-blue-500/35 hover:-translate-y-0.5 active:scale-[0.97]
    ${sizes[size]}
    border-blue-400/50 bg-gradient-to-r ${gradientLight.from} ${gradientLight.via} ${gradientLight.to}
    dark:${gradientDark.from} dark:${gradientDark.via} dark:${gradientDark.to} ${className}`;

  const isiTombol = (
    <>
      {/* Efek light sweep kontinu */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/35 to-transparent animate-light-sweep"
      />

      {/* Kilau lembut saat hover */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-xl bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
      />

      {/* Konten tombol */}
      {size === "compact" ? (
        <div className="relative z-10 flex items-center gap-1.5 text-xs font-bold text-white">
          <span>{title}</span>
          {icon
            ? React.cloneElement(icon, {
                className:
                  "h-3.5 w-3.5 text-white transition-transform duration-300 group-hover:translate-x-0.5",
              })
            : null}
        </div>
      ) : (
        <div className="relative z-10 flex w-full items-center gap-3.5">
          {icon && (
            <div className="p-2.5 rounded-lg bg-white/15 backdrop-blur-sm transition-all duration-300 group-hover:bg-white/25">
              {React.cloneElement(icon, {
                className:
                  "w-6 h-6 text-white transition-transform duration-300 group-hover:scale-110",
              })}
            </div>
          )}

          <div className="flex-1 text-left">
            <p className="text-white font-bold text-base leading-tight">
              {title}
            </p>
            {subtitle && (
              <p className="text-blue-100 text-xs mt-0.5">{subtitle}</p>
            )}
          </div>

          <div className="opacity-70 group-hover:opacity-100 group-hover:translate-x-1 transition-all duration-300">
            <svg
              viewBox="0 0 24 24"
              stroke="currentColor"
              fill="none"
              className="w-4 h-4 text-white"
            >
              <path
                d="M9 5l7 7-7 7"
                strokeWidth={2.5}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>
      )}
    </>
  );

  if (href) {
    return (
      <Link href={href} prefetch={prefetch} className={kelasUtama}>
        {isiTombol}
      </Link>
    );
  }

  return (
    <button {...props} className={kelasUtama}>
      {isiTombol}
    </button>
  );
};
