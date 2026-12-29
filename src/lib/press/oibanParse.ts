// Parser lot & oiban Press (tanpa akses database, bisa dites).

export type OibanBaris = { item: string; item_id: string | null; lot: string; oiban: number; qty: number };

/** "325-333, 340" -> [325..333, 340]. Maks. 500 oiban per input. */
export function rentangOiban(teks: string): number[] {
  const out = new Set<number>();
  for (const bag of teks.split(/[,;\s]+/).filter(Boolean)) {
    const m = bag.match(/^(\d+)(?:-(\d+))?$/);
    if (!m) throw new Error(`Oiban "${bag}" tidak dikenali. Contoh: 325-333, 340`);
    const a = Number(m[1]);
    const b = m[2] ? Number(m[2]) : a;
    if (a <= 0 || b < a) throw new Error(`Rentang oiban "${bag}" tidak valid.`);
    if (b - a > 500) throw new Error(`Rentang oiban "${bag}" terlalu panjang (maks. 500).`);
    for (let i = a; i <= b; i++) out.add(i);
  }
  if (out.size > 500) throw new Error("Maks. 500 oiban sekali input.");
  return [...out].sort((x, y) => x - y);
}

const angka = (s: string) => Number(String(s).replace(/[.,\s](?=\d{3}\b)/g, "").replace(",", "."));

/**
 * Tempel daftar dari sistem lain (kolom dipisah tab, mis. ITEMID | ITEM NAME | QTY | UNIT | LOTNUMBER | OIBAN).
 * Baris judul dipakai untuk mencari kolom; tanpa judul dipakai urutan di atas.
 */
export function parseTempel(teks: string): { rows: OibanBaris[]; salah: string[] } {
  const lines = teks.split(/\r?\n/).map((l) => l.trimEnd()).filter((l) => l.trim());
  const split = (l: string) => (l.includes("\t") ? l.split("\t") : l.split(/\s{2,}|\s*\|\s*/)).map((c) => c.trim());
  let idx = { itemId: 0, item: 1, qty: 2, lot: 4, oiban: 5 };
  let mulai = 0;
  if (lines.length) {
    const h = split(lines[0]).map((c) => c.toUpperCase().replace(/[^A-Z]/g, ""));
    const cari = (...k: string[]) => h.findIndex((c) => k.includes(c));
    if (cari("OIBAN") >= 0 || cari("LOTNUMBER", "LOT", "LOTNO") >= 0) {
      idx = { itemId: cari("ITEMID", "ITEMCODE", "KODEITEM"), item: cari("ITEMNAME", "ITEM", "NAMAITEM", "PART"), qty: cari("QTY", "QUANTITY", "JUMLAH"), lot: cari("LOTNUMBER", "LOT", "LOTNO"), oiban: cari("OIBAN") };
      mulai = 1;
    }
  }
  const rows: OibanBaris[] = [];
  const salah: string[] = [];
  for (const [n, l] of lines.slice(mulai).entries()) {
    const c = split(l);
    const item = (idx.item >= 0 ? c[idx.item] : "") || (idx.itemId >= 0 ? c[idx.itemId] : "");
    const lot = idx.lot >= 0 ? c[idx.lot] : "";
    const oiban = idx.oiban >= 0 ? angka(c[idx.oiban] ?? "") : NaN;
    const qty = idx.qty >= 0 ? angka(c[idx.qty] ?? "") : NaN;
    if (!item || !lot || !Number.isInteger(oiban) || oiban <= 0 || !Number.isFinite(qty) || qty <= 0) {
      salah.push(`Baris ${n + 1 + mulai}: ${l.slice(0, 80)}`);
      continue;
    }
    rows.push({ item, item_id: idx.itemId >= 0 && c[idx.itemId] ? c[idx.itemId] : null, lot, oiban, qty: Math.round(qty) });
  }
  return { rows, salah };
}

/** Ringkas daftar oiban jadi teks rentang: [325,326,327,330] -> "325-327, 330". */
export function teksRentang(list: number[]): string {
  const s = [...list].sort((a, b) => a - b);
  const out: string[] = [];
  for (let i = 0; i < s.length; ) {
    let j = i;
    while (j + 1 < s.length && s[j + 1] === s[j] + 1) j++;
    out.push(i === j ? String(s[i]) : `${s[i]}-${s[j]}`);
    i = j + 1;
  }
  return out.join(", ");
}
