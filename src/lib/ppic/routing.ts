import {
  kunciPart,
  SECTION_INDUK,
  type Kelompok,
  type SectionInduk,
  type SelInduk,
} from "../planInduk";

// Routing per part dibaca dari Monthly Production Plan PPIC (tanpa tabel baru):
// part dianggap lewat section X bila ada qty untuk part itu di kolom section X bulan itu.
// Tidak ada asumsi bahwa semua part melewati semua proses.

export type RoutePart = {
  kunci: string;
  part: string;
  kelompok: Kelompok;
  /** Qty per section (D1 + D2 dijumlah). Section yang tidak ada = tidak lewat. */
  qty: Partial<Record<SectionInduk, number>>;
  /** Rincian D per section, mis. { barel: { D1: 100, D2: 50 } }. */
  d: Partial<Record<SectionInduk, Record<string, number>>>;
  route: SectionInduk[];
};

const URUT = SECTION_INDUK.map((s) => s.k);
export const namaSection = (k: SectionInduk) =>
  SECTION_INDUK.find((s) => s.k === k)?.nama ?? k;

/** Satu baris per part (kunci tanpa D), urut sesuai urutan baris Monthly Production Plan. */
export function routingDariInduk(sel: SelInduk[]): RoutePart[] {
  const m = new Map<string, RoutePart & { urut: number }>();
  for (const x of sel) {
    if (!x.part || !(x.qty > 0)) continue;
    const k = `${x.kelompok}|${kunciPart(x.part)}`;
    let r = m.get(k);
    if (!r)
      m.set(
        k,
        (r = {
          kunci: k,
          part: x.part.replace(/\s*\*KD$/i, "").trim(),
          kelompok: x.kelompok,
          qty: {},
          d: {},
          route: [],
          urut: x.urut,
        }),
      );
    r.urut = Math.min(r.urut, x.urut);
    r.qty[x.section] = (r.qty[x.section] ?? 0) + x.qty;
    const dd = (r.d[x.section] ??= {});
    const dk = x.d || "-";
    dd[dk] = (dd[dk] ?? 0) + x.qty;
  }
  return [...m.values()]
    .map((r) => ({ ...r, route: URUT.filter((s) => (r.qty[s] ?? 0) > 0) }))
    .sort((a, b) => a.urut - b.urut)
    .map(({ urut: _u, ...r }) => r);
}

/** Pola routing yang ada + jumlah part tiap pola. */
export function polaRouting(
  rows: RoutePart[],
): { route: SectionInduk[]; parts: string[] }[] {
  const m = new Map<string, { route: SectionInduk[]; parts: string[] }>();
  for (const r of rows) {
    const k = r.route.join(">");
    const x = m.get(k) ?? { route: r.route, parts: [] };
    x.parts.push(r.part);
    m.set(k, x);
  }
  return [...m.values()].sort((a, b) => b.parts.length - a.parts.length);
}

/** Section yang dipakai minimal satu part (kolom tabel). */
export const sectionDipakai = (rows: RoutePart[]) =>
  URUT.filter((s) => rows.some((r) => (r.qty[s] ?? 0) > 0));

export function routingCsv(bulan: string, rows: RoutePart[]): string {
  const S = sectionDipakai(rows);
  const q = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const H = [
    "bulan",
    "kelompok",
    "part",
    "routing",
    ...S.map((s) => `qty_${s}`),
  ];
  const L = rows.map((r) =>
    [
      bulan,
      r.kelompok,
      r.part,
      r.route.map(namaSection).join(" > "),
      ...S.map((s) => r.qty[s] ?? ""),
    ]
      .map(q)
      .join(","),
  );
  return "\uFEFF" + [H.join(","), ...L].join("\r\n");
}
