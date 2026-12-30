import "server-only";
import { audit, del, sel, supaReady, ups } from "./db/supa";
import { kunciItem, type StdOiban } from "./oibanKunci";

export type BarisStd = {
  item: string;
  qty: number | null;
  diubah_oleh: string;
  diubah_pada: string;
};

export async function daftarOibanStandar(): Promise<BarisStd[]> {
  if (!supaReady()) return [];
  try {
    return await sel<BarisStd>(
      "oiban_standar?select=item,qty,diubah_oleh,diubah_pada&order=item",
    );
  } catch {
    return [];
  }
}

/** Peta kunci item -> pcs per oiban (hanya yang terisi). */
export async function petaOibanStandar(): Promise<StdOiban> {
  const m: StdOiban = {};
  for (const r of await daftarOibanStandar())
    if (r.qty && r.qty > 0) m[kunciItem(r.item)] = r.qty;
  return m;
}

export async function simpanOibanStandar(
  rows: { item: string; qty: number | null }[],
  hapus: string[],
  oleh: string,
) {
  const lama = await daftarOibanStandar();
  const bersih = rows
    .map((r) => ({
      item: r.item.trim(),
      qty: r.qty == null ? null : Math.round(r.qty),
    }))
    .filter((r) => r.item);
  const kunci = new Set<string>();
  for (const r of bersih) {
    if (r.qty != null && (r.qty <= 0 || r.qty > 1_000_000))
      throw new Error(`Qty ${r.item} tidak wajar.`);
    const k = kunciItem(r.item);
    if (kunci.has(k)) throw new Error(`Item ${r.item} dobel.`);
    kunci.add(k);
  }
  const now = new Date().toISOString();
  if (bersih.length)
    await ups(
      "oiban_standar",
      bersih.map((r) => ({ ...r, diubah_oleh: oleh, diubah_pada: now })),
      "item",
    );
  for (const h of hapus)
    await del(`oiban_standar?item=eq.${encodeURIComponent(h)}`);
  await audit(oleh, "oiban_standar", "-", "simpan", lama, {
    rows: bersih,
    hapus,
  });
  return bersih.length;
}
