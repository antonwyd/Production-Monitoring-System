import "server-only";
import { audit, del, ins, sel, ups } from "./db/supa";
import { bandingkanPart, KELOMPOK, perPart, SECTION_INDUK, totalInduk, type Cocok, type Kelompok, type SectionInduk, type SelInduk } from "./planInduk";
import { dataPlan as planPress } from "./press/data";
import { dataPlan as planBarel } from "./barel/data";
import { dataPlan as planMolding } from "./molding/data";
import { readPlans } from "./sheets/plan";

export type InfoInduk = { bulan: string; pic: string | null; update_tgl: string | null; catatan: string | null; diubah_oleh: string; diubah_pada: string };

export const bacaInduk = (bulan: string) => sel<SelInduk>(`plan_induk?bulan=eq.${bulan}&select=section,kelompok,part,d,qty,urut&order=urut,section`);
const bacaInfo = async (bulan: string) => (await sel<InfoInduk>(`plan_induk_info?bulan=eq.${bulan}&select=bulan,pic,update_tgl,catatan,diubah_oleh,diubah_pada`))[0] ?? null;

/** Simpan plan induk satu bulan (ganti seluruh isi bulan itu). */
export async function simpanInduk(bulan: string, sel_: SelInduk[], info: { pic: string | null; update_tgl: string | null; catatan: string | null }, oleh: string) {
  if (!sel_.length) throw new Error("Plan induk masih kosong.");
  const lama = await bacaInduk(bulan);
  await del(`plan_induk?bulan=eq.${bulan}`);
  const rows = sel_.map((x) => ({ bulan, section: x.section, kelompok: x.kelompok, part: x.part, d: x.d, qty: Math.round(x.qty), urut: x.urut }));
  for (let i = 0; i < rows.length; i += 500) await ins("plan_induk", rows.slice(i, i + 500));
  await ups("plan_induk_info", [{ bulan, ...info, diubah_oleh: oleh, diubah_pada: new Date().toISOString() }], "bulan");
  const ringkas = (s: SelInduk[]) => Object.fromEntries(SECTION_INDUK.map((x) => [x.k, totalInduk(s, x.k)]));
  await audit(oleh, "plan_induk", bulan, lama.length ? "ubah plan induk" : "plan induk", lama.length ? ringkas(lama) : null, ringkas(sel_));
  return rows.length;
}

/** Status turunan satu section dibanding plan induk. */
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

/** Plan induk + perbandingan dengan plan turunan tiap section (Plan Awal). */
export async function dataInduk(bulan: string) {
  const [s, info, press, molding, barel, qa] = await Promise.all([
    bacaInduk(bulan),
    bacaInfo(bulan),
    planPress(bulan).catch(() => null),
    planMolding(bulan).catch(() => null),
    planBarel(bulan).catch(() => null),
    readPlans([bulan]).catch(() => []),
  ]);
  const nama = (k: SectionInduk) => SECTION_INDUK.find((x) => x.k === k)!.nama;
  const out: Turunan[] = [];

  // Press: Plan Awal per MC dijumlah per type.
  {
    const ada = !!press?.uploads.length;
    const awal = press?.awalCells ?? [];
    const per = new Map<number, string>((press?.mesin ?? []).map((m) => [m.id, m.type_utama ?? ""]));
    const turunan = awal.map((c) => ({ type: c.type || per.get(c.mesin_id) || "?", qty: Number(c.qty) || 0 }));
    out.push({
      section: "press",
      nama: nama("press"),
      induk: totalInduk(s, "press"),
      turunan: ada ? turunan.reduce((a, x) => a + x.qty, 0) : 0,
      label: "Plan Awal per MC",
      href: `/ppic/press?bulan=${bulan}`,
      rincian: [],
      part: bandingkanPart(perPart(s, "press"), turunan),
    });
  }
  // Molding: Plan Awal per type.
  {
    const awal = molding?.awalRows ?? [];
    const turunan = awal.map((r) => ({ type: r.type, qty: Object.values(r.harian).reduce((a, b) => a + b, 0) }));
    out.push({
      section: "molding",
      nama: nama("molding"),
      induk: totalInduk(s, "molding"),
      turunan: turunan.reduce((a, x) => a + x.qty, 0),
      label: "Plan Awal per type",
      href: `/ppic/molding?bulan=${bulan}`,
      rincian: [],
      part: bandingkanPart(perPart(s, "molding"), turunan),
    });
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
      href: `/ppic/barel?bulan=${bulan}`,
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
      href: `/ppic/qa?bulan=${bulan}`,
      rincian: rincian.length > 1 ? rincian : [],
      part: [],
    });
  }
  for (const sec of ["wash", "fg", "delivery"] as SectionInduk[]) out.push({ section: sec, nama: nama(sec), induk: totalInduk(s, sec), turunan: null, label: "Belum ada modul", href: null, rincian: [], part: [] });
  const urut = SECTION_INDUK.map((x) => x.k);
  out.sort((a, b) => urut.indexOf(a.section) - urut.indexOf(b.section));
  return { sel: s, info, turunan: out };
}
