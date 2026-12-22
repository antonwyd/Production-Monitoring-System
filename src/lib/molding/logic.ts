// Molding: logika murni (tanpa database) supaya bisa dites.
// Bedanya dengan Press: satu MC bisa ganti type (hitungan minggu/bulan), jadi
// - type aktif per MC disimpan sebagai riwayat (berlaku mulai tanggal X),
// - hasil harian per tanggal + MC + type (hari ganti type boleh 2 baris),
// - stok dihitung per type, bukan per MC.
import { daysOfMonth, ringkas, type Hasil, type Mesin, type PlanCell } from "../press/logic";

export type TypeMc = { mesin_id: number; berlaku_mulai: string; type: string; catatan?: string | null; diinput_oleh?: string; diinput_pada?: string };
export type HasilMolding = Omit<Hasil, "material_kg"> & { id?: number; material_kg?: number | null };
export type StokAwalType = { bulan: string; type: string; qty: number };
export type KirimQa = { tanggal: string; type: string; qty: number; tujuan?: string; catatan?: string | null; diinput_oleh?: string };

/** Type yang berlaku untuk MC pada tanggal itu (baris riwayat terakhir dengan berlaku_mulai <= tanggal). */
export function typeAktif(riwayat: TypeMc[], mesinId: number, tanggal: string): TypeMc | null {
  let best: TypeMc | null = null;
  for (const r of riwayat) if (r.mesin_id === mesinId && r.berlaku_mulai <= tanggal && (!best || r.berlaku_mulai > best.berlaku_mulai)) best = r;
  return best;
}

/** Riwayat satu MC, terbaru dulu. */
export const riwayatMc = (riwayat: TypeMc[], mesinId: number) => riwayat.filter((r) => r.mesin_id === mesinId).sort((a, b) => (a.berlaku_mulai < b.berlaku_mulai ? 1 : -1));

/**
 * Gabungkan baris hasil per MC per hari (hari ganti type bisa 2 baris) jadi satu baris per MC per hari,
 * supaya ringkasan per MC (plan vs actual) memakai rumus Press yang sama.
 * pcs dijumlah, jam dijumlah, type digabung "A + B", status mati hanya kalau semua baris mati.
 */
export function gabungPerMc(hasil: HasilMolding[]): Hasil[] {
  const m = new Map<string, Hasil>();
  for (const h of hasil) {
    const k = `${h.mesin_id}|${h.tanggal}`;
    const a = m.get(k);
    if (!a) {
      m.set(k, { ...h, material_kg: null, pcs_ok: Number(h.pcs_ok) || 0 });
      continue;
    }
    a.pcs_ok += Number(h.pcs_ok) || 0;
    a.jam_jalan = a.jam_jalan == null && h.jam_jalan == null ? null : Number(a.jam_jalan ?? 0) + Number(h.jam_jalan ?? 0);
    a.jam_ot = a.jam_ot == null && h.jam_ot == null ? null : Number(a.jam_ot ?? 0) + Number(h.jam_ot ?? 0);
    a.type = [a.type, h.type].filter(Boolean).join(" + ");
    a.mc_status = a.mc_status === "mati" && h.mc_status === "mati" ? "mati" : "running";
    a.penyebab = [a.penyebab, h.penyebab].filter(Boolean).join("; ") || null;
    a.kategori_4m = a.kategori_4m ?? h.kategori_4m;
    a.operator = a.operator ?? h.operator;
  }
  return [...m.values()];
}

/** Mesin dengan type_utama diganti type aktif per tanggal asOf (untuk tampilan). */
export function denganTypeAktif(mesin: Mesin[], riwayat: TypeMc[], tanggal: string): Mesin[] {
  return mesin.map((m) => ({ ...m, type_utama: typeAktif(riwayat, m.id, tanggal)?.type ?? m.type_utama }));
}

/** Ringkasan per MC satu bulan (plan PPIC vs hasil), memakai rumus Press. */
export function ringkasMolding(bulan: string, asOf: string, jam: number, mesin: Mesin[], riwayat: TypeMc[], plan: PlanCell[], original: PlanCell[], hasil: HasilMolding[]) {
  return ringkas(bulan, asOf, jam, denganTypeAktif(mesin, riwayat, asOf), plan, original, gabungPerMc(hasil));
}

export type RekapType = { type: string; mc: string[]; plan: number; planSd: number; actual: number; hari: Record<string, number> };
/** Rekap per type: plan (dari plan PPIC per MC, type sel plan atau type aktif) dan hasil per hari. */
export function rekapType(bulan: string, asOf: string, mesin: Mesin[], riwayat: TypeMc[], plan: PlanCell[], hasil: HasilMolding[]): RekapType[] {
  const kode = new Map(mesin.map((m) => [m.id, m.kode]));
  const out = new Map<string, RekapType>();
  const get = (t: string) => {
    const k = t || "(tanpa type)";
    let x = out.get(k);
    if (!x) out.set(k, (x = { type: k, mc: [], plan: 0, planSd: 0, actual: 0, hari: {} }));
    return x;
  };
  const prefix = `${bulan}-`;
  for (const p of plan) {
    if (!p.tanggal.startsWith(prefix) || !kode.has(p.mesin_id)) continue;
    const x = get(p.type || typeAktif(riwayat, p.mesin_id, p.tanggal)?.type || "");
    x.plan += Number(p.qty) || 0;
    if (p.tanggal <= asOf) x.planSd += Number(p.qty) || 0;
  }
  for (const h of hasil) {
    if (!h.tanggal.startsWith(prefix) || h.tanggal > asOf) continue;
    const x = get(h.type || "");
    const q = Number(h.pcs_ok) || 0;
    x.actual += q;
    x.hari[h.tanggal] = (x.hari[h.tanggal] ?? 0) + q;
    const k = kode.get(h.mesin_id);
    if (k && !x.mc.includes(k)) x.mc.push(k);
  }
  for (const x of out.values()) x.mc.sort();
  return [...out.values()].filter((x) => x.plan > 0 || x.actual > 0).sort((a, b) => a.type.localeCompare(b.type));
}

export type StokHariType = { tanggal: string; result: number; kirim: number; stok: number };
export type StokType = { type: string; awal: number; sumber: "opname" | "bawaan" | "kosong"; result: number; kirim: number; akhir: number; hari: StokHariType[] };

/**
 * Stok Molding per type: Last Stock = First Stock + Result - Kirim ke QA.
 * First Stock bulan ini = stok awal yang diisi (opname) atau stok akhir bulan sebelumnya.
 * `hasil` dan `kirim` minimal mencakup bulan basis s/d akhir `bulan`.
 */
export function stokPerType(bulan: string, awal: StokAwalType[], hasil: { tanggal: string; type: string | null; pcs_ok: number }[], kirim: KirimQa[]): StokType[] {
  const days = daysOfMonth(bulan);
  const bulanOf = (d: string) => d.slice(0, 7);
  const types = new Set<string>();
  for (const a of awal) if (a.bulan <= bulan) types.add(a.type);
  for (const h of hasil) if (h.type && bulanOf(h.tanggal) <= bulan) types.add(h.type);
  for (const k of kirim) if (bulanOf(k.tanggal) <= bulan) types.add(k.type);
  const rows: StokType[] = [];
  for (const t of types) {
    const basis = awal.filter((a) => a.type === t && a.bulan <= bulan).sort((a, b) => (a.bulan < b.bulan ? 1 : -1))[0];
    const mulai = basis ? basis.bulan : "0000-00";
    const sebelum = (d: string) => bulanOf(d) >= mulai && bulanOf(d) < bulan;
    const masuk = hasil.filter((h) => h.type === t && sebelum(h.tanggal)).reduce((s, h) => s + Number(h.pcs_ok || 0), 0);
    const keluar = kirim.filter((k) => k.type === t && sebelum(k.tanggal)).reduce((s, k) => s + Number(k.qty || 0), 0);
    const sumber: StokType["sumber"] = basis?.bulan === bulan ? "opname" : basis || masuk || keluar ? "bawaan" : "kosong";
    const nilaiAwal = basis?.bulan === bulan ? Number(basis.qty) : Number(basis?.qty ?? 0) + masuk - keluar;
    let stok = nilaiAwal,
      result = 0,
      kirimTot = 0;
    const H = new Map<string, number>();
    for (const h of hasil) if (h.type === t && bulanOf(h.tanggal) === bulan) H.set(h.tanggal, (H.get(h.tanggal) ?? 0) + Number(h.pcs_ok || 0));
    const K = new Map<string, number>();
    for (const k of kirim) if (k.type === t && bulanOf(k.tanggal) === bulan) K.set(k.tanggal, (K.get(k.tanggal) ?? 0) + Number(k.qty || 0));
    const hari = days.map((d) => {
      const r = H.get(d) ?? 0;
      const kq = K.get(d) ?? 0;
      result += r;
      kirimTot += kq;
      stok += r - kq;
      return { tanggal: d, result: r, kirim: kq, stok };
    });
    rows.push({ type: t, awal: nilaiAwal, sumber, result, kirim: kirimTot, akhir: stok, hari });
  }
  return rows.sort((a, b) => a.type.localeCompare(b.type));
}

/** Stok type di akhir hari sebelum `tanggal`. */
export function stokTypeSebelum(row: StokType, tanggal: string): number {
  const prev = row.hari.filter((h) => h.tanggal < tanggal).at(-1);
  return prev ? prev.stok : row.awal;
}
