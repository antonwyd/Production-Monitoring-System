/**
 * Target harian = kapasitas 100% (Press per MC, Molding per type x MC, Barrel M/c, Washing busket).
 * Target bulanan = Monthly Production Plan PPIC (FR/PPC/02). Tidak ada lagi plan turunan per MC / per type.
 */
import type { PlanCell } from "./press/logic";

const pad = (n: number) => String(n).padStart(2, "0");

export function hariBulan(bulan: string): string[] {
  const [y, m] = bulan.split("-").map(Number);
  const n = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: n }, (_, i) => `${bulan}-${pad(i + 1)}`);
}

/** Hari kerja normal: Senin–Jumat. Sabtu/Minggu ikut dihitung hanya kalau ada hasil (lembur). */
export const hariKerjaNormal = (d: string) => {
  const w = new Date(`${d}T00:00:00Z`).getUTCDay();
  return w !== 0 && w !== 6;
};

/** pcs per jam dari isian "kapasitas X pcs per Y jam". */
export const pcsPerJam = (kap: number | null | undefined, perJam: number | null | undefined) => (kap && kap > 0 ? kap / (perJam && perJam > 0 ? perJam : 1) : null);

/** pcs per jam Molding dari cycle time (detik) x cavity aktif. */
export function pcsJamMolding(ct: number | null | undefined, cavity: string | number | null | undefined): number | null {
  if (!ct || ct <= 0) return null;
  const aktif = typeof cavity === "number" ? cavity : cavity ? Number(String(cavity).split("/")[0]) : NaN;
  return Number.isFinite(aktif) && aktif > 0 ? (3600 / ct) * aktif : null;
}

/**
 * Sel target harian dari kapasitas: tiap MC, tiap hari kerja (atau hari yang ada hasilnya) = kapasitas per hari.
 * Dipakai di tempat yang dulu membaca plan per MC, supaya rumus laporan lain tidak berubah.
 */
export function selKapasitas(
  bulan: string,
  mc: { id: number; aktif: boolean; type: string | null; kapHari: number | null; kapTanggal?: (d: string) => { kap: number | null; type: string | null } }[],
  adaHasil: (mesinId: number, d: string) => boolean,
  kerja: (d: string) => boolean = hariKerjaNormal,
): PlanCell[] {
  const out: PlanCell[] = [];
  for (const m of mc) {
    if (!m.aktif) continue;
    for (const d of hariBulan(bulan)) {
      if (!kerja(d) && !adaHasil(m.id, d)) continue;
      const k = m.kapTanggal ? m.kapTanggal(d) : { kap: m.kapHari, type: m.type };
      if (!k.kap || k.kap <= 0) continue;
      out.push({ mesin_id: m.id, tanggal: d, qty: Math.round(k.kap), type: k.type });
    }
  }
  return out;
}

/** Monthly Production Plan dibagi rata ke hari kerja (untuk garis kumulatif bulanan). */
export function indukHarian(total: number, days: string[], kerja: (d: string) => boolean): number[] {
  const n = days.filter(kerja).length;
  return days.map((d) => (n && kerja(d) ? total / n : 0));
}

/** Pengecualian kalender kerja PPIC: Libur (hari Sen–Jum yang libur) / Masuk (Sabtu/Minggu yang masuk). */
export type KalKerja = { tanggal: string; status: "Libur" | "Masuk"; keterangan?: string | null };

/** Fungsi hari kerja dari kalender PPIC; tanggal tanpa pengecualian = Senin–Jumat. */
export function buatKerja(kal: KalKerja[]): (d: string) => boolean {
  const o = new Map(kal.map((k) => [k.tanggal, k.status]));
  return (d) => {
    const s = o.get(d);
    return s ? s === "Masuk" : hariKerjaNormal(d);
  };
}
