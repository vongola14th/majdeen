import { Scheherazade_New } from "next/font/google";

const scheherazadeNew = Scheherazade_New({
  subsets: ["arabic", "latin"],
  weight: ["400", "700"],
  variable: "--font-mushaf",
  display: "swap",
});

export default function HafalanLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className={scheherazadeNew.variable}>{children}</div>;
}
