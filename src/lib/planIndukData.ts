import "server-only";
import { kerjaBulan } from "./kalenderKerja";
import { audit, del, ins, sel, ups } from "./db/supa";
import { bandingkanPart, KELOMPOK, perPart, SECTION_INDUK, totalInduk, type Cocok, type Kelompok, type SectionInduk, type SelInduk } from "./planInduk";
import { dashboard as dashPress } from "./press/data";
import { dataPlan as planBarel } from "./barel/data";
import { dashboard as dashMolding, JAM_MOLDING, masterType } from "./molding/data";
import { kunciType } from "./molding/logic";
import { hariBulan, hariKerjaNormal, pcsJamMolding } from "./kapasitas";
import { readPlans, savePlan } from "./sheets/plan";
import { addDays } from "./dates";
import { daysOf } from "./monthly";

export type InfoInduk = { bulan: string; pic: string | null; update_tgl: string | null; catatan: string | null; diubah_oleh: string; diubah_pada: string };

export const bacaInduk = (bulan: string) => sel<SelInduk>(`plan_induk?bulan=eq.${bulan}&select=section,kelompok,part,d,qty,urut&order=urut,section`);
export const infoInduk = async (bulan: string) => (await sel<InfoInduk>(`plan_induk_info?bulan=eq.${bulan}&select=bulan,pic,update_tgl,catatan,diubah_oleh,diubah_pada`))[0] ?? null;

/** Simpan Monthly Production Plan satu bulan (ganti seluruh isi bulan itu). */
export async function simpanInduk(bulan: string, sel_: SelInduk[], info: { pic: string | null; update_tgl: string | null; catatan: string | null }, oleh: string) {
  if (!sel_.length) throw new Error("Monthly Production Plan masih kosong.");
  const lama = await bacaInduk(bulan);
  await del(`plan_induk?bulan=eq.${bulan}`);
  const rows = sel_.map((x) => ({ bulan, section: x.section, kelompok: x.kelompok, part: x.part, d: x.d, qty: Math.round(x.qty), urut: x.urut }));
  for (let i = 0; i < rows.length; i += 500) await ins("plan_induk", rows.slice(i, i + 500));
  await ups("plan_induk_info", [{ bulan, ...info, diubah_oleh: oleh, diubah_pada: new Date().toISOString() }], "bulan");
  const ringkas = (s: SelInduk[]) => Object.fromEntries(SECTION_INDUK.map((x) => [x.k, totalInduk(s, x.k)]));
  await audit(oleh, "plan_induk", bulan, lama.length ? "ubah plan induk" : "plan induk", lama.length ? ringkas(lama) : null, ringkas(sel_));
  await syncDariInduk(bulan, sel_, oleh);
  return rows.length;
}

type SetBarel = { line: "kakei" | "jiki"; plan_pcs: number; plan_mc_hari: number; kap_mc_hari: number | null; mc_per_jam: number | null; jam_normal: number | null; menit_hari: number | null; loss_terencana: number | null };
const MC_DEFAULT = { kakei: 150, jiki: 82 } as const;

/**
 * Plan Barrel & QA diambil otomatis dari Monthly Production Plan (keputusan Anton 29 Des: "cukup Monthly Production Plan saja").
 * Barrel: total Induk dibagi ke Kakeishiki/Jiki memakai perbandingan bulan lalu (kalau belum ada: kapasitas 150:82);
 *         M/c per hari & setelan lain dibawa dari bulan ini/bulan lalu.
 * QA: tab Sheet "Plan Bulanan" (dibaca laporan QA) diisi production per section dari Induk; hari kerja/member tetap.
 */
export async function syncDariInduk(bulan: string, s: SelInduk[], oleh: string) {
  const prev = addDays(`${bulan}-01`, -1).slice(0, 7);
  // ---- Barrel
  const tot = totalInduk(s, "barel");
  if (tot > 0) {
    const q = "select=line,plan_pcs,plan_mc_hari,kap_mc_hari,mc_per_jam,jam_normal,menit_hari,loss_terencana";
    const [ini, lalu] = await Promise.all([sel<SetBarel>(`barel_bulan?bulan=eq.${bulan}&${q}`), sel<SetBarel>(`barel_bulan?bulan=eq.${prev}&${q}`)]);
    const dasar = (l: "kakei" | "jiki") => ini.find((x) => x.line === l) ?? lalu.find((x) => x.line === l);
    const pcsLalu = (l: "kakei" | "jiki") => Number(lalu.find((x) => x.line === l)?.plan_pcs ?? 0);
    const sumLalu = pcsLalu("kakei") + pcsLalu("jiki");
    const rasio = (l: "kakei" | "jiki") => (sumLalu > 0 ? pcsLalu(l) / sumLalu : MC_DEFAULT[l] / (MC_DEFAULT.kakei + MC_DEFAULT.jiki));
    const sumIni = ini.reduce((a, x) => a + Number(x.plan_pcs ?? 0), 0);
    // Bulan ini sudah ada & totalnya sudah sama: biarkan pembagian yang ada.
    if (!(ini.length === 2 && Math.abs(sumIni - tot) <= 5)) {
      const k = Math.round(tot * rasio("kakei"));
      const now = new Date().toISOString();
      const baris = (["kakei", "jiki"] as const).map((l) => {
        const b = dasar(l);
        return {
          bulan,
          line: l,
          plan_pcs: l === "kakei" ? k : tot - k,
          plan_mc_hari: Number(b?.plan_mc_hari ?? MC_DEFAULT[l]),
          kap_mc_hari: b?.kap_mc_hari ?? null,
          mc_per_jam: b?.mc_per_jam ?? null,
          jam_normal: b?.jam_normal ?? null,
          menit_hari: b?.menit_hari ?? 480,
          loss_terencana: b?.loss_terencana ?? (l === "kakei" ? 30 : 70),
          diubah_oleh: `${oleh} (Monthly Production Plan)`,
          diubah_pada: now,
        };
      });
      await ups("barel_bulan", baris, "bulan,line");
      await audit(oleh, "barel_bulan", bulan, "plan dari Monthly Production Plan", ini, baris);
    }
  }
  // ---- QA
  const plans = await readPlans([bulan, prev]);
  const kerjaQa = await kerjaBulan(bulan);
  const hariKal = daysOf(bulan).filter(kerjaQa).map((d) => Number(d.slice(8)));
  for (const m of QA_MAP) {
    const qty = totalInduk(s, m.section, m.kelompok);
    const ada = plans.find((x) => x.month === bulan && x.section === m.key);
    if (!qty && !ada) continue;
    if (ada && Math.abs(ada.production - qty) <= 5) continue;
    const b = ada ?? plans.find((x) => x.month === prev && x.section === m.key);
    await savePlan({
      month: bulan,
      section: m.key,
      production: qty,
      workDays: hariKal, // Kalender Kerja PPIC
      hoursNormal: b?.hoursNormal ?? 0,
      units: b?.units ?? 0,
      productivity: b?.productivity ?? 0,
      note: ada?.note ?? "Dari Monthly Production Plan",
      by: `${oleh} (Monthly Production Plan)`,
    });
  }
}

/** Status turunan satu section dibanding Monthly Production Plan. */
export type Turunan = {
  section: SectionInduk;
  nama: string;
  induk: number;
  /** null = section ini belum punya plan turunan di sistem (Wash, FG, Delivery). */
  turunan: number | null;
  label: string;
  href: string | null;
  rincian: { l: string; induk: number; turunan: number | null }[];
  part: Cocok[];
  /** "kapasitas" = section ini tidak punya plan turunan; turunan = kapasitas 100% sebulan (cukup kalau >= induk). */
  mode?: "kapasitas";
};

const QA_MAP: { section: SectionInduk; kelompok: Kelompok; key: string }[] = [
  { section: "drum_pf", kelompok: "metal", key: "drum-pf" },
  { section: "bowl_pf", kelompok: "metal", key: "bowl-pf-iron" },
  { section: "bowl_pf", kelompok: "plastic", key: "bowl-pf-plastik" },
  { section: "seiretsu", kelompok: "metal", key: "seiretsu-iron" },
  { section: "seiretsu", kelompok: "plastic", key: "seiretsu-plastik" },
  { section: "senbetsu", kelompok: "metal", key: "senbetsu-iron" },
  { section: "senbetsu", kelompok: "plastic", key: "senbetsu-plastik" },
];

/** Monthly Production Plan + perbandingan dengan plan turunan tiap section (Plan Awal). */
export async function dataInduk(bulan: string) {
  const [s, info, press, molding, barel, qa] = await Promise.all([
    bacaInduk(bulan),
    infoInduk(bulan),
    dashPress(bulan, `${bulan}-31`).catch(() => null),
    dashMolding(bulan, `${bulan}-31`).catch(() => null),
    planBarel(bulan).catch(() => null),
    readPlans([bulan]).catch(() => []),
  ]);
  const nama = (k: SectionInduk) => SECTION_INDUK.find((x) => x.k === k)!.nama;
  const out: Turunan[] = [];

  // Press & Molding: tidak ada plan turunan. Target harian = kapasitas 100%; kapasitas sebulan dibanding Monthly Production Plan.
  for (const [sec, d, label] of [
    ["press", press, "Kapasitas MC sebulan"],
    ["molding", molding, "Kapasitas type x MC sebulan"],
  ] as const) {
    let kap = d ? d.rows.reduce((a, r) => a + r.planBulan, 0) : 0;
    let lbl: string = label;
    // Molding belum ada type per MC: pakai kapasitas tiap type di Monthly Production Plan (anggap 1 MC per type) x hari kerja.
    if (sec === "molding" && !kap) {
      const master = await masterType().catch(() => []);
      const M = new Map(master.map((t) => [kunciType(t.kode), t]));
      const hk = hariBulan(bulan).filter(await kerjaBulan(bulan)).length;
      for (const [, x] of perPart(s, "molding")) {
        if (!x.qty) continue;
        const t = M.get(kunciType(x.label));
        const pj = t ? pcsJamMolding(t.ct, t.cavity) : null;
        if (pj) kap += pj * JAM_MOLDING * hk;
      }
      if (kap) lbl = "Kapasitas type sebulan (type per MC belum diisi)";
    }
    out.push({ section: sec, nama: nama(sec), induk: totalInduk(s, sec), turunan: Math.round(kap), label: lbl, href: `/ppic/kapasitas?tab=${sec}`, rincian: [], part: [], mode: "kapasitas" });
  }
  // Barrel: plan pcs Kakeishiki + Jiki.
  {
    const st = barel?.setting ?? [];
    const k = st.find((x) => x.line === "kakei")?.plan_pcs ?? 0;
    const j = st.find((x) => x.line === "jiki")?.plan_pcs ?? 0;
    out.push({
      section: "barel",
      nama: nama("barel"),
      induk: totalInduk(s, "barel"),
      turunan: st.length ? k + j : 0,
      label: "Plan Kakeishiki + Jiki",
      href: `/ppic/induk?bulan=${bulan}`,
      rincian: [
        { l: "Kakeishiki", induk: 0, turunan: k },
        { l: "Jiki", induk: 0, turunan: j },
      ].filter(() => st.length > 0),
      part: [],
    });
  }
  // QA: plan bulanan per section (iron / plastik).
  for (const sec of ["drum_pf", "bowl_pf", "seiretsu", "senbetsu"] as SectionInduk[]) {
    const map = QA_MAP.filter((m) => m.section === sec);
    const rincian = map.map((m) => {
      const p = qa.find((x) => x.month === bulan && x.section === m.key);
      return { l: KELOMPOK.find((k) => k.k === m.kelompok)!.nama, induk: totalInduk(s, sec, m.kelompok), turunan: p ? p.production : null };
    });
    const ada = rincian.some((r) => r.turunan != null);
    out.push({
      section: sec,
      nama: nama(sec),
      induk: totalInduk(s, sec),
      turunan: ada ? rincian.reduce((a, r) => a + (r.turunan ?? 0), 0) : 0,
      label: "Plan QA bulanan",
      href: `/ppic/induk?bulan=${bulan}`,
      rincian: rincian.length > 1 ? rincian : [],
      part: [],
    });
  }
  for (const sec of ["wash", "delivery"] as SectionInduk[]) out.push({ section: sec, nama: nama(sec), induk: totalInduk(s, sec), turunan: null, label: "Belum ada modul", href: null, rincian: [], part: [] });
  const urut = SECTION_INDUK.map((x) => x.k);
  out.sort((a, b) => urut.indexOf(a.section) - urut.indexOf(b.section));
  return { sel: s, info, turunan: out };
}
