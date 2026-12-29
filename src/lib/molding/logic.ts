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
/**
 * Rekap per type: plan dan hasil per hari. Plan dari plan PPIC per type (`planType`) kalau ada,
 * kalau tidak dari plan per MC (type sel plan atau type aktif). Hasil semua MC dengan type sama dijumlah.
 */
export function rekapType(bulan: string, asOf: string, mesin: Mesin[], riwayat: TypeMc[], plan: PlanCell[], hasil: HasilMolding[], planType?: PlanTypeCell[]): RekapType[] {
  const kode = new Map(mesin.map((m) => [m.id, m.kode]));
  const out = new Map<string, RekapType>();
  const get = (t: string) => {
    const nama = t || "(tanpa type)";
    const k = kunciType(nama) || nama;
    let x = out.get(k);
    if (!x) out.set(k, (x = { type: nama, mc: [], plan: 0, planSd: 0, actual: 0, hari: {} }));
    return x;
  };
  const prefix = `${bulan}-`;
  if (planType) {
    for (const p of planType) {
      if (!p.tanggal.startsWith(prefix)) continue;
      const x = get(p.type);
      x.plan += Number(p.qty) || 0;
      if (p.tanggal <= asOf) x.planSd += Number(p.qty) || 0;
    }
  } else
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

/* ---------------- Plan PPIC per type (29 Des 2026) ---------------- */
// PPIC membuat plan Molding per type (bukan per MC). Satu type boleh lebih dari satu baris
// kalau jalan di beberapa MC sekaligus (mis. 608-X3 cavity 4/4 dan 1/4).

export type PlanTypeCell = { baris: string; type: string; cavity: string | null; ct: number | null; tanggal: string; qty: number };
export type BarisPlanType = { baris: string; type: string; cavity: string | null; ct: number | null; harian: Record<string, number> };

/** Kunci type untuk mencocokkan ejaan yang sedikit beda: "696 T12ZZ" == "696T12ZZ", "EWC 0608X" == "EWC0608X". */
export const kunciType = (t: string | null | undefined) => (t ?? "").toUpperCase().replace(/[\s\-_.*]/g, "");

/** Gabung sel plan per baris (untuk grid). Urutan baris mengikuti urutan pertama muncul. */
export function barisPlanType(cells: PlanTypeCell[]): BarisPlanType[] {
  const m = new Map<string, BarisPlanType>();
  for (const c of cells) {
    let b = m.get(c.baris);
    if (!b) m.set(c.baris, (b = { baris: c.baris, type: c.type, cavity: c.cavity, ct: c.ct == null ? null : Number(c.ct), harian: {} }));
    b.harian[c.tanggal] = (b.harian[c.tanggal] ?? 0) + (Number(c.qty) || 0);
  }
  return [...m.values()];
}

/** Total plan per type per tanggal (baris type yang sama dijumlah). */
export function planTypeHari(cells: PlanTypeCell[]): Map<string, { type: string; hari: Map<string, number> }> {
  const m = new Map<string, { type: string; hari: Map<string, number> }>();
  for (const c of cells) {
    const k = kunciType(c.type);
    let x = m.get(k);
    if (!x) m.set(k, (x = { type: c.type, hari: new Map() }));
    x.hari.set(c.tanggal, (x.hari.get(c.tanggal) ?? 0) + (Number(c.qty) || 0));
  }
  return m;
}

/**
 * Turunkan plan per type ke plan per MC supaya ringkasan per MC (target, loss, PDCA) tetap jalan:
 * plan type pada tanggal itu dibagi rata ke MC yang type aktifnya sama pada tanggal itu.
 * Plan type yang belum punya MC tidak masuk ke MC mana pun (tetap terlihat di rekap per type).
 */
export function planPerMc(cells: PlanTypeCell[], mesin: Mesin[], riwayat: TypeMc[]): PlanCell[] {
  const out: PlanCell[] = [];
  const per = planTypeHari(cells);
  const tanggal = [...new Set(cells.map((c) => c.tanggal))].sort();
  for (const d of tanggal) {
    const mcPerType = new Map<string, Mesin[]>();
    for (const m of mesin) {
      const t = typeAktif(riwayat, m.id, d);
      if (!t) continue;
      const k = kunciType(t.type);
      mcPerType.set(k, [...(mcPerType.get(k) ?? []), m]);
    }
    for (const [k, x] of per) {
      const q = x.hari.get(d) ?? 0;
      const mcs = mcPerType.get(k);
      if (!q || !mcs?.length) continue;
      for (const m of mcs) out.push({ mesin_id: m.id, tanggal: d, qty: q / mcs.length, type: x.type });
    }
  }
  return out;
}

/** Pecah teks salinan Excel (Tab) jadi baris x sel; sel bertanda kutip boleh berisi Enter/Tab. */
export function barisTsv(teks: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let kutip = false;
  const t = teks.replace(/\r/g, "");
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (kutip) {
      if (ch === '"' && t[i + 1] === '"') (cell += '"'), i++;
      else if (ch === '"') kutip = false;
      else cell += ch;
    } else if (ch === '"' && cell === "") kutip = true;
    else if (ch === "\t") row.push(cell.trim()), (cell = "");
    else if (ch === "\n") row.push(cell.trim()), rows.push(row), (row = []), (cell = "");
    else cell += ch;
  }
  row.push(cell.trim());
  rows.push(row);
  return rows.filter((r) => r.some((x) => x));
}

export type TempelType = { type: string; cavity: string | null; ct: number | null; qty: number[] };
/**
 * Baca tempelan "Plan Molding" dari Excel PPIC (kolom dipisah Tab), dua bentuk:
 * - format PPIC: No | Part Name | | Cycle Time | Cavity | Plan | tgl 1..31 | Total ... (baris Actual / Balance dilewati),
 * - sederhana: Type | tgl 1..31.
 * Baris judul, TOTAL dan baris tanpa angka dilewati.
 */
export function bacaTempelMolding(teks: string, jumlahHari: number): TempelType[] {
  const angka = (s: string) => {
    const d = (s ?? "").replace(/[^\d]/g, "");
    return d ? Number(d) : 0;
  };
  const desimal = (s: string) => {
    const t = (s ?? "").trim().replace(",", ".");
    return /^\d+(\.\d+)?$/.test(t) ? Number(t) : null;
  };
  const out: TempelType[] = [];
  for (const c of barisTsv(teks)) {
    if (c.every((x) => !x)) continue;
    const j = c.findIndex((x) => /^plan$/i.test(x));
    if (c.some((x) => /^(actual|balance)$/i.test(x)) && j < 0) continue;
    if (c.some((x) => /^total$/i.test(x)) && j < 0 && !c.slice(0, 2).some((x) => x && !/^total$/i.test(x) && !/^\d+$/.test(x))) continue;
    let type = "";
    let cavity: string | null = null;
    let ct: number | null = null;
    let hari: string[];
    if (j >= 0) {
      const depan = c.slice(0, j);
      const cavI = depan.findIndex((x) => /^\d+\s*\/\s*\d+/.test(x));
      if (cavI >= 0) cavity = depan[cavI].replace(/[^\d/]/g, "");
      const ctCell = depan.slice(0, cavI >= 0 ? cavI : depan.length).filter((x) => x).at(-1);
      // Nama part: sel pertama yang bukan nomor urut (kolom No), bukan CT, bukan cavity.
      const kandidat = depan.filter((x, k) => x && k !== cavI && !(k === 0 && /^\d{1,3}$/.test(x)));
      type = kandidat[0] ?? "";
      if (ctCell && ctCell !== type) ct = desimal(ctCell);
      hari = c.slice(j + 1);
    } else {
      const i = c.findIndex((x) => x);
      type = c[i];
      hari = c.slice(i + 1);
      if (/^(no|part|type|total)/i.test(type) || !hari.some((x) => /\d/.test(x))) continue;
    }
    if (!type || /^total$/i.test(type)) continue;
    out.push({ type: type.replace(/\s+/g, " "), cavity, ct, qty: Array.from({ length: jumlahHari }, (_, k) => angka(hari[k] ?? "")) });
  }
  return out;
}

/** Kunci baris unik: type yang muncul lagi jadi "type #2", "type #3". */
export function kunciBaris(types: string[]): string[] {
  const n = new Map<string, number>();
  return types.map((t) => {
    const k = kunciType(t);
    const i = (n.get(k) ?? 0) + 1;
    n.set(k, i);
    return i === 1 ? t : `${t} #${i}`;
  });
}
