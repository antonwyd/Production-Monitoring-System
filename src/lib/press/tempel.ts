/** Baca teks hasil salin dari Excel (kolom dipisah Tab) untuk grid plan PPIC. */

/** Angka plan dari sel Excel: "24.000", "24,000", "24000" -> 24000; kosong / "-" -> 0. */
export function angkaSel(s: string): number {
  const d = (s ?? "").replace(/[^\d]/g, "");
  return d ? Number(d) : 0;
}

/** Pecah teks tempelan menjadi baris x kolom. Baris kosong di akhir dibuang. */
export function pecahTabel(teks: string): string[][] {
  const rows = teks
    .replace(/\r/g, "")
    .split("\n")
    .map((r) => r.split("\t"));
  while (rows.length && rows.at(-1)!.every((c) => c.trim() === "")) rows.pop();
  return rows;
}

/** "MC01", "mc 1", "1", "01" -> nomor 1. Selain itu null. */
export function nomorMc(s: string): number | null {
  const m = (s ?? "").trim().match(/^(?:m\/?c\.?\s*)?0*(\d{1,3})$/i);
  return m ? Number(m[1]) : null;
}

export type BarisTempel = { kode: string; type: string | null; qty: number[] };

/**
 * Tempelan satu bulan penuh: tiap baris diawali nomor MC (MC01 / 1), boleh diikuti kolom type,
 * lalu qty tanggal 1, 2, 3, ... Kolom lebih dari jumlah hari (mis. kolom Total) diabaikan.
 * Baris yang tidak diawali nomor MC (judul, total) dilewati.
 */
export function bacaTempelanBulan(teks: string, kodeMc: string[], jumlahHari: number, typeDikenal: string[] = []): { baris: BarisTempel[]; dilewati: number; tidakDikenal: string[] } {
  const perNomor = new Map<number, string>();
  for (const k of kodeMc) {
    const n = nomorMc(k);
    if (n != null) perNomor.set(n, k);
  }
  const dikenal = new Set(typeDikenal.map((t) => t.trim().toUpperCase()));
  const baris: BarisTempel[] = [];
  const tidakDikenal: string[] = [];
  let dilewati = 0;
  const tabel = pecahTabel(teks);
  // Baris judul berisi 1, 2, 3 berurutan menandai kolom tanggal 1 (kalau ikut disalin).
  let kolomHari1: number | null = null;
  for (const r of tabel) {
    const j = r.findIndex((c, k) => nomorMc(c) === 1 && angkaSel(r[k + 1] ?? "") === 2 && angkaSel(r[k + 2] ?? "") === 3 && !/^m/i.test(c.trim()));
    if (j >= 0) {
      kolomHari1 = j;
      break;
    }
  }
  for (const r of tabel) {
    const sel = r.map((c) => c.trim());
    const i = sel.findIndex((c) => c !== "");
    const n = i < 0 ? null : nomorMc(sel[i]);
    if (n == null) {
      dilewati++;
      continue;
    }
    const kode = perNomor.get(n);
    if (!kode) {
      tidakDikenal.push(sel[i]);
      continue;
    }
    if (kolomHari1 != null && kolomHari1 > i) {
      const type = kolomHari1 - i >= 2 ? sel[i + 1] || null : null;
      baris.push({ kode, type, qty: Array.from({ length: jumlahHari }, (_, k) => angkaSel(sel[kolomHari1 + k] ?? "")) });
      continue;
    }
    let rest = sel.slice(i + 1);
    let type: string | null = null;
    // Kolom type: type yang dikenal (mis. "698" di Molding) atau teks yang bukan angka.
    if (rest.length && rest[0] !== "" && (dikenal.has(rest[0].toUpperCase()) || !/^[\d.,\s-]+$/.test(rest[0]))) {
      type = rest[0];
      rest = rest.slice(1);
    }
    baris.push({ kode, type, qty: Array.from({ length: jumlahHari }, (_, k) => angkaSel(rest[k] ?? "")) });
  }
  return { baris, dilewati, tidakDikenal };
}
