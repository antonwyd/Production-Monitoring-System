import "server-only";
// Monthly Production Plan vs Actual tiap section, dihitung dengan sumber dan aturan yang SAMA dengan dashboard section itu
// (supaya angka di PPIC = angka di dashboard Press/Molding/Barrel/QA).
import { todayJakarta } from "../dates";
import { indukHarian } from "../kapasitas";
import { kerjaBulan } from "../kalenderKerja";
import { bacaInduk } from "../planIndukData";
import { SECTION_INDUK, totalInduk, type SectionInduk } from "../planInduk";
import { daysOfMonth } from "../press/logic";
import { dashboard as dashPress } from "../press/data";
import { dashboard as dashMolding } from "../molding/data";
import { dashboard as dashBarel } from "../barel/data";
import { buildMonthly } from "../monthly";

export type StatusPva =
  | "tercapai"
  | "dekat"
  | "tertinggal"
  | "belumData"
  | "tanpaPlan"
  | "tanpaModul"
  | "error";
export type PvaSection = {
  section: SectionInduk;
  nama: string;
  /** Monthly Production Plan sebulan. */
  induk: number;
  /** Plan s/d tanggal data terakhir (aturan hari kerja section itu). */
  planSd: number | null;
  actual: number | null;
  /** Tanggal data terakhir yang dihitung. */
  sd: string | null;
  achSd: number | null;
  achBulan: number | null;
  /** planSd - actual (positif = kurang). */
  gapSd: number | null;
  /** induk - actual. */
  sisa: number | null;
  hariKerjaSisa: number | null;
  perluPerHari: number | null;
  status: StatusPva;
  sumber: string;
  href: string | null;
  catatan?: string;
  /** Rincian untuk laporan manpower: per line Barrel / per sub-section QA, MC yang jalan, jam orang dari data. */
  rinci?: RinciPva[];
};
export type RinciPva = {
  kunci: string;
  nama: string;
  /** Plan bulan dari setting section (Barrel per line); null = pakai Monthly Production Plan. */
  planBulan: number | null;
  actual: number | null;
  /** MC yang menghasilkan (ada actual) / total MC terdaftar. */
  mcJalan: number | null;
  mcTotal: number | null;
  /** Orang & jam orang dari data input (QA). null = tidak tercatat di sistem. */
  orang: { jumlah: number; jamNormal: number; jamOt: number } | null;
  /** Jam lembur dari input harian section (Press/Molding: jam OT mesin; Barrel: M/c OT ÷ M/c per jam). null = belum diisi. */
  jamOt?: number | null;
};

const QA: Partial<Record<SectionInduk, string[]>> = {
  drum_pf: ["drum-pf"],
  bowl_pf: ["bowl-pf-iron", "bowl-pf-plastik"],
  seiretsu: ["seiretsu-iron", "seiretsu-plastik"],
  senbetsu: ["senbetsu-iron", "senbetsu-plastik"],
};

export function statusOf(
  ach: number | null,
  actual: number | null,
  induk: number,
): StatusPva {
  if (!induk) return "tanpaPlan";
  if (actual == null) return "belumData";
  if (ach == null) return "belumData";
  return ach >= 1 ? "tercapai" : ach >= 0.9 ? "dekat" : "tertinggal";
}

/** Lengkapi angka turunan (ach, gap, sisa, perlu/hari) dari plan s/d, actual, induk. */
export function hitung(x: {
  induk: number;
  planSd: number | null;
  actual: number | null;
  hariKerjaSisa: number | null;
}) {
  const { induk, planSd, actual, hariKerjaSisa } = x;
  const achSd = actual != null && planSd ? actual / planSd : null;
  const achBulan = actual != null && induk ? actual / induk : null;
  const gapSd = actual != null && planSd != null ? planSd - actual : null;
  const sisa = actual != null && induk ? Math.max(0, induk - actual) : null;
  const perluPerHari =
    sisa != null && hariKerjaSisa ? sisa / hariKerjaSisa : null;
  return {
    achSd,
    achBulan,
    gapSd,
    sisa,
    perluPerHari,
    status: statusOf(achSd, actual, induk),
  };
}

/** Pilih tanggal data terakhir s/d batas (hari yang punya actual). */
const terakhir = (days: string[], batas: string, ada: (i: number) => boolean) =>
  days.filter((d, i) => d <= batas && ada(i)).at(-1) ?? null;

export async function planVsActual(
  bulan: string,
  today = todayJakarta(),
): Promise<{ bulan: string; rows: PvaSection[]; adaInduk: boolean }> {
  const days = daysOfMonth(bulan);
  const batas =
    today < days[0] ? null : today > days.at(-1)! ? days.at(-1)! : today;
  const sel = await bacaInduk(bulan).catch(() => []);
  const kerja = await kerjaBulan(bulan);
  const nama = (k: SectionInduk) => SECTION_INDUK.find((s) => s.k === k)!.nama;
  const sisaKerja = (sd: string | null) =>
    days.filter((d) => (sd ? d > sd : true) && kerja(d)).length;

  const prodMesin = async (sec: "press" | "molding"): Promise<PvaSection> => {
    const induk = totalInduk(sel, sec);
    const base = {
      section: sec,
      nama: nama(sec),
      induk,
      sumber: `Input harian ${nama(sec)} (qty per MC)`,
      href: `/${sec}?bulan=${bulan}`,
    };
    if (!batas)
      return {
        ...base,
        planSd: null,
        actual: null,
        sd: null,
        hariKerjaSisa: null,
        ...hitung({ induk, planSd: null, actual: null, hariKerjaSisa: null }),
        status: induk ? "belumData" : "tanpaPlan",
      };
    const dash = sec === "press" ? dashPress : dashMolding;
    let d = await dash(bulan, batas);
    const sd = terakhir(days, batas, (i) =>
      d.rows.some((r) => r.hari[i]?.actual != null),
    );
    if (sd && sd < batas) d = await dash(bulan, sd);
    const iH = indukHarian(induk, days, kerja);
    const planSd = sd
      ? days.reduce((a, t, i) => a + (t <= sd ? iH[i] : 0), 0)
      : null;
    const actual = sd ? d.rows.reduce((a, r) => a + r.actualSd, 0) : null;
    const hks = sisaKerja(sd);
    return {
      ...base,
      rinci: [
        {
          kunci: sec,
          nama: nama(sec),
          planBulan: null,
          actual,
          mcJalan: d.rows.filter((r) => r.actualSd > 0).length,
          mcTotal: d.rows.length,
          orang: null,
          // Jam OT per MC dari Input Harian; Sabtu/Minggu (bukan hari kerja normal) semua jam = lembur.
          jamOt: d.rows.some((r) =>
            r.hari.some(
              (h) =>
                h.ot != null || (!kerja(h.tanggal) && h.jam != null),
            ),
          )
            ? d.rows.reduce(
                (a, r) =>
                  a +
                  r.hari.reduce(
                    (b, h) =>
                      b +
                      (h.tanggal <= (sd ?? "") ? Number(h.ot ?? 0) : 0) +
                      (h.tanggal <= (sd ?? "") && !kerja(h.tanggal)
                        ? Number(h.jam ?? 0)
                        : 0),
                    0,
                  ),
                0,
              )
            : null,
        },
      ],
      planSd,
      actual,
      sd,
      hariKerjaSisa: hks,
      ...hitung({ induk, planSd, actual, hariKerjaSisa: hks }),
    };
  };

  const barel = async (): Promise<PvaSection> => {
    const induk = totalInduk(sel, "barel");
    const base = {
      section: "barel" as const,
      nama: "Barrel",
      induk,
      sumber: "Input harian Barrel (M/c × QTY per M/c, normal + OT)",
      href: `/barel?bulan=${bulan}`,
    };
    if (!batas)
      return {
        ...base,
        planSd: null,
        actual: null,
        sd: null,
        hariKerjaSisa: null,
        ...hitung({ induk, planSd: null, actual: null, hariKerjaSisa: null }),
      };
    let d = await dashBarel(bulan, batas);
    const isi = (t: string) =>
      (["kakei", "jiki"] as const).some((L) =>
        d.lines[L].hari.some((h) => h.tanggal === t && h.mcReg + h.mcOt > 0),
      );
    const sd = days.filter((t) => t <= batas && isi(t)).at(-1) ?? null;
    if (sd && sd < batas) d = await dashBarel(bulan, sd);
    const L = [d.lines.kakei, d.lines.jiki];
    const planSd = sd ? L.reduce((a, l) => a + l.r.planSd, 0) : null;
    const actual = sd ? L.reduce((a, l) => a + l.r.act, 0) : null;
    const hks = sd
      ? L[0].hari.filter((h) => h.tanggal > sd && h.kerja).length
      : null;
    const planBulan = L.reduce((a, l) => a + l.r.planBulan, 0);
    const catatan =
      planBulan && Math.abs(planBulan - induk) > 5
        ? `Plan Barrel ${Math.round(planBulan).toLocaleString("id-ID")} beda dari Monthly Production Plan`
        : undefined;
    const rinci: RinciPva[] = (["kakei", "jiki"] as const).map((k) => ({
      kunci: `barel_${k}`,
      nama: k === "kakei" ? "Barrel Kakeishiki" : "Barrel Jiki",
      planBulan: d.lines[k].r.planBulan,
      actual: sd ? d.lines[k].r.act : null,
      mcJalan: null,
      mcTotal: null,
      orang: null,
      // M/c lembur ÷ M/c per jam; hari libur kalender Barrel (Sab/Min) M/c reguler juga dihitung lembur.
      jamOt: sd
        ? d.lines[k].r.jamOt +
          (d.lines[k].r.mcReg > 0
            ? (d.lines[k].r.jamActual / d.lines[k].r.mcReg) *
              d.lines[k].hari
                .filter((h) => h.tanggal <= sd && !h.kerja)
                .reduce((a, h) => a + h.mcReg, 0)
            : 0)
        : null,
    }));
    return {
      ...base,
      rinci,
      planSd,
      actual,
      sd,
      hariKerjaSisa: hks,
      catatan,
      ...hitung({ induk, planSd, actual, hariKerjaSisa: hks }),
    };
  };

  const qa = async (): Promise<PvaSection[]> => {
    const ks = Object.keys(QA) as SectionInduk[];
    const m = batas ? await buildMonthly(bulan, today) : null;
    return ks.map((k) => {
      const induk = totalInduk(sel, k);
      const base = {
        section: k,
        nama: nama(k),
        induk,
        sumber: "Laporan QA (Sheet Input - Production, sudah disetujui leader)",
        href: `/production-report/rekap?bulan=${bulan}`,
      };
      const ss = m?.sections.filter((s) => QA[k]!.includes(s.def.key)) ?? [];
      const ada = ss.some((s) => s.progress && s.progress.status !== "nodata");
      if (!m || !ada)
        return {
          ...base,
          planSd: null,
          actual: null,
          sd: null,
          hariKerjaSisa: null,
          ...hitung({ induk, planSd: null, actual: null, hariKerjaSisa: null }),
        };
      const actual = ss.reduce((a, s) => a + (s.progress?.result ?? 0), 0);
      const rinci: RinciPva[] = ss.map((x) => ({
        kunci: x.def.key,
        nama: x.def.name,
        planBulan: null,
        actual: x.progress?.result ?? null,
        mcJalan:
          x.def.unit === "machine"
            ? (x.lines.find((l) => l.label === "Machine")?.result ?? null)
            : null,
        mcTotal: null,
        orang: x.orang ?? null,
      }));
      const planSd = ss.every((s) => s.progress?.planToDate != null)
        ? ss.reduce((a, s) => a + (s.progress!.planToDate ?? 0), 0)
        : null;
      const sd = m.asOf;
      const hks = Math.max(
        ...ss.map((s) =>
          s.progress ? s.progress.workTotal - s.progress.workDone : 0,
        ),
      );
      return {
        ...base,
        rinci,
        planSd,
        actual,
        sd,
        hariKerjaSisa: hks,
        ...hitung({ induk, planSd, actual, hariKerjaSisa: hks }),
      };
    });
  };

  const aman = async <T>(
    f: () => Promise<T>,
    k: SectionInduk[],
  ): Promise<T | PvaSection[]> =>
    f().catch((e) =>
      k.map((s) => ({
        section: s,
        nama: nama(s),
        induk: totalInduk(sel, s),
        planSd: null,
        actual: null,
        sd: null,
        achSd: null,
        achBulan: null,
        gapSd: null,
        sisa: null,
        hariKerjaSisa: null,
        perluPerHari: null,
        status: "error" as const,
        sumber: "",
        href: null,
        catatan: `Data tidak terbaca: ${(e as Error).message}`.slice(0, 120),
      })),
    );
  const [p, mo, b, q] = await Promise.all([
    aman(() => prodMesin("press"), ["press"]),
    aman(() => prodMesin("molding"), ["molding"]),
    aman(barel, ["barel"]),
    aman(qa, Object.keys(QA) as SectionInduk[]),
  ]);
  const rows: PvaSection[] = [
    ...[mo].flat(),
    ...[p].flat(),
    ...[b].flat(),
    ...[q].flat(),
  ] as PvaSection[];
  for (const k of ["wash", "delivery"] as SectionInduk[]) {
    const induk = totalInduk(sel, k);
    rows.push({
      section: k,
      nama: nama(k),
      induk,
      planSd: null,
      actual: null,
      sd: null,
      achSd: null,
      achBulan: null,
      gapSd: null,
      sisa: null,
      hariKerjaSisa: null,
      perluPerHari: null,
      status: "tanpaModul",
      sumber: "Belum ada modul input",
      href: null,
    });
  }
  const urut = SECTION_INDUK.map((s) => s.k as string);
  rows.sort((a, b) => urut.indexOf(a.section) - urut.indexOf(b.section));
  return { bulan, rows, adaInduk: sel.length > 0 };
}
