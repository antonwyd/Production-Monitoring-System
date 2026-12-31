// Laporan Plan & Actual bulanan per section (format PPIC: MC, operator, jam normal, lembur, produktivitas).
// Logika murni (tanpa database) supaya bisa dites. Produktivitas = pcs ÷ total jam orang (normal + lembur).
import type { Kelompok, SectionInduk, SelInduk } from "../planInduk";
import type { PvaSection, RinciPva } from "./aktual";

export const JAM_HARI = 8;

/** Baris laporan. sumber = section Monthly Production Plan + kelompok; rinci = kunci rincian aktual (aktual.ts). */
export const BARIS = [
  {
    k: "molding",
    nama: "Molding",
    sec: "molding",
    kel: null,
    rinci: "molding",
  },
  { k: "press", nama: "Press", sec: "press", kel: null, rinci: "press" },
  {
    k: "barel_kakei",
    nama: "Barrel Kakeishiki",
    sec: "barel",
    kel: null,
    rinci: "barel_kakei",
  },
  {
    k: "barel_jiki",
    nama: "Barrel Jiki",
    sec: "barel",
    kel: null,
    rinci: "barel_jiki",
  },
  {
    k: "drum_pf",
    nama: "Drum PF",
    sec: "drum_pf",
    kel: null,
    rinci: "drum-pf",
  },
  {
    k: "bowl_pf_iron",
    nama: "Bowl PF Iron",
    sec: "bowl_pf",
    kel: "iron",
    rinci: "bowl-pf-iron",
  },
  {
    k: "bowl_pf_plastik",
    nama: "Bowl PF Plastik",
    sec: "bowl_pf",
    kel: "plastic",
    rinci: "bowl-pf-plastik",
  },
  {
    k: "seiretsu_iron",
    nama: "Seiretsu Iron",
    sec: "seiretsu",
    kel: "iron",
    rinci: "seiretsu-iron",
  },
  {
    k: "seiretsu_plastik",
    nama: "Seiretsu Plastik",
    sec: "seiretsu",
    kel: "plastic",
    rinci: "seiretsu-plastik",
  },
  {
    k: "senbetsu_iron",
    nama: "Senbetsu Iron",
    sec: "senbetsu",
    kel: "iron",
    rinci: "senbetsu-iron",
  },
  {
    k: "senbetsu_plastik",
    nama: "Senbetsu Plastik",
    sec: "senbetsu",
    kel: "plastic",
    rinci: "senbetsu-plastik",
  },
  {
    k: "wash_iron",
    nama: "Washing Iron",
    sec: "wash",
    kel: "iron",
    rinci: null,
  },
  {
    k: "wash_plastik",
    nama: "Washing Plastik",
    sec: "wash",
    kel: "plastic",
    rinci: null,
  },
  { k: "fg_iron", nama: "FG Iron", sec: "fg", kel: "iron", rinci: null },
  {
    k: "fg_plastik",
    nama: "FG Plastik",
    sec: "fg",
    kel: "plastic",
    rinci: null,
  },
  {
    k: "delivery_iron",
    nama: "Delivery Iron",
    sec: "delivery",
    kel: "iron",
    rinci: null,
  },
  {
    k: "delivery_plastik",
    nama: "Delivery Plastik",
    sec: "delivery",
    kel: "plastic",
    rinci: null,
  },
] as const satisfies readonly {
  k: string;
  nama: string;
  sec: SectionInduk;
  kel: "iron" | "plastic" | null;
  rinci: string | null;
}[];
export type KunciBaris = (typeof BARIS)[number]["k"];
export const kunciBaris = new Set<string>(BARIS.map((b) => b.k));

/** Isian PPIC (tabel plan_manpower). null = otomatis. */
export type InputManpower = {
  baris: string;
  plan_mc: number | null;
  plan_operator: number | null;
  plan_jam_normal: number | null;
  plan_jam_ot: number | null;
  act_mc: number | null;
  act_operator: number | null;
  act_jam_normal: number | null;
  act_jam_ot: number | null;
  act_pcs: number | null;
  catatan: string | null;
};
export const KOLOM_INPUT = [
  "plan_mc",
  "plan_operator",
  "plan_jam_normal",
  "plan_jam_ot",
  "act_mc",
  "act_operator",
  "act_jam_normal",
  "act_jam_ot",
  "act_pcs",
] as const;

/** Angka + asal (otomatis dari data / isian PPIC / default rumus / kosong). */
export type Asal = "data" | "input" | "rumus" | null;
export type Nilai = { v: number | null; asal: Asal };
const N = (v: number | null | undefined, asal: Asal): Nilai =>
  v == null || !Number.isFinite(v) ? { v: null, asal: null } : { v, asal };
const pilih = (input: number | null | undefined, ...lain: Nilai[]): Nilai =>
  input != null
    ? N(input, "input")
    : (lain.find((x) => x.v != null) ?? N(null, null));

export type BarisManpower = {
  k: string;
  nama: string;
  plan: {
    mc: Nilai;
    operator: Nilai;
    pcs: Nilai;
    jamNormal: Nilai;
    jamOt: Nilai;
    jamTotal: number | null;
    jamPerOrang: number | null;
    produktivitas: number | null;
  };
  act: {
    mc: Nilai;
    operator: Nilai;
    pcs: Nilai;
    ach: number | null;
    gap: number | null;
    jamNormal: Nilai;
    jamOt: Nilai;
    jamTotal: number | null;
    jamPerOrang: number | null;
    /** Total jam actual ÷ total jam plan. */
    pakaiJam: number | null;
    produktivitas: number | null;
    /** Produktivitas actual ÷ plan. */
    produktivitasVsPlan: number | null;
    /** Porsi lembur dari total jam actual. */
    porsiOt: number | null;
  };
  catatan: string | null;
};

const bagi = (a: number | null, b: number | null) =>
  a != null && b ? a / b : null;
const tambah = (a: Nilai, b: Nilai) =>
  a.v == null && b.v == null ? null : (a.v ?? 0) + (b.v ?? 0);

export function planIndukBaris(
  sel: SelInduk[],
  sec: SectionInduk,
  kel: "iron" | "plastic" | null,
): number {
  // Baris total kelompok (part '') dari Excel PPIC; Shield ikut Iron (Senbetsu Iron = Iron + Shield).
  const ok = (k: Kelompok) =>
    kel == null || (kel === "plastic" ? k === "plastic" : k !== "plastic");
  return sel
    .filter((x) => x.section === sec && x.part === "" && ok(x.kelompok))
    .reduce((a, x) => a + x.qty, 0);
}

export function susunManpower(x: {
  sel: SelInduk[];
  pva: PvaSection[];
  input: InputManpower[];
  hariKerja: number;
  /** Section yang boleh dilihat role ini (Press/Molding disembunyikan untuk non-admin). */
  boleh?: (sec: SectionInduk) => boolean;
  /** Pcs/jam actual bulan lalu per baris: dasar lembur plan otomatis (keputusan Anton 30 Des). */
  prodLalu?: Map<string, number>;
}) {
  const I = new Map(x.input.map((r) => [r.baris, r]));
  const R = new Map<string, RinciPva>();
  for (const s of x.pva) for (const r of s.rinci ?? []) R.set(r.kunci, r);
  const rows: BarisManpower[] = [];
  for (const b of BARIS) {
    if (x.boleh && !x.boleh(b.sec)) continue;
    const inp = I.get(b.k);
    const rc = b.rinci ? R.get(b.rinci) : undefined;
    const pcsInduk = planIndukBaris(x.sel, b.sec, b.kel);
    // Barrel per line: plan line (setting Barrel, dibagi otomatis dari Monthly Production Plan).
    const planPcs = rc?.planBulan != null ? rc.planBulan : pcsInduk;
    const actPcs = b.rinci ? N(rc?.actual, "data") : N(inp?.act_pcs, "input");
    const pOp = N(inp?.plan_operator, "input");
    const pJn = pilih(
      inp?.plan_jam_normal,
      N(pOp.v != null ? pOp.v * x.hariKerja * JAM_HARI : null, "rumus"),
    );
    // Lembur plan = jam dibutuhkan (plan pcs ÷ pcs/jam bulan lalu) − jam normal plan, minimal 0.
    const lalu = x.prodLalu?.get(b.k);
    const pJo = pilih(
      inp?.plan_jam_ot,
      N(
        lalu && planPcs && pJn.v != null
          ? Math.max(0, planPcs / lalu - pJn.v)
          : null,
        "rumus",
      ),
    );
    const pTot = tambah(pJn, pJo);
    const aOp = pilih(inp?.act_operator, N(rc?.orang?.jumlah, "data"));
    const aJn = pilih(inp?.act_jam_normal, N(rc?.orang?.jamNormal, "data"));
    const aJo = pilih(
      inp?.act_jam_ot,
      N(rc?.orang?.jamOt, "data"),
      N(rc?.jamOt, "data"),
    );
    const aTot = tambah(aJn, aJo);
    const pProd = bagi(planPcs || null, pTot);
    const aProd = bagi(actPcs.v, aTot);
    if (!planPcs && actPcs.v == null && !inp) continue;
    rows.push({
      k: b.k,
      nama: b.nama,
      plan: {
        mc: N(inp?.plan_mc, "input"),
        operator: pOp,
        pcs: N(planPcs || null, "data"),
        jamNormal: pJn,
        jamOt: pJo,
        jamTotal: pTot,
        jamPerOrang: bagi(pTot, pOp.v),
        produktivitas: pProd,
      },
      act: {
        mc: pilih(inp?.act_mc, N(rc?.mcJalan, "data")),
        operator: aOp,
        pcs: actPcs,
        ach: bagi(actPcs.v, planPcs || null),
        gap: actPcs.v != null && planPcs ? actPcs.v - planPcs : null,
        jamNormal: aJn,
        jamOt: aJo,
        jamTotal: aTot,
        jamPerOrang: bagi(aTot, aOp.v),
        pakaiJam: bagi(aTot, pTot),
        produktivitas: aProd,
        produktivitasVsPlan: bagi(aProd, pProd),
        porsiOt: bagi(aJo.v, aTot),
      },
      catatan: inp?.catatan ?? null,
    });
  }
  const jml = (f: (r: BarisManpower) => number | null) => {
    const v = rows.map(f).filter((n): n is number => n != null);
    return v.length ? v.reduce((a, b) => a + b, 0) : null;
  };
  const total = {
    planMc: jml((r) => r.plan.mc.v),
    planOperator: jml((r) => r.plan.operator.v),
    planJamNormal: jml((r) => r.plan.jamNormal.v),
    planJamOt: jml((r) => r.plan.jamOt.v),
    planJamTotal: jml((r) => r.plan.jamTotal),
    actMc: jml((r) => r.act.mc.v),
    actOperator: jml((r) => r.act.operator.v),
    actJamNormal: jml((r) => r.act.jamNormal.v),
    actJamOt: jml((r) => r.act.jamOt.v),
    actJamTotal: jml((r) => r.act.jamTotal),
  };
  return { rows, total, hariKerja: x.hariKerja };
}
export type LaporanManpower = ReturnType<typeof susunManpower>;

const rb = (v: number) => Math.round(v).toLocaleString("id-ID");
const pc = (v: number) => `${Math.round(v * 100)}%`;

/** Kalimat analisis langsung dari angka (tanpa menebak penyebab). */
export function analisisManpower(L: LaporanManpower): string[] {
  const out: string[] = [];
  for (const r of L.rows) {
    const a = r.act;
    if (a.produktivitasVsPlan != null && a.produktivitasVsPlan < 0.9)
      out.push(
        `${r.nama}: produktivitas ${rb(a.produktivitas!)} pcs/jam = ${pc(a.produktivitasVsPlan)} dari plan (${rb(r.plan.produktivitas!)} pcs/jam).`,
      );
    if (a.porsiOt != null && a.porsiOt >= 0.1)
      out.push(
        `${r.nama}: lembur ${rb(a.jamOt.v!)} jam = ${pc(a.porsiOt)} dari total jam kerja.`,
      );
    if (a.pcs.v != null && a.pcs.v > 0 && a.jamTotal == null)
      out.push(
        `${r.nama}: jam kerja actual belum diisi, produktivitas belum bisa dihitung.`,
      );
  }
  const kosong = L.rows
    .filter((r) => r.plan.operator.v == null)
    .map((r) => r.nama);
  if (kosong.length)
    out.push(
      `Operator plan belum diisi PPIC: ${kosong.slice(0, 6).join(", ")}${kosong.length > 6 ? `, +${kosong.length - 6} lainnya` : ""}.`,
    );
  if (!out.length)
    out.push(
      "Semua section sesuai plan, produktivitas dan lembur dalam batas wajar.",
    );
  return out;
}

/** Data form isian PPIC: nilai tersimpan (teks) + angka otomatis sebagai placeholder. */
export function susunIsian(x: {
  pva: PvaSection[];
  input: InputManpower[];
  boleh?: (sec: SectionInduk) => boolean;
}) {
  const I = new Map(x.input.map((r) => [r.baris, r]));
  const R = new Map<string, RinciPva>();
  for (const s of x.pva) for (const r of s.rinci ?? []) R.set(r.kunci, r);
  const t = (v: number | null | undefined) =>
    v == null ? "" : String(Math.round(v * 10) / 10);
  return BARIS.filter((b) => !x.boleh || x.boleh(b.sec)).map((b) => {
    const inp = I.get(b.k);
    const rc = b.rinci ? R.get(b.rinci) : undefined;
    const nilai: Record<string, string> = { catatan: inp?.catatan ?? "" };
    for (const k of KOLOM_INPUT) nilai[k] = t(inp?.[k]);
    return {
      k: b.k,
      nama: b.nama,
      modul: b.rinci != null,
      nilai,
      otomatis: {
        plan_jam_normal: "rumus",
        plan_jam_ot: "rumus",
        act_mc: t(rc?.mcJalan),
        act_operator: t(rc?.orang?.jumlah),
        act_jam_normal: t(rc?.orang?.jamNormal),
        act_jam_ot: t(rc?.orang?.jamOt ?? rc?.jamOt),
        act_pcs: b.rinci ? t(rc?.actual) : "",
      } as Record<string, string>,
    };
  });
}
