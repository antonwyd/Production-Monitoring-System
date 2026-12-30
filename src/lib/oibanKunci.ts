/** Kunci pencocokan nama item / type untuk standar packing (pcs per oiban). Aman dipakai di client. */
export function kunciItem(s: string): string {
  let k = (s ?? "")
    .toUpperCase()
    .replace(/^SPCC-?/, "")
    .replace(/[\s\-*+_.]/g, "");
  k = k.replace(/KD([12])$/, "D$1");
  // 688 H = 688A-H (sebutan lama di Press).
  if (/^688H/.test(k)) k = "688A" + k.slice(3);
  return k;
}

export type StdOiban = Record<string, number>;

/** qty per oiban standar untuk item/type, atau null kalau belum ada di master. */
export function qtyStandar(
  std: StdOiban | undefined,
  item: string,
): number | null {
  if (!std || !item.trim()) return null;
  const v = std[kunciItem(item)];
  return v && v > 0 ? v : null;
}
