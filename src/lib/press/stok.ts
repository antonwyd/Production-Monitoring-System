/**
 * Stok Press per MC, mengikuti Excel "Control Daily Production Press" (FR/PRS/16/00):
 *   Last Stock = First Stock + Result - Out to Barrel
 * First Stock bulan ini = stok awal yang diisi (stock opname) atau, kalau tidak diisi, Last Stock bulan sebelumnya.
 */
import { daysOfMonth, type Mesin, type PlanCell } from "./logic";

export type StokAwal = { bulan: string; mesin_id: number; type: string | null; qty: number };
export type Kirim = { tanggal: string; mesin_id: number; type: string | null; qty: number; tujuan?: string; catatan?: string | null; diinput_oleh?: string };
export type HasilPcs = { mesin_id: number; tanggal: string; pcs_ok: number; jam_jalan?: number | null; jam_ot?: number | null; type?: string | null };

export type StokHari = { tanggal: string; plan: number; result: number | null; kirim: number; jam: number | null; stok: number };
export type StokMc = {
  mesin: Mesin;
  type: string;
  awal: number;
  /** opname = diisi untuk bulan ini; bawaan = stok akhir bulan lalu; kosong = belum pernah diisi. */
  sumber: "opname" | "bawaan" | "kosong";
  plan: number;
  planSd: number;
  result: number;
  /** Result - plan bulan (sama dengan kolom Balance di Excel). */
  balance: number;
  kirim: number;
  jam: number;
  /** Stok akhir bulan (Last Stock) dengan data s/d hari ini. */
  akhir: number;
  hari: StokHari[];
};

const bulanOf = (d: string) => d.slice(0, 7);

/**
 * Stok awal per MC untuk `bulan`: baris stok awal bulan itu, atau stok awal terakhir sebelumnya
 * + result - kirim di antaranya. `hasil` dan `kirim` minimal mencakup bulan basis s/d sebelum `bulan`.
 */
export function stokAwalBulan(bulan: string, mesinIds: number[], awal: StokAwal[], hasil: HasilPcs[], kirim: Kirim[]) {
  const out = new Map<number, { qty: number; sumber: StokMc["sumber"]; basis: string | null }>();
  for (const id of mesinIds) {
    const basis = awal
      .filter((a) => a.mesin_id === id && a.bulan <= bulan)
      .sort((a, b) => (a.bulan < b.bulan ? 1 : -1))[0];
    if (!basis) {
      out.set(id, { qty: 0, sumber: "kosong", basis: null });
      continue;
    }
    if (basis.bulan === bulan) {
      out.set(id, { qty: Number(basis.qty), sumber: "opname", basis: basis.bulan });
      continue;
    }
    const dalam = (t: string) => bulanOf(t) >= basis.bulan && bulanOf(t) < bulan;
    const masuk = hasil.filter((h) => h.mesin_id === id && dalam(h.tanggal)).reduce((s, h) => s + Number(h.pcs_ok || 0), 0);
    const keluar = kirim.filter((k) => k.mesin_id === id && dalam(k.tanggal)).reduce((s, k) => s + Number(k.qty || 0), 0);
    out.set(id, { qty: Number(basis.qty) + masuk - keluar, sumber: "bawaan", basis: basis.bulan });
  }
  return out;
}

/** Bulan basis paling awal yang dibutuhkan untuk menghitung stok awal `bulan`. */
export function basisTerawal(bulan: string, awal: StokAwal[]): string {
  const per = new Map<number, string>();
  for (const a of awal) if (a.bulan <= bulan && (!per.has(a.mesin_id) || a.bulan > per.get(a.mesin_id)!)) per.set(a.mesin_id, a.bulan);
  return [...per.values()].sort()[0] ?? bulan;
}

/** Tabel stok per MC satu bulan, seperti sheet INPUT DAILY. */
export function stokBulanan(bulan: string, asOf: string, mesin: Mesin[], plan: PlanCell[], awal: StokAwal[], hasil: HasilPcs[], kirim: Kirim[]): StokMc[] {
  const days = daysOfMonth(bulan);
  const aktif = mesin.filter((m) => m.aktif);
  const awalMap = stokAwalBulan(bulan, aktif.map((m) => m.id), awal, hasil, kirim);
  const key = (id: number, d: string) => `${id}|${d}`;
  const P = new Map(plan.map((p) => [key(p.mesin_id, p.tanggal), p]));
  const H = new Map(hasil.filter((h) => bulanOf(h.tanggal) === bulan).map((h) => [key(h.mesin_id, h.tanggal), h]));
  const K = new Map(kirim.filter((k) => bulanOf(k.tanggal) === bulan).map((k) => [key(k.mesin_id, k.tanggal), k]));
  return aktif.map((m) => {
    const a = awalMap.get(m.id)!;
    const typeAwal = awal.find((x) => x.mesin_id === m.id && x.bulan === bulan)?.type;
    let type = typeAwal || m.type_utama || "";
    let stok = a.qty,
      planBulan = 0,
      planSd = 0,
      result = 0,
      kirimTot = 0,
      jam = 0;
    const hari: StokHari[] = days.map((d) => {
      const p = P.get(key(m.id, d));
      const h = H.get(key(m.id, d));
      const k = K.get(key(m.id, d));
      if (p?.type) type = p.type;
      if (h?.type) type = h.type;
      const q = p?.qty ?? 0;
      planBulan += q;
      if (d <= asOf) planSd += q;
      const r = h ? Number(h.pcs_ok) : null;
      const kq = k ? Number(k.qty) : 0;
      const j = h ? Number(h.jam_jalan ?? 0) + Number(h.jam_ot ?? 0) : null;
      result += r ?? 0;
      kirimTot += kq;
      jam += j ?? 0;
      stok += (r ?? 0) - kq;
      return { tanggal: d, plan: q, result: r, kirim: kq, jam: j, stok };
    });
    return { mesin: m, type, awal: a.qty, sumber: a.sumber, plan: planBulan, planSd, result, balance: result - planBulan, kirim: kirimTot, jam, akhir: stok, hari };
  });
}

/** Stok MC di akhir hari sebelum `tanggal` (dipakai di Input Hasil). */
export function stokSebelum(row: StokMc, tanggal: string): number {
  const prev = row.hari.filter((h) => h.tanggal < tanggal).at(-1);
  return prev ? prev.stok : row.awal;
}

export type StokType = { type: string; mc: string[]; awal: number; plan: number; result: number; balance: number; kirim: number; akhir: number };
/** Ringkasan stok per type (gabungan MC dengan type yang sama). */
export function perType(rows: StokMc[]): StokType[] {
  const m = new Map<string, StokType>();
  for (const r of rows) {
    const t = r.type || "(tanpa type)";
    const x = m.get(t) ?? { type: t, mc: [], awal: 0, plan: 0, result: 0, balance: 0, kirim: 0, akhir: 0 };
    x.mc.push(r.mesin.kode);
    x.awal += r.awal;
    x.plan += r.plan;
    x.result += r.result;
    x.balance += r.balance;
    x.kirim += r.kirim;
    x.akhir += r.akhir;
    m.set(t, x);
  }
  return [...m.values()].sort((a, b) => a.type.localeCompare(b.type));
}
