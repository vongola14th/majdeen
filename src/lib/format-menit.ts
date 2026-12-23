/** Format posisi media: 207 -> "03:27", 3807 -> "1:03:27". */
export function formatMenit(detik: number): string {
  const d = Math.max(0, Math.floor(detik));
  const jam = Math.floor(d / 3600);
  const mnt = Math.floor((d % 3600) / 60);
  const pad = (n: number) => String(n).padStart(2, "0");
  return jam > 0
    ? `${jam}:${pad(mnt)}:${pad(d % 60)}`
    : `${pad(mnt)}:${pad(d % 60)}`;
}
