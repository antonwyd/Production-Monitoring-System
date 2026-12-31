import "server-only";
// Halaman "Plan" di tiap section: hanya plan section itu, diambil dari Monthly Production Plan PPIC.
import { kerjaBulan } from "./kalenderKerja";
import { bacaInduk, infoInduk } from "./planIndukData";
import { KELOMPOK, kunciPart, totalInduk, type Kelompok, type SectionInduk, type SelInduk } from "./planInduk";
import { hariBulan, hariKerjaNormal, pcsJamMolding } from "./kapasitas";
import { dashboard as dashPress } from "./press/data";
import { JAM_MOLDING, masterType } from "./molding/data";
import { kunciType } from "./molding/logic";
import { dataPlan as planBarel, daftarType as typeBarel } from "./barel/data";

export type BarisPlan = { part: string; d: string; kelompok: Kelompok; qty: number; perHari: number; tsubo?: number | null; qtyTsubo?: number | null; kapHari?: number | null };
export type BlokPlan = { section: SectionInduk; total: number; baris: BarisPlan[]; kelompok: { k: Kelompok; nama: string; qty: number }[] };

const urutkan = (s: SelInduk[], sec: SectionInduk) => s.filter((x) => x.section === sec && x.part && x.qty > 0).sort((a, b) => a.urut - b.urut);

function blok(s: SelInduk[], sec: SectionInduk, hk: number, extra?: (x: SelInduk) => Partial<BarisPlan>): BlokPlan {
  return {
    section: sec,
    total: totalInduk(s, sec),
    kelompok: KELOMPOK.map((k) => ({ k: k.k, nama: k.nama, qty: totalInduk(s, sec, k.k) })).filter((k) => k.qty > 0),
    baris: urutkan(s, sec).map((x) => ({ part: x.part, d: x.d, kelompok: x.kelompok, qty: x.qty, perHari: hk ? x.qty / hk : 0, ...(extra?.(x) ?? {}) })),
  };
}

export async function planSection(modul: "press" | "molding" | "barel" | "qa", bulan: string) {
  const [s, info] = await Promise.all([bacaInduk(bulan), infoInduk(bulan)]);
  const hkNormal = hariBulan(bulan).filter(await kerjaBulan(bulan)).length;

  if (modul === "barel") {
    const [d, types] = await Promise.all([planBarel(bulan).catch(() => null), typeBarel()]);
    const hk = d?.kal.filter((h) => h.kerja).length || hkNormal;
    const Q = new Map(types.map((t) => [kunciPart(t.type, t.d), Number(t.qty_kakei ?? t.qty_jiki ?? 0) || null]));
    const b = blok(s, "barel", hk, (x) => {
      const q = Q.get(kunciPart(x.part, x.d)) ?? null;
      return { qtyTsubo: q, tsubo: q ? x.qty / q : null };
    });
    const mcHari = (l: string) => Number(d?.setting.find((x) => x.line === l)?.plan_mc_hari ?? (l === "kakei" ? 150 : 82));
    const kapHari = mcHari("kakei") + mcHari("jiki");
    const tsubo = b.baris.reduce((a, r) => a + (r.tsubo ?? 0), 0);
    return { info, hk, blok: [b], barel: { tsubo, tsuboHari: hk ? tsubo / hk : 0, kapHari, kapBulan: kapHari * hk, kakei: mcHari("kakei"), jiki: mcHari("jiki"), tanpaQty: b.baris.filter((r) => !r.qtyTsubo).map((r) => `${r.part} ${r.d}`.trim()) } };
  }
  if (modul === "molding") {
    const master = await masterType().catch(() => []);
    const M = new Map(master.map((t) => [kunciType(t.kode), t]));
    const b = blok(s, "molding", hkNormal, (x) => {
      const t = M.get(kunciType(x.part));
      const pj = t ? pcsJamMolding(t.ct, t.cavity) : null;
      return { kapHari: pj ? pj * JAM_MOLDING : null };
    });
    return { info, hk: hkNormal, blok: [b] };
  }
  if (modul === "press") {
    const d = await dashPress(bulan, `${bulan}-31`).catch(() => null);
    const kapBulan = d ? d.rows.reduce((a, r) => a + r.planBulan, 0) : 0;
    return { info, hk: hkNormal, blok: [blok(s, "press", hkNormal)], press: { kapBulan, kapHari: hkNormal ? kapBulan / hkNormal : 0 } };
  }
  return { info, hk: hkNormal, blok: (["drum_pf", "bowl_pf", "seiretsu", "senbetsu"] as SectionInduk[]).map((sec) => blok(s, sec, hkNormal)) };
}
