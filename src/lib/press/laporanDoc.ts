import "server-only";
import { kerjaBulan } from "../kalenderKerja";
import { todayJakarta } from "../dates";
import {
  MODUL_PRESS,
  susunLaporan,
  type LaporanMolding,
} from "../molding/laporan";
import { dashboard, stokPress } from "./data";
import { daysOfMonth } from "./logic";
import { daftarMasalah } from "./pdca";

/**
 * Data Production Report PRESS (pratinjau, PDF, Excel ringkas, CSV).
 * s/d sama dengan dashboard Press: dipilih user, atau default tanggal input terakhir.
 */
export async function laporanPressDoc(
  bulanQ?: string | null,
  sdQ?: string | null,
  today = todayJakarta(),
): Promise<LaporanMolding & { sdDipilih: boolean }> {
  const bulan =
    bulanQ && /^\d{4}-\d{2}$/.test(bulanQ) ? bulanQ : today.slice(0, 7);
  const days = daysOfMonth(bulan);
  const pilih =
    sdQ && /^\d{4}-\d{2}-\d{2}$/.test(sdQ) && sdQ.startsWith(bulan)
      ? sdQ
      : null;
  const batas =
    today < days[0] ? days[0] : today > days.at(-1)! ? days.at(-1)! : today;
  let sd = pilih ?? batas;
  let d = await dashboard(bulan, sd);
  if (!pilih) {
    const akhir = days
      .filter(
        (t, i) => t <= sd && d.rows.some((r) => r.hari[i]?.actual != null),
      )
      .at(-1);
    if (akhir && akhir < sd) {
      sd = akhir;
      d = await dashboard(bulan, sd);
    }
  }
  const [stok, masalah] = await Promise.all([
    stokPress(bulan, sd),
    daftarMasalah("press"),
  ]);
  // Per type: gabung MC dengan type yang sama (stok Press dicatat per MC).
  const T = new Map<
    string,
    {
      type: string;
      mc: string[];
      plan: number;
      planSd: number;
      actual: number;
      hari: Record<string, number>;
    }
  >();
  for (const r of d.rows) {
    const k = r.type || "-";
    const t = T.get(k) ?? {
      type: k,
      mc: [],
      plan: 0,
      planSd: 0,
      actual: 0,
      hari: {},
    };
    t.mc.push(r.mesin.kode);
    t.plan += r.planBulan;
    t.planSd += r.planSd;
    t.actual += r.actualSd;
    T.set(k, t);
  }
  const S = new Map<
    string,
    { type: string; awal: number; kirim: number; akhir: number }
  >();
  for (const s of stok.rows) {
    const k = s.type || "-";
    const x = S.get(k) ?? { type: k, awal: 0, kirim: 0, akhir: 0 };
    x.awal += s.awal;
    x.kirim += s.kirim;
    x.akhir += s.akhir;
    S.set(k, x);
  }
  const types = [...T.values()]
    .filter((t) => t.planSd > 0 || t.actual > 0)
    .sort((a, b) => b.actual - a.actual);
  return {
    ...susunLaporan({
      kerja: await kerjaBulan(bulan),
      bulan,
      sd,
      days,
      induk: d.induk,
      rows: d.rows,
      types,
      stok: [...S.values()],
      masalah,
      modul: MODUL_PRESS,
    }),
    sdDipilih: !!pilih,
  };
}
